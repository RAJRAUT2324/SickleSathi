"""
Ingestion script for SickleSathi RAG guideline knowledge base.

Reads .txt and .pdf files from docs/knowledge/, extracts source & page metadata,
chunks long passages into ~300-500 token windows, optionally creates embeddings
using EMBEDDING_MODEL via an OpenAI-compatible embeddings endpoint, and stores
them in:
  1) MongoDB collection `guideline_chunks` (when MONGODB_URI and pymongo are available), and
  2) ml-service/rag/chunks_index.json (local fallback for offline / non-Atlas environments).

Usage:
  python ml-service/rag/ingest.py
"""
import hashlib
import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parents[2]
KNOWLEDGE_DIR = Path(os.getenv("KNOWLEDGE_DIR", str(ROOT_DIR / "docs" / "knowledge")))
LOCAL_INDEX_PATH = Path(__file__).resolve().parent / "chunks_index.json"

TARGET_MIN_WORDS = 220
TARGET_MAX_WORDS = 380  # ~300-500 tokens


def _chunk_id(source: str, page: int, idx: int, text: str) -> str:
    digest = hashlib.sha1(f"{source}:{page}:{idx}:{text[:80]}".encode("utf-8")).hexdigest()[:10]
    return f"chk_{digest}"


def _split_words(text: str, max_words: int = TARGET_MAX_WORDS, overlap: int = 40) -> List[str]:
    words = text.split()
    if len(words) <= max_words:
        return [text.strip()] if text.strip() else []
    out: List[str] = []
    start = 0
    while start < len(words):
        end = min(len(words), start + max_words)
        out.append(" ".join(words[start:end]).strip())
        if end >= len(words):
            break
        start = max(0, end - overlap)
    return out


def parse_txt_file(path: Path) -> List[Dict[str, Any]]:
    raw = path.read_text(encoding="utf-8", errors="replace")
    chunks: List[Dict[str, Any]] = []
    pattern = re.compile(r"\[SOURCE:\s*([^\]]+)\]\s*\[PAGE:\s*(\d+)\]\s*", re.IGNORECASE)
    matches = list(pattern.finditer(raw))

    if matches:
        for i, m in enumerate(matches):
            source = m.group(1).strip()
            page = int(m.group(2))
            body_start = m.end()
            body_end = matches[i + 1].start() if i + 1 < len(matches) else len(raw)
            body = " ".join(raw[body_start:body_end].strip().split())
            if not body:
                continue
            for j, piece in enumerate(_split_words(body)):
                chunks.append({
                    "chunkId": _chunk_id(source, page, j, piece),
                    "source": source,
                    "page": page,
                    "text": piece,
                    "file": path.name,
                })
        return chunks

    # Generic plain text fallback (no [SOURCE]/[PAGE] headers)
    for j, piece in enumerate(_split_words(" ".join(raw.split()))):
        chunks.append({
            "chunkId": _chunk_id(path.stem, 1, j, piece),
            "source": path.stem,
            "page": 1,
            "text": piece,
            "file": path.name,
        })
    return chunks


def parse_pdf_file(path: Path) -> List[Dict[str, Any]]:
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError:
        print(f"Skipping PDF {path.name}: pypdf not installed.")
        return []

    reader = PdfReader(str(path))
    chunks: List[Dict[str, Any]] = []
    for page_idx, page_obj in enumerate(reader.pages, start=1):
        txt = " ".join((page_obj.extract_text() or "").split())
        if len(txt) < 40:
            continue
        for j, piece in enumerate(_split_words(txt)):
            chunks.append({
                "chunkId": _chunk_id(path.stem, page_idx, j, piece),
                "source": path.stem,
                "page": page_idx,
                "text": piece,
                "file": path.name,
            })
    return chunks


def compute_embedding(text: str) -> Optional[List[float]]:
    api_key = os.getenv("LLM_API_KEY", "").strip()
    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    model = os.getenv("EMBEDDING_MODEL", "").strip()
    if not api_key or not base_url or not model:
        return None
    try:
        req_body = json.dumps({"model": model, "input": text}).encode("utf-8")
        req = urllib.request.Request(
            f"{base_url}/embeddings",
            data=req_body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            vec = data["data"][0]["embedding"]
            if isinstance(vec, list):
                return [float(x) for x in vec]
    except Exception as exc:
        print(f"Embedding API skipped for chunk: {exc}")
    return None


def save_to_mongo(chunks: List[Dict[str, Any]]) -> bool:
    mongo_uri = os.getenv("MONGODB_URI", "").strip()
    db_name = os.getenv("MONGODB_DATABASE", "sicklesathi").strip()
    if not mongo_uri:
        print("MONGODB_URI not set; skipping MongoDB guideline_chunks upload.")
        return False
    try:
        from pymongo import MongoClient  # type: ignore
    except ImportError:
        print("pymongo not installed; saved local chunks_index.json only.")
        return False

    try:
        client = MongoClient(mongo_uri, serverSelectionTimeoutMS=4000)
        db = client[db_name]
        col = db["guideline_chunks"]
        col.delete_many({})
        if chunks:
            col.insert_many([dict(c) for c in chunks])
        print(f"Stored {len(chunks)} chunks in MongoDB collection '{db_name}.guideline_chunks'.")
        return True
    except Exception as exc:
        print(f"MongoDB upload skipped: {exc}")
        return False


def main() -> int:
    if not KNOWLEDGE_DIR.exists():
        print(f"Knowledge directory not found: {KNOWLEDGE_DIR}", file=sys.stderr)
        return 1

    all_chunks: List[Dict[str, Any]] = []
    for f in sorted(KNOWLEDGE_DIR.iterdir()):
        if f.name.upper() == "SOURCES.MD" or not f.is_file():
            continue
        if f.suffix.lower() == ".txt":
            parsed = parse_txt_file(f)
            print(f"Parsed {len(parsed)} chunks from {f.name}")
            all_chunks.extend(parsed)
        elif f.suffix.lower() == ".pdf":
            parsed = parse_pdf_file(f)
            print(f"Parsed {len(parsed)} chunks from {f.name}")
            all_chunks.extend(parsed)

    if not all_chunks:
        print("No guideline chunks found to ingest.", file=sys.stderr)
        return 1

    embed_count = 0
    for c in all_chunks:
        vec = compute_embedding(c["text"])
        if vec is not None:
            c["embedding"] = vec
            embed_count += 1

    LOCAL_INDEX_PATH.write_text(json.dumps(all_chunks, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(all_chunks)} chunks ({embed_count} with remote embeddings) to {LOCAL_INDEX_PATH}")

    save_to_mongo(all_chunks)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
