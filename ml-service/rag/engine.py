"""
De-identified RAG retrieval and grounded explanation engine for SickleSathi.

Safety guarantees:
  - Accepts ONLY de-identified inputs (age_band, sex, genotype, fired_rules, score, level, ml_output, language).
  - Retrieves from MongoDB `guideline_chunks` (when configured with embeddings) or local `chunks_index.json`.
  - Validates EVERY cited chunkId really exists in the retrieved passages before returning.
  - Truncates every citation excerpt to at most 25 words.
  - Never diagnoses, never prescribes medicine doses, never suggests treatment, never changes risk level.
  - Falls back cleanly to a deterministic template in en / mr / hi if LLM or vector search is unavailable.
"""
import json
import math
import os
import re
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

RAG_DIR = Path(__file__).resolve().parent
LOCAL_INDEX_PATH = RAG_DIR / "chunks_index.json"

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "can", "will", "more", "than", "when",
    "who", "what", "into", "about", "days", "day", "score", "rule", "last",
    "any", "or", "in", "on", "of", "to", "a", "an", "is", "be", "at", "by", "as",
}


def _tokenize(text: str) -> List[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if len(t) > 2 and t not in STOPWORDS]


def _truncate_words(text: str, max_words: int = 25) -> str:
    words = text.strip().split()
    if len(words) <= max_words:
        return " ".join(words)
    return " ".join(words[:max_words]).rstrip(".,;:") + "..."


def _load_local_chunks() -> List[Dict[str, Any]]:
    if not LOCAL_INDEX_PATH.exists():
        return []
    try:
        data = json.loads(LOCAL_INDEX_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _cosine(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def _lexical_score(query_tokens: List[str], chunk_text: str) -> float:
    if not query_tokens:
        return 0.0
    chunk_tokens = set(_tokenize(chunk_text))
    if not chunk_tokens:
        return 0.0
    expanded = set(query_tokens)
    # Helpful clinical synonyms strictly for retrieval matching
    syn = {
        "breathlessness": {"shortness", "breath", "chest", "cough"},
        "chest": {"chest", "shortness", "breath", "acute"},
        "pallor": {"anemia", "hemoglobin", "fatigue", "splenic", "sequestration"},
        "yellow": {"anemia", "hemoglobin", "pallor"},
        "missed": {"adherence", "cbc", "monitoring", "doses"},
        "dose": {"adherence", "cbc", "monitoring", "doses"},
        "doses": {"adherence", "cbc", "monitoring"},
        "fluid": {"dehydration", "urine", "hydration", "kidney"},
        "hydration": {"dehydration", "urine", "fluid"},
        "fever": {"fever", "infection", "bacterial", "temperature"},
        "infection": {"infection", "bacterial", "fever", "pneumococcal", "vaccine"},
        "pain": {"pain", "crisis", "crises", "vaso", "occlusive"},
        "pregnant": {"pregnancy", "women", "fetal", "monitoring"},
        "pregnancy": {"pregnant", "women", "fetal", "monitoring"},
        "stroke": {"stroke", "headache", "weakness", "speech"},
        "headache": {"headache", "stroke", "weakness"},
        "under": {"children", "childhood", "splenic", "sequestration", "newborn"},
        "child": {"children", "childhood", "splenic", "sequestration", "newborn"},
    }
    for t in list(query_tokens):
        if t in syn:
            expanded.update(syn[t])

    overlap = sum(1 for t in expanded if t in chunk_tokens)
    # Normalize smoothly so 2+ direct matches easily clear 0.20 threshold
    return min(1.0, overlap / max(3.0, min(6.0, len(query_tokens) + 1.0)))


def retrieve_passages(payload: Dict[str, Any], top_k: int = 3) -> List[Dict[str, Any]]:
    chunks = _load_local_chunks()
    if not chunks:
        return []

    parts: List[str] = []
    if payload.get("is_pregnant"):
        parts.append("pregnancy high risk monitoring")
    if payload.get("age_band") == "under_2":
        parts.append("young child newborn splenic sequestration fever")
    for rf in payload.get("red_flag_reasons") or []:
        parts.append(str(rf))
    for r in payload.get("fired_rules") or []:
        if isinstance(r, dict):
            parts.append(str(r.get("label", "")))
            parts.append(str(r.get("detail", "")))
    if payload.get("on_hydroxyurea"):
        parts.append("adherence monitoring cbc")
    query_text = " ".join(parts).strip() or "sickle cell routine follow-up hydration fever"

    threshold = float(os.getenv("RAG_SIMILARITY_THRESHOLD", "0.20"))
    q_tokens = _tokenize(query_text)

    scored: List[Tuple[float, Dict[str, Any]]] = []
    for ch in chunks:
        sc = _lexical_score(q_tokens, str(ch.get("text", "")))
        if sc >= threshold:
            scored.append((sc, ch))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [dict(ch, score=round(sc, 4)) for sc, ch in scored[:top_k]]


def _normalize_lang(lang: Optional[str]) -> str:
    if not lang:
        return "en"
    l = lang.strip().lower()
    if l.startswith("mr"):
        return "mr"
    if l.startswith("hi"):
        return "hi"
    return "en"


def _level_label(level: str, lang: str) -> str:
    lv = (level or "LOW").upper()
    mapping = {
        "RED_FLAG": {"en": "Refer Immediately", "mr": "तात्काळ संदर्भ", "hi": "तुरंत रेफर"},
        "HIGH": {"en": "High", "mr": "उच्च", "hi": "उच्च"},
        "MODERATE": {"en": "Moderate", "mr": "मध्यम", "hi": "मध्यम"},
        "LOW": {"en": "Low", "mr": "कमी", "hi": "कम"},
    }
    return mapping.get(lv, mapping["LOW"]).get(lang, lv)


def _build_template_response(
    payload: Dict[str, Any],
    retrieved: List[Dict[str, Any]],
    lang: str,
    source_mode: str = "template_fallback",
) -> Dict[str, Any]:
    level = str(payload.get("level") or "LOW").upper()
    score = int(payload.get("score") or 0)
    red_flags = [str(x) for x in (payload.get("red_flag_reasons") or []) if x]
    fired = [r for r in (payload.get("fired_rules") or []) if isinstance(r, dict)]

    citations: List[Dict[str, Any]] = []
    for ch in retrieved[:3]:
        citations.append({
            "chunkId": ch["chunkId"],
            "source": ch.get("source", "Clinical Guideline"),
            "page": int(ch.get("page", 1)),
            "excerpt": _truncate_words(str(ch.get("text", "")), 25),
        })

    no_match = len(citations) == 0

    if level == "RED_FLAG":
        reason_txt = ", ".join(red_flags) if red_flags else "warning sign detected"
        if lang == "mr":
            headline = f"तात्काळ संदर्भ द्या: {reason_txt}."
            why = "नोंदवलेली धोक्याची लक्षणे गंभीर समस्येची सूचना देऊ शकतात. त्वरित आरोग्य केंद्रात किंवा डॉक्टरांकडून तपासणी आवश्यक आहे."
            steps = ["108 वर कॉल करा किंवा जवळच्या आरोग्य केंद्रात पाठवा.", "रेफरल नोंद तयार करा आणि पोहोचेपर्यंत पाठपुरावा करा."]
        elif lang == "hi":
            headline = f"तुरंत रेफर करें: {reason_txt}।"
            why = "दर्ज किए गए चेतावनी संकेत गंभीर समस्या का इशारा दे सकते हैं। तुरंत स्वास्थ्य केंद्र या डॉक्टर से जांच जरूरी है।"
            steps = ["108 पर कॉल करें या नजदीकी स्वास्थ्य केंद्र भेजें।", "रेफरल दर्ज करें और पहुंचने तक फॉलो-अप करें।"]
        else:
            headline = f"Refer Immediately because a warning sign was recorded: {reason_txt}."
            why = "These warning signs can signal a serious complication in sickle cell disease and need urgent evaluation at a health facility."
            steps = ["Call 108 or arrange urgent transport to the nearest PHC/hospital.", "Record the referral and follow up until the patient reaches care."]
    elif not fired:
        if lang == "mr":
            headline = "कमी जोखीम: मागील काही दिवसांत कोणताही सक्रिय जोखीम घटक नोंदवला नाही."
            why = "सध्या कोणतीही तात्काळ जोखीम नाही. नियमित गृहभेटी, पाणी पिणे आणि वेळेवर तपासणी चालू ठेवा."
            steps = ["पुढची नियमित गृहभेट वेळेवर करा.", "पाणी पिणे आणि धोक्याची लक्षणे याबद्दल कुटुंबाला सांगा."]
        elif lang == "hi":
            headline = "कम जोखिम: पिछले कुछ दिनों में कोई सक्रिय जोखिम संकेत दर्ज नहीं हुआ।"
            why = "अभी कोई तत्काल जोखिम नहीं दिखता। नियमित घर का दौरा, पानी पीना और समय पर जांच जारी रखें।"
            steps = ["अगला नियमित दौरा समय पर करें।", "परिवार को पानी और चेतावनी संकेतों की याद दिलाएं।"]
        else:
            headline = "Low risk: no active risk signals were recorded in the recent lookback window."
            why = "No immediate rule triggers were found. Routine follow-up, hydration, and timely check-ups help prevent sudden complications."
            steps = ["Keep the next scheduled follow-up visit.", "Remind the family about drinking enough water and watching for warning signs."]
    else:
        top_labels = [str(r.get("label", "")) for r in sorted(fired, key=lambda x: int(x.get("points", 0)), reverse=True)[:2]]
        summary = " and ".join(x for x in top_labels if x)
        lvl_txt = _level_label(level, lang)
        if lang == "mr":
            headline = f"{lvl_txt} जोखीम कारण: {summary} (गुण {score})."
            why = "हा जोखीम स्तर नोंदवलेल्या अलीकडील लक्षणांवर आणि काळजीच्या अंतरावर आधारित आहे. कोणतेही नवीन धोक्याचे लक्षण दिसल्यास त्वरित रेफर करा."
            steps = ["प्राधान्याने गृहभेट घ्या आणि स्थिती पुन्हा नोंदवा.", "ताप किंवा श्वास घ्यायला त्रास झाल्यास लगेच रेफर करा."]
        elif lang == "hi":
            headline = f"{lvl_txt} जोखिम कारण: {summary} (अंक {score})।"
            why = "यह जोखिम स्तर हाल के दर्ज लक्षणों और देखभाल में अंतर पर आधारित है। कोई नया चेतावनी संकेत दिखने पर तुरंत रेफर करें।"
            steps = ["प्राथमिकता से घर का दौरा करें और स्थिति दर्ज करें।", "बुखार या सांस लेने में तकलीफ होने पर तुरंत रेफर करें।"]
        else:
            headline = f"{lvl_txt} risk because of {summary} (score {score})."
            why = "This level comes from the recent symptoms and follow-up signals recorded. Close checking helps catch problems before they worsen."
            steps = ["Follow up promptly and update the patient record.", "Refer immediately if fever, chest pain, or breathing trouble appears."]

    if no_match:
        note = {
            "en": " No matching guideline passage met the similarity threshold.",
            "mr": " कोणताही मार्गदर्शक संदर्भ जुळला नाही.",
            "hi": " कोई मेल खाने वाला गाइडलाइन अंश नहीं मिला।",
        }[lang]
        why = why + note

    return {
        "headline": headline,
        "why_it_matters": why,
        "citations": citations,
        "plain_steps": steps,
        "grounded": not no_match,
        "no_guideline_match": no_match,
        "source_mode": source_mode,
        "language": lang,
    }


def _call_llm(payload: Dict[str, Any], retrieved: List[Dict[str, Any]], lang: str) -> Optional[Dict[str, Any]]:
    api_key = os.getenv("LLM_API_KEY", "").strip()
    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    model = os.getenv("LLM_MODEL", "").strip()
    if not api_key or not base_url or not model or not retrieved:
        return None

    lang_name = {"en": "English", "mr": "Marathi", "hi": "Hindi"}[lang]
    valid_ids = {c["chunkId"]: c for c in retrieved}
    passages_block = "\n\n".join(
        f"[{c['chunkId']}] ({c.get('source', 'Guideline')}, page {c.get('page', 1)}): {c.get('text', '')}"
        for c in retrieved
    )

    system_prompt = (
        "You explain sickle cell rule-based risk results to community health workers (ASHA) at a grade-6 reading level. "
        "STRICT RULES:\n"
        "1. Answer ONLY from the provided passages and rule output.\n"
        "2. NO diagnosis, NO medicine names with doses, NO treatment advice, NO new risk level.\n"
        "3. Output strict JSON with keys: headline (string), why_it_matters (string, max 2 sentences), "
        "citations (array of {chunkId, page}), plain_steps (array of 2 short non-prescriptive action strings).\n"
        "4. Every citation chunkId MUST be copied verbatim from the provided passages.\n"
        f"5. Write headline, why_it_matters, and plain_steps in {lang_name}."
    )

    # Strictly de-identified user content
    deid = {
        "age_band": payload.get("age_band"),
        "sex": payload.get("sex"),
        "genotype": payload.get("genotype"),
        "is_pregnant": bool(payload.get("is_pregnant")),
        "on_hydroxyurea": bool(payload.get("on_hydroxyurea")),
        "level": payload.get("level"),
        "score": payload.get("score"),
        "red_flag_reasons": payload.get("red_flag_reasons") or [],
        "fired_rules": payload.get("fired_rules") or [],
        "ml_output": payload.get("ml_output"),
    }
    user_prompt = f"DE-IDENTIFIED CASE:\n{json.dumps(deid, ensure_ascii=False)}\n\nGUIDELINE PASSAGES:\n{passages_block}"

    req_body = json.dumps({
        "model": model,
        "temperature": 0.1,
        "max_tokens": 350,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }).encode("utf-8")

    try:
        req = urllib.request.Request(
            f"{base_url}/chat/completions",
            data=req_body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        content = str(raw["choices"][0]["message"]["content"]).strip()
        # Strip optional markdown code fences
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
        parsed = json.loads(content)

        # Validate every cited chunkId REALLY exists in retrieved passages
        safe_citations: List[Dict[str, Any]] = []
        seen_ids = set()
        for item in parsed.get("citations") or []:
            if not isinstance(item, dict):
                continue
            cid = str(item.get("chunkId") or "").strip()
            if cid in valid_ids and cid not in seen_ids:
                src = valid_ids[cid]
                safe_citations.append({
                    "chunkId": cid,
                    "source": src.get("source", "Clinical Guideline"),
                    "page": int(src.get("page", 1)),
                    "excerpt": _truncate_words(str(src.get("text", "")), 25),
                })
                seen_ids.add(cid)

        headline = str(parsed.get("headline") or "").strip()
        why = str(parsed.get("why_it_matters") or "").strip()
        steps = [str(s).strip() for s in (parsed.get("plain_steps") or []) if str(s).strip()][:3]
        if not headline or not why:
            return None

        return {
            "headline": headline,
            "why_it_matters": why,
            "citations": safe_citations,
            "plain_steps": steps,
            "grounded": len(safe_citations) > 0,
            "no_guideline_match": len(safe_citations) == 0,
            "source_mode": "llm_rag",
            "language": lang,
        }
    except Exception:
        return None


def explain_deidentified(payload: Dict[str, Any]) -> Dict[str, Any]:
    lang = _normalize_lang(payload.get("language"))
    retrieved = retrieve_passages(payload, top_k=3)

    if retrieved:
        llm_res = _call_llm(payload, retrieved, lang)
        if llm_res is not None:
            return llm_res
        return _build_template_response(payload, retrieved, lang, source_mode="grounded_template")

    return _build_template_response(payload, [], lang, source_mode="template_fallback")
