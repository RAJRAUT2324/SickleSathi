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
DEFAULT_NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b"
AGENT_DISCLAIMER = "Decision support only. Not a diagnosis or prescription."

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


def _load_mongo_chunks() -> List[Dict[str, Any]]:
    mongo_uri = os.getenv("MONGODB_URI", "").strip()
    if not mongo_uri:
        return []
    db_name = os.getenv("MONGODB_DATABASE", "sicklesathi").strip()
    try:
        from pymongo import MongoClient  # type: ignore

        client = MongoClient(mongo_uri, serverSelectionTimeoutMS=2500)
        docs = list(client[db_name]["guideline_chunks"].find({}, {"_id": 0}))
        client.close()
        return docs
    except Exception:
        return []


def _load_local_chunks() -> List[Dict[str, Any]]:
    mongo_docs = _load_mongo_chunks()
    if mongo_docs:
        return mongo_docs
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


def _compute_ml_status_pill(payload: Dict[str, Any]) -> str:
    ml_block = payload.get("mlSecondOpinion") if isinstance(payload.get("mlSecondOpinion"), dict) else None
    ml_legacy = payload.get("ml_output") if isinstance(payload.get("ml_output"), dict) else None
    if ml_block is not None:
        if ml_block.get("available"):
            return "ML cached" if ml_block.get("cached") else "ML live"
        return "ML offline - using rule + cached context"
    if ml_legacy is not None:
        return "ML live"
    return "ML offline - using rule + cached context"


def _build_combined_reasoning(payload: Dict[str, Any], lang: str) -> str:
    rule_block = payload.get("ruleEngine") if isinstance(payload.get("ruleEngine"), dict) else {}
    ml_block = payload.get("mlSecondOpinion") if isinstance(payload.get("mlSecondOpinion"), dict) else {}
    wx_block = payload.get("weatherContext") if isinstance(payload.get("weatherContext"), dict) else {}

    level = str(rule_block.get("level") or payload.get("level") or "LOW").upper()
    points = int(rule_block.get("points") if rule_block.get("points") is not None else (payload.get("score") or 0))
    bypassed = bool(rule_block.get("bypassedScoring")) or level == "RED_FLAG"
    red_flags = [str(x) for x in (rule_block.get("redFlags") or payload.get("red_flag_reasons") or []) if x]

    ml_avail = bool(ml_block.get("available")) or isinstance(payload.get("ml_output"), dict)
    ml_prob = ml_block.get("probability") if ml_avail and ml_block.get("probability") is not None else (
        (payload.get("ml_output") or {}).get("probability") if isinstance(payload.get("ml_output"), dict) else None
    )
    ml_label = str(ml_block.get("label") or (payload.get("ml_output") or {}).get("label") or "").replace("_", " ")
    ml_cached = bool(ml_block.get("cached"))

    wx_temp = wx_block.get("temperatureC")
    wx_hum = wx_block.get("humidityPct")
    wx_flags = wx_block.get("flags") or []

    if lang == "mr":
        r_txt = (
            f"नियम इंजिनने रेड फ्लॅग ({', '.join(red_flags) or 'धोक्याचे लक्षण'}) नोंदवला आणि गुणमोजणी वगळली."
            if bypassed
            else f"नियम इंजिननुसार जोखीम {level} आहे (गुण: {points})."
        )
        m_txt = (
            f" प्रायोगिक ML ({'कॅश' if ml_cached else 'थेट'}) अंदाज {round(float(ml_prob) * 100)}% ({ml_label}) आहे."
            if ml_avail and ml_prob is not None
            else " प्रायोगिक ML ऑफलाइन असल्यामुळे नियमाधारित व कॅश केलेला संदर्भ वापरला आहे."
        )
        w_txt = (
            f" स्थानिक हवामान {wx_temp}°C" + (f", आर्द्रता {round(float(wx_hum))}%" if wx_hum is not None else "") + " (उदाहरणार्थ संदर्भ)."
            if wx_temp is not None
            else ""
        )
        return r_txt + m_txt + w_txt

    if lang == "hi":
        r_txt = (
            f"नियम इंजन ने रेड फ्लैग ({', '.join(red_flags) or 'चेतावनी संकेत'}) दर्ज कर अंक गिनती छोड़ दी।"
            if bypassed
            else f"नियम इंजन के अनुसार जोखिम {level} है (अंक: {points})।"
        )
        m_txt = (
            f" प्रायोगिक ML ({'कैश' if ml_cached else 'लाइव'}) अनुमान {round(float(ml_prob) * 100)}% ({ml_label}) है।"
            if ml_avail and ml_prob is not None
            else " प्रायोगिक ML ऑफ़लाइन होने से नियम और कैश संदर्भ का उपयोग किया गया है।"
        )
        w_txt = (
            f" स्थानीय मौसम {wx_temp}°C" + (f", आर्द्रता {round(float(wx_hum))}%" if wx_hum is not None else "") + " (उदाहरणार्थ संदर्भ)।"
            if wx_temp is not None
            else ""
        )
        return r_txt + m_txt + w_txt

    r_txt = (
        f"The rule engine triggered a Red Flag ({', '.join(red_flags) or 'warning sign'}) and bypassed scoring for immediate referral."
        if bypassed
        else f"The rule engine scored {points} points ({level} band)."
    )
    if ml_avail and ml_prob is not None:
        m_txt = f" The experimental ML model ({'cached' if ml_cached else 'live'}) predicted {round(float(ml_prob) * 100)}% ({ml_label or 'signal'})."
    else:
        m_txt = " The experimental ML check is offline, so guidance relies on deterministic rules and cached context."
    w_txt = ""
    if wx_temp is not None:
        flag_note = f" [{', '.join(str(f).replace('_', ' ') for f in wx_flags)}]" if wx_flags else ""
        w_txt = f" Local weather is {wx_temp}°C" + (f", {round(float(wx_hum))}% humidity" if wx_hum is not None else "") + f"{flag_note} (illustrative context only)."
    return r_txt + m_txt + w_txt


def _format_trigger_phrase(payload: Dict[str, Any], lang: str) -> str:
    facts = [f for f in (payload.get("trigger_facts") or []) if isinstance(f, dict)]
    age_band = str(payload.get("age_band") or "")
    parts: List[str] = []
    for f in facts[:3]:
        ftype = str(f.get("type") or "").lower()
        date_str = f.get("date")
        if ftype == "fever":
            days = f.get("feverDays") or 1
            if lang == "mr":
                parts.append(f"{days} दिवसांचा ताप" + (f" ({date_str} रोजी नोंद)" if date_str else ""))
            elif lang == "hi":
                parts.append(f"{days} दिन का बुखार" + (f" ({date_str} को दर्ज)" if date_str else ""))
            else:
                parts.append(f"fever for {days} day(s)" + (f" recorded on {date_str}" if date_str else ""))
        elif ftype == "pain":
            sev = f.get("severity")
            if lang == "mr":
                parts.append((f"वेदना {sev}/10" if sev else "वेदना") + (f" ({date_str})" if date_str else ""))
            elif lang == "hi":
                parts.append((f"दर्द {sev}/10" if sev else "दर्द") + (f" ({date_str})" if date_str else ""))
            else:
                parts.append((f"pain ({sev}/10)" if sev else "pain") + (f" recorded on {date_str}" if date_str else ""))
        elif ftype == "breathlessness":
            parts.append("धाप लागणे" if lang == "mr" else ("साँस फूलना" if lang == "hi" else "breathlessness" + (f" recorded on {date_str}" if date_str else "")))
        elif ftype == "pallor":
            parts.append("फिकटपणा किंवा पिवळे डोळे" if lang == "mr" else ("पीलापन या पीली आँखें" if lang == "hi" else "pallor or yellow eyes" + (f" recorded on {date_str}" if date_str else "")))
        elif ftype == "low_fluid":
            parts.append("कमी पाणी पिणे" if lang == "mr" else ("कम पानी पीना" if lang == "hi" else "low fluid intake" + (f" recorded on {date_str}" if date_str else "")))
        elif ftype == "missed_dose":
            parts.append("औषधाची गोळी चुकणे" if lang == "mr" else ("दवा की खुराक छूटना" if lang == "hi" else "missed dose" + (f" recorded on {date_str}" if date_str else "")))
    if age_band == "under_2":
        parts.append("मूल 2 वर्षांखालील आहे" if lang == "mr" else ("बच्चा 2 वर्ष से छोटा है" if lang == "hi" else "the child is under 2 years"))
    return ", ".join(parts)


def _ml_agreement_sentence(payload: Dict[str, Any], level: str, lang: str) -> str:
    ml = payload.get("ml_output") or payload.get("mlSecondOpinion") or {}
    prob = ml.get("probability") if isinstance(ml, dict) else None
    if prob is None:
        return {
            "en": "The experimental model is offline, so the rule level is final.",
            "mr": "प्रायोगिक मॉडेल ऑफलाइन आहे, त्यामुळे नियम-आधारित पातळी अंतिम आहे.",
            "hi": "प्रायोगिक मॉडल ऑफ़लाइन है, इसलिए नियम स्तर अंतिम है।",
        }[lang]
    pct = round(float(prob) * 100)
    ml_high = float(prob) >= 0.5
    rule_high = level in ("HIGH", "RED_FLAG")
    agree = (ml_high == rule_high)
    if lang == "mr":
        rel = "जुळते" if agree else "वेगळे मत देते"
        return f"प्रायोगिक मॉडेलचा (सिंथेटिक डेटावर प्रशिक्षित) अंदाज {pct}% असून तो नियमाशी {rel}; नियम-आधारित पातळीच अंतिम आहे."
    if lang == "hi":
        rel = "सहमत है" if agree else "अलग मत देता है"
        return f"प्रायोगिक मॉडल (सिंथेटिक डेटा पर प्रशिक्षित) का अनुमान {pct}% है और यह नियम से {rel}; नियम स्तर ही अंतिम है।"
    rel = "agrees" if agree else "disagrees"
    return f"The experimental model (trained on synthetic data) estimates {pct}% and {rel} with the rule check; the rule level is always final."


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

    citations = validate_and_dedupe_citations(
        [ch["chunkId"] for ch in retrieved if ch.get("chunkId")],
        {ch["chunkId"]: ch for ch in retrieved if ch.get("chunkId")},
        max_count=3,
    )
    no_match = len(citations) == 0
    trigger_phrase = _format_trigger_phrase(payload, lang)

    if level == "RED_FLAG":
        reason_txt = trigger_phrase or ", ".join(red_flags) or "warning sign"
        if lang == "mr":
            headline = f"तात्काळ संदर्भ द्या — {reason_txt}."
            why = (
                f"{reason_txt} नोंदवले गेले आहे. सिकल सेल आजारात ही लक्षणे गंभीर संसर्ग किंवा अचानक रक्ताची कमतरता "
                f"दर्शवू शकतात आणि ती लवकर वाढू शकतात. आता लगेच 108 वर कॉल करा किंवा जवळच्या PHC/रुग्णालयात तात्काळ पाठवा."
            )
            steps = ["108 वर कॉल करा किंवा तात्काळ वाहनाची व्यवस्था करा.", "निघण्यापूर्वी PHC ला कळवा आणि रुग्ण पोहोचेपर्यंत पाठपुरावा करा."]
        elif lang == "hi":
            headline = f"तुरंत रेफर करें — {reason_txt}।"
            why = (
                f"{reason_txt} दर्ज किया गया है। सिकल सेल रोग में ये संकेत गंभीर संक्रमण या अचानक खून की कमी "
                f"का खतरा दिखा सकते हैं और तेजी से बढ़ सकते हैं। अभी 108 पर कॉल करें या नजदीकी PHC/अस्पताल तुरंत रेफर करें।"
            )
            steps = ["108 पर कॉल करें या तुरंत वाहन की व्यवस्था करें।", "निकलने से पहले PHC को सूचित करें और पहुंचने तक फॉलो-अप करें।"]
        else:
            headline = f"Refer Immediately — {reason_txt}."
            why = (
                f"{reason_txt[:1].upper() + reason_txt[1:]} was recorded. "
                "In sickle cell disease, this can mean a serious infection or sudden organ problem that gets worse fast. "
                "Call 108 or take the patient to the nearest PHC or hospital right away."
            )
            steps = ["Call 108 or arrange urgent transport now.", "Call the PHC before leaving and track until the patient reaches care."]
    elif not fired:
        ml_cmp = _ml_agreement_sentence(payload, level, lang)
        if lang == "mr":
            headline = "कमी जोखीम: मागील काही दिवसांत कोणताही सक्रिय जोखीम घटक नोंदवला नाही."
            why = f"मागील काही दिवसांत कोणतेही गंभीर किंवा जोखमीचे लक्षण नोंदवलेले नाही. {ml_cmp} नियमित गृहभेट, भरपूर पाणी आणि तपासणी चालू ठेवा."
            steps = ["पुढची नियमित गृहभेट वेळेवर करा.", "पाणी पिणे आणि धोक्याची लक्षणे याबद्दल कुटुंबाला सांगा."]
        elif lang == "hi":
            headline = "कम जोखिम: पिछले कुछ दिनों में कोई सक्रिय जोखिम संकेत दर्ज नहीं हुआ।"
            why = f"पिछले कुछ दिनों में कोई गंभीर या जोखिम संकेत दर्ज नहीं हुआ है। {ml_cmp} नियमित दौरा, पर्याप्त पानी और समय पर जांच जारी रखें।"
            steps = ["अगला नियमित दौरा समय पर करें।", "परिवार को पानी और चेतावनी संकेतों की याद दिलाएं।"]
        else:
            headline = "Low risk: no active warning signals were recorded in the last 14 days."
            why = f"No urgent symptoms or missed-care signals were recorded recently. {ml_cmp} Keep routine follow-up visits and remind the family about drinking enough water."
            steps = ["Keep the next scheduled follow-up visit.", "Remind the family about drinking enough water and watching for warning signs."]
    else:
        top_labels = [str(r.get("label", "")) for r in sorted(fired, key=lambda x: int(x.get("points", 0)), reverse=True)[:2]]
        summary = trigger_phrase or " and ".join(x for x in top_labels if x)
        lvl_txt = _level_label(level, lang)
        ml_cmp = _ml_agreement_sentence(payload, level, lang)
        if lang == "mr":
            headline = f"{lvl_txt} जोखीम (गुण {score}): {summary}."
            why = f"{summary} यामुळे सध्याची जोखीम पातळी {lvl_txt} आहे (गुण {score}). {ml_cmp} लवकर तपासणी केल्यास गंभीर त्रास टाळता येतो."
            steps = ["प्राधान्याने गृहभेट घ्या आणि स्थिती पुन्हा नोंदवा.", "ताप किंवा श्वास घ्यायला त्रास झाल्यास लगेच रेफर करा."]
        elif lang == "hi":
            headline = f"{lvl_txt} जोखिम (अंक {score}): {summary}।"
            why = f"{summary} के कारण वर्तमान जोखिम स्तर {lvl_txt} है (अंक {score})। {ml_cmp} समय पर जांच से गंभीर परेशानी से बचा जा सकता है।"
            steps = ["प्राथमिकता से घर का दौरा करें और स्थिति दर्ज करें।", "बुखार या सांस लेने में तकलीफ होने पर तुरंत रेफर करें।"]
        else:
            headline = f"{lvl_txt} risk (score {score}): {summary}."
            why = f"This patient is in the {lvl_txt} band (score {score}) because of {summary}. {ml_cmp} Checking in early helps prevent sudden complications."
            steps = ["Follow up promptly and update the patient record.", "Refer immediately if fever, chest pain, or breathing trouble appears."]

    if no_match:
        note = {
            "en": " No matching guideline proof was found.",
            "mr": " कोणताही मार्गदर्शक पुरावा आढळला नाही.",
            "hi": " कोई गाइडलाइन प्रमाण नहीं मिला।",
        }[lang]
        why = why + note

    return {
        "headline": headline,
        "combined_reasoning": _build_combined_reasoning(payload, lang),
        "ml_status_pill": _compute_ml_status_pill(payload),
        "why_it_matters": why,
        "citations": citations,
        "plain_steps": steps,
        "grounded": not no_match,
        "no_guideline_match": no_match,
        "source_mode": source_mode,
        "language": lang,
    }


def _resolve_llm_config() -> Tuple[str, str, str]:
    api_key = (
        os.getenv("LLM_API_KEY", "").strip()
        or os.getenv("NVIDIA_API_KEY", "").strip()
        or os.getenv("NVAPI", "").strip()
    )
    provider = os.getenv("LLM_PROVIDER", "nvidia").strip().lower()
    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    if not base_url and provider in ("nvidia", "nvidia_nim", "nim", "openai_compatible"):
        base_url = DEFAULT_NVIDIA_BASE_URL
    model = os.getenv("LLM_MODEL", "").strip() or DEFAULT_NVIDIA_MODEL
    return api_key, base_url, model


def _call_llm(payload: Dict[str, Any], retrieved: List[Dict[str, Any]], lang: str) -> Optional[Dict[str, Any]]:
    api_key, base_url, model = _resolve_llm_config()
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
        "1. Answer ONLY from the provided passages, ruleEngine, mlSecondOpinion, weatherContext, and de-identified patientContext.\n"
        "2. NO diagnosis, NO medicine names with doses, NO treatment advice, NO new risk level.\n"
        "3. Synthesize BOTH the rule points/red flags AND the ML prediction (or note ML offline/cached cleanly) plus weather context.\n"
        "4. Output strict JSON with keys: headline (1 plain-language sentence), combined_reasoning (2-3 sentences combining rule + ML + agree/differ + weather), "
        "why_it_matters (max 2 sentences grounded in passages), citations (array of {chunkId, page}), plain_steps (array of 2 short non-prescriptive action strings).\n"
        "5. Every citation chunkId MUST be copied verbatim from the provided passages.\n"
        f"6. Write headline, combined_reasoning, why_it_matters, and plain_steps in {lang_name}."
    )

    # Strictly de-identified user content (NO name, ABHA, phone, village, district, or address)
    deid = {
        "ruleEngine": payload.get("ruleEngine") or {
            "level": payload.get("level"),
            "points": payload.get("score"),
            "firedRules": payload.get("fired_rules") or [],
            "redFlags": payload.get("red_flag_reasons") or [],
            "bypassedScoring": str(payload.get("level") or "").upper() == "RED_FLAG",
        },
        "mlSecondOpinion": payload.get("mlSecondOpinion") or payload.get("ml_output"),
        "weatherContext": payload.get("weatherContext") or payload.get("weather_flags"),
        "patientContext": payload.get("patientContext") or {
            "ageBand": payload.get("age_band"),
            "sex": payload.get("sex"),
            "genotype": payload.get("genotype"),
            "isPregnant": bool(payload.get("is_pregnant")),
            "onHydroxyurea": bool(payload.get("on_hydroxyurea")),
        },
    }
    user_prompt = f"DE-IDENTIFIED CASE:\n{json.dumps(deid, ensure_ascii=False)}\n\nGUIDELINE PASSAGES:\n{passages_block}"

    req_body = json.dumps({
        "model": model,
        "temperature": 0.1,
        "max_tokens": 350,
        "chat_template_kwargs": {"enable_thinking": False},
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

        # Validate every cited chunkId REALLY exists in retrieved passages (deduplicated)
        safe_citations = validate_and_dedupe_citations(parsed.get("citations") or [], valid_ids, max_count=3)

        headline = str(parsed.get("headline") or "").strip()
        combined = str(parsed.get("combined_reasoning") or "").strip() or _build_combined_reasoning(payload, lang)
        why = str(parsed.get("why_it_matters") or "").strip()
        steps = [str(s).strip() for s in (parsed.get("plain_steps") or []) if str(s).strip()][:3]
        if not headline or not why:
            return None

        # Reuse Phase D-C validator: reject LLM rewrite if it adds numbers, durations, or signs absent from facts
        det_ref = _build_template_response(payload, retrieved, lang, source_mode="grounded_template")
        allowed_ref_text = f"{det_ref['headline']} {det_ref['why_it_matters']} {json.dumps(payload.get('trigger_facts') or [], ensure_ascii=False)}"
        from voice_service import validate_no_new_facts
        ok, _ = validate_no_new_facts(why, allowed_ref_text)
        if not ok:
            return None

        return {
            "headline": headline,
            "combined_reasoning": combined,
            "ml_status_pill": _compute_ml_status_pill(payload),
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
    lang = _normalize_lang(payload.get("lang") or payload.get("language"))
    retrieved = retrieve_passages(payload, top_k=3)

    if retrieved:
        llm_res = _call_llm(payload, retrieved, lang)
        if llm_res is not None:
            return llm_res
        return _build_template_response(payload, retrieved, lang, source_mode="grounded_template")

    return _build_template_response(payload, [], lang, source_mode="template_fallback")


def _retrieve_for_query(query: str, patient_context: Dict[str, Any], top_k: int = 3) -> List[Dict[str, Any]]:
    chunks = _load_local_chunks()
    if not chunks:
        return []
    parts = [query]
    if patient_context.get("is_pregnant"):
        parts.append("pregnancy high risk monitoring")
    if patient_context.get("age_band") == "under_2":
        parts.append("child splenic sequestration fever")
    for rf in patient_context.get("red_flag_reasons") or []:
        parts.append(str(rf))
    for fr in patient_context.get("fired_rules") or []:
        parts.append(str(fr))
    threshold = float(os.getenv("RAG_SIMILARITY_THRESHOLD", "0.20"))
    q_tokens = _tokenize(" ".join(parts))

    scored: List[Tuple[float, Dict[str, Any]]] = []
    for ch in chunks:
        sc = _lexical_score(q_tokens, str(ch.get("text", "")))
        if sc >= threshold:
            scored.append((sc, ch))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [dict(ch, score=round(sc, 4)) for sc, ch in scored[:top_k]]


def validate_and_dedupe_citations(
    raw_citations: List[Any],
    valid_map: Dict[str, Dict[str, Any]],
    max_count: int = 3,
) -> List[Dict[str, Any]]:
    """Keep only citations whose chunkId exists in the validated map, deduplicated by chunkId."""
    safe: List[Dict[str, Any]] = []
    seen = set()
    for item in raw_citations or []:
        cid = ""
        if isinstance(item, dict):
            cid = str(item.get("chunkId") or "").strip()
        elif isinstance(item, str):
            cid = item.strip()
        if not cid or cid in seen or cid not in valid_map:
            continue
        src = valid_map[cid]
        safe.append({
            "chunkId": cid,
            "source": src.get("source", "Clinical Guideline"),
            "page": int(src.get("page", 1)),
            "excerpt": _truncate_words(str(src.get("text", "")), 25),
        })
        seen.add(cid)
        if len(safe) >= max_count:
            break
    return safe


def answer_agent_question(payload: Dict[str, Any]) -> Dict[str, Any]:
    lang = _normalize_lang(payload.get("language"))
    question = str(payload.get("question") or "").strip()
    ctx = payload.get("patient_context") if isinstance(payload.get("patient_context"), dict) else {}

    # Strip any direct identifiers defensively even if a caller accidentally passes them
    safe_ctx = {
        k: v
        for k, v in ctx.items()
        if k.lower() not in {"name", "abha", "abhaid", "abha_id", "phone", "phcphone", "phc_phone", "village", "district", "syntheticid", "provisionalid"}
    }

    all_chunks_map = {str(c.get("chunkId", "")): c for c in _load_local_chunks() if c.get("chunkId")}
    retrieved = _retrieve_for_query(question, safe_ctx, top_k=3)
    valid_ids = {c["chunkId"]: c for c in retrieved if c.get("chunkId") in all_chunks_map}
    citations = validate_and_dedupe_citations([c["chunkId"] for c in retrieved], valid_ids, max_count=3)

    what_to_do_label = {"en": "What to do:", "mr": "काय करावे:", "hi": "क्या करें:"}[lang]
    no_proof_msg = {
        "en": "No guideline proof found.",
        "mr": "मार्गदर्शक पुरावा आढळला नाही.",
        "hi": "कोई गाइडलाइन प्रमाण नहीं मिला।",
    }[lang]

    api_key, base_url, model = _resolve_llm_config()
    if api_key and base_url and model:
        lang_name = {"en": "English", "mr": "Marathi", "hi": "Hindi"}[lang]
        passages_block = "\n\n".join(
            f"[{c['chunkId']}] ({c.get('source', 'Guideline')}, page {c.get('page', 1)}): {c.get('text', '')}"
            for c in retrieved
        ) or "No matching guideline passages met the threshold."

        system_prompt = (
            "You are SickleSathi's decision-support assistant for rural ASHA workers in Maharashtra.\n"
            "STRICT RULES:\n"
            "1. Use ONLY the de-identified patient context and guideline passages.\n"
            "2. No diagnosis, no medicine names with doses, no treatment prescriptions, never change the rule-based risk level.\n"
            "3. Answer in simple words (grade-6 reading level): 2 to 4 short sentences, followed by ONE line starting with "
            f"'{what_to_do_label}' (if a red flag or warning sign exists, tell them to call 108 and refer immediately).\n"
            "4. If no passage is relevant, return citations as [] and begin by noting that no guideline proof was found.\n"
            "5. Return strict JSON with keys: answer (string), citations (array of {chunkId, page}). Every chunkId must be verbatim from the passages.\n"
            f"6. Write ONLY in {lang_name}."
        )
        user_prompt = (
            f"QUESTION: {question}\n\n"
            f"DE-IDENTIFIED PATIENT CONTEXT:\n{json.dumps(safe_ctx, ensure_ascii=False)}\n\n"
            f"GUIDELINE PASSAGES:\n{passages_block}"
        )
        req_body = json.dumps({
            "model": model,
            "temperature": 0.15,
            "max_tokens": 350,
            "chat_template_kwargs": {"enable_thinking": False},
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
            with urllib.request.urlopen(req, timeout=14) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            raw_msg = raw["choices"][0]["message"]
            content = str(raw_msg.get("content") or "").strip()
            if content.startswith("```"):
                content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
            ans = ""
            safe_cits: List[Dict[str, Any]] = []
            try:
                parsed = json.loads(content)
                ans = str(parsed.get("answer") or "").strip()
                safe_cits = validate_and_dedupe_citations(parsed.get("citations") or [], valid_ids, max_count=3)
            except Exception:
                # If the LLM returned plain text, only attach validated retrieved citations (never fake ones)
                ans = content[:700]
                safe_cits = citations
            if ans:
                if not safe_cits and no_proof_msg.lower().rstrip(".") not in ans.lower():
                    ans = f"{no_proof_msg} {ans}"
                return {
                    "answer": ans,
                    "citations": safe_cits,
                    "no_guideline_match": len(safe_cits) == 0,
                    "source_mode": "nvidia_nim_rag",
                    "language": lang,
                    "disclaimer": AGENT_DISCLAIMER,
                }
        except Exception:
            pass

    # Deterministic grounded template fallback when LLM_API_KEY is unset or unreachable
    risk_lvl = str(safe_ctx.get("risk_level") or "LOW").upper()
    open_tasks = safe_ctx.get("open_tasks") or []
    rf_reasons = safe_ctx.get("red_flag_reasons") or []
    if risk_lvl == "RED_FLAG":
        ans = {
            "en": (
                f"Current rule-based status is Refer Immediately ({', '.join(rf_reasons) if rf_reasons else 'warning sign'}). "
                "Warning signs in sickle cell disease can worsen quickly and need urgent clinic evaluation.\n"
                "What to do: Call 108 or arrange immediate referral to the PHC and follow up until the patient reaches care."
            ),
            "mr": (
                f"सध्याची नियम-आधारित स्थिती 'तात्काळ संदर्भित करा' आहे ({', '.join(rf_reasons) if rf_reasons else 'धोक्याचे लक्षण'}). "
                "सिकल सेलमध्ये धोक्याची लक्षणे वेगाने वाढू शकतात आणि तातडीची तपासणी आवश्यक आहे.\n"
                "काय करावे: त्वरित 108 वर कॉल करा किंवा PHC मध्ये पाठवा आणि रुग्ण पोहोचेपर्यंत पाठपुरावा करा."
            ),
            "hi": (
                f"वर्तमान नियम-आधारित स्थिति 'तुरंत रेफर करें' है ({', '.join(rf_reasons) if rf_reasons else 'चेतावनी संकेत'})। "
                "सिकल सेल में चेतावनी संकेत तेजी से बढ़ सकते हैं और तुरंत जाँच आवश्यक है।\n"
                "क्या करें: तुरंत 108 पर कॉल करें या PHC रेफर करें और पहुँचने तक फॉलो-अप करें।"
            ),
        }[lang]
    else:
        task_note = (
            f" Open follow-up items: {len(open_tasks)}."
            if lang == "en"
            else (f" प्रलंबित कामे: {len(open_tasks)}." if lang == "mr" else f" लंबित कार्य: {len(open_tasks)}।")
        )
        ans = {
            "en": (
                f"Current rule-based risk level is {risk_lvl} (score {safe_ctx.get('risk_score', 0)}).{task_note} "
                "Watch closely for fever, severe pain, chest pain, breathlessness, or sudden paleness.\n"
                "What to do: Encourage drinking plenty of water, complete scheduled follow-up visits, and refer immediately if any warning sign appears."
            ),
            "mr": (
                f"सध्याची नियम-आधारित जोखीम पातळी {risk_lvl} आहे (गुण {safe_ctx.get('risk_score', 0)}).{task_note} "
                "ताप, तीव्र वेदना, छातीत दुखणे, धाप लागणे किंवा अचानक फिकटपणा याकडे लक्ष ठेवा.\n"
                "काय करावे: भरपूर पाणी पिण्यास सांगा, नियोजित भेटी पूर्ण करा आणि कोणतेही धोक्याचे लक्षण दिसल्यास तात्काळ संदर्भित करा."
            ),
            "hi": (
                f"वर्तमान नियम-आधारित जोखिम स्तर {risk_lvl} है (अंक {safe_ctx.get('risk_score', 0)})।{task_note} "
                "बुखार, तेज दर्द, सीने में दर्द, साँस फूलने या अचानक पीलापन पर नजर रखें।\n"
                "क्या करें: पर्याप्त पानी पीने की सलाह दें, तय फॉलो-अप पूरे करें और कोई भी चेतावनी संकेत दिखे तो तुरंत रेफर करें।"
            ),
        }[lang]

    if not citations:
        ans = f"{no_proof_msg} {ans}"

    return {
        "answer": ans,
        "citations": citations,
        "no_guideline_match": len(citations) == 0,
        "source_mode": "grounded_template" if citations else "template_fallback",
        "language": lang,
        "disclaimer": AGENT_DISCLAIMER,
    }
