
import re
from pathlib import Path
from pypdf import PdfReader
from collections import Counter

PDF_PATH = (
    Path(__file__).resolve().parent
    / "documents"
    / "sickle_cell_guidelines_2023.pdf"
)

STOP_WORDS = {
    "what", "is", "are", "the", "a", "an", "in", "on",
    "for", "of", "to", "and", "how", "why", "can",
    "should", "does", "do", "with", "this", "that",
    "tell", "me", "about", "please", "explain"
}


def tokenize(text):
    words = re.findall(r"[a-zA-Z]+", text.lower())
    return [word for word in words if word not in STOP_WORDS]


def create_chunks():
    if not PDF_PATH.exists():
        raise FileNotFoundError(f"Guideline PDF not found: {PDF_PATH}")

    reader = PdfReader(str(PDF_PATH))
    chunks = []

    chunk_size = 180
    overlap = 30

    for page_number, page in enumerate(reader.pages, start=1):
        page_text = page.extract_text() or ""
        words = page_text.split()

        if not words:
            continue

        start = 0

        while start < len(words):
            end = start + chunk_size
            chunk_text = " ".join(words[start:end])

            if len(tokenize(chunk_text)) >= 5:
                chunks.append({
                    "page": page_number,
                    "text": chunk_text
                })

            if end >= len(words):
                break

            start = end - overlap

    return chunks


def search_guidelines(query, top_k=3):
    chunks = create_chunks()
    query_words = set(tokenize(query))

    if not query_words:
        return []

    results = []

    for chunk in chunks:
        chunk_words = tokenize(chunk["text"])
        word_counts = Counter(chunk_words)

        score = sum(
            min(word_counts[word], 3)
            for word in query_words
        )

        if score > 0:
            results.append({
                "page": chunk["page"],
                "score": score,
                "text": chunk["text"]
            })

    results.sort(key=lambda item: item["score"], reverse=True)

    return results[:top_k]


if __name__ == "__main__":
    question = input("Ask a guideline question: ")

    matches = search_guidelines(question)

    if not matches:
        print("\nNo relevant guideline passage found.")
    else:
        print("\nRelevant guideline passages:")

        for index, result in enumerate(matches, start=1):
            print(f"\n--- Result {index} | Page {result['page']} ---")
            print(result["text"])
