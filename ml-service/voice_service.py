import io
import json
import os
import re
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from rag.engine import _resolve_llm_config

MAX_STT_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_STT_SECONDS = 60.0

PHONE_OR_LONG_NUM_RE = re.compile(r"(?:\+?91[\s-]?)?[6-9]\d{9}|\b\d{6,}\b")
NUMBER_RE = re.compile(r"\b\d+(?:\.\d+)?\b")
DAYS_RE = re.compile(r"(\d{1,2})\s*(?:days?|d\b|दिवस|दिन)", re.IGNORECASE | re.UNICODE)

SCD_SIGN_PATTERNS: Dict[str, List[str]] = {
    "fever": ["fever", "temp", "hot", "tap", "bukhar", "ताप", "बुखार", "गरम"],
    "pain": ["pain", "ache", "hurt", "dukh", "vedna", "dard", "दुख", "वेदना", "दर्द"],
    "low_fluid": [
        "low fluid", "less water", "no water", "dehydrat", "pani kami", "kam pani",
        "कमी पाणी", "पाणी कमी", "कम पानी", "तहान", "प्यास",
    ],
    "breathlessness": [
        "breath", "chest pain", "cough", "shwas", "saans", "chati",
        "श्वास", "छातीत", "सांस", "सीने में",
    ],
    "pallor": [
        "pale", "pallor", "yellow eyes", "jaundice", "fikat", "pila", "peela",
        "फिकट", "पिवळे डोळे", "कावीळ", "पीला", "पीले",
    ],
    "missed_dose": [
        "missed dose", "skipped", "forgot medicine", "goli chukli", "dawa bhul",
        "गोळी चुकली", "औषध विसर", "दवा भूल", "खुराक छूट",
    ],
    "infection": ["infection", "swelling", "sansarg", "suj", "संसर्ग", "सूज", "संक्रमण", "सूजन"],
}

SIGN_DISPLAY_LABELS = {
    "en": {
        "fever": "fever",
        "pain": "pain",
        "low_fluid": "low fluid intake",
        "breathlessness": "breathlessness / chest pain",
        "pallor": "pallor / yellow eyes",
        "missed_dose": "missed dose",
        "infection": "infection signs",
    },
    "mr": {
        "fever": "ताप",
        "pain": "वेदना",
        "low_fluid": "कमी पाणी",
        "breathlessness": "धाप / छातीत दुखणे",
        "pallor": "फिकटपणा / पिवळे डोळे",
        "missed_dose": "औषधाची गोळी चुकली",
        "infection": "संसर्गाची लक्षणे",
    },
    "hi": {
        "fever": "बुखार",
        "pain": "दर्द",
        "low_fluid": "कम पानी",
        "breathlessness": "साँस फूलना / सीने में दर्द",
        "pallor": "पीलापन / पीली आँखें",
        "missed_dose": "दवा की खुराक छूटी",
        "infection": "संक्रमण के संकेत",
    },
}


def deidentify_text(text: str, patient_name_tokens: Optional[List[str]] = None) -> str:
    """
    Replace known patient name tokens, phone numbers, and 6+ digit sequences with placeholders.
    Never restores them after LLM calls.
    """
    cleaned = str(text or "")
    # Replace phone numbers and any 6+ digit ID/numeric sequences
    cleaned = PHONE_OR_LONG_NUM_RE.sub(
        lambda m: "[PHONE]" if len(re.sub(r"\D", "", m.group(0))) >= 10 else "[ID]",
        cleaned,
    )
    # Replace known patient name tokens (case-insensitive, min length 2)
    for tok in patient_name_tokens or []:
        t = str(tok or "").strip()
        if len(t) < 2:
            continue
        pattern = re.compile(rf"(?<!\w){re.escape(t)}(?!\w)", re.IGNORECASE | re.UNICODE)
        cleaned = pattern.sub("[NAME]", cleaned)
    return re.sub(r"\s{2,}", " ", cleaned).strip()


def extract_scd_facts(transcript: str) -> Dict[str, Any]:
    """Deterministic SCD keyword extractor run FIRST on casual/mixed speech."""
    raw = str(transcript or "").strip()
    lower = raw.lower()
    signs: List[str] = []
    for sign, needles in SCD_SIGN_PATTERNS.items():
        if any(n.lower() in lower for n in needles):
            signs.append(sign)

    durations_days: List[int] = []
    for m in DAYS_RE.finditer(raw):
        try:
            d = int(m.group(1))
            if 0 < d <= 60 and d not in durations_days:
                durations_days.append(d)
        except ValueError:
            pass

    fever_days = durations_days[0] if ("fever" in signs and durations_days) else (1 if "fever" in signs else None)
    severe_pain = any(w in lower for w in ("severe pain", "तीव्र वेदना", "बहुत दर्द", "खूप दुखत", "bad pain"))
    pain_score = 8 if severe_pain else (5 if "pain" in signs else None)

    return {
        "symptoms": signs,
        "feverDays": fever_days,
        "painScore": pain_score,
        "lowFluid": "low_fluid" in signs,
        "breathlessness": "breathlessness" in signs,
        "pallorOrYellowEyes": "pallor" in signs,
        "missedDose": "missed_dose" in signs,
        "durationsDays": durations_days,
        "numbers": sorted(set(NUMBER_RE.findall(raw))),
    }


def validate_no_new_facts(
    candidate_text: str,
    raw_text: str,
    extracted: Optional[Dict[str, Any]] = None,
) -> Tuple[bool, Optional[str]]:
    """
    Reject any LLM output containing numbers, durations, or SCD symptom signs
    that were NOT present in the original transcript or deterministic extraction.
    """
    cand = str(candidate_text or "").strip()
    if not cand:
        return False, "empty_output"

    allowed_nums: Set[str] = set(NUMBER_RE.findall(raw_text or ""))
    if extracted:
        for n in extracted.get("numbers") or []:
            allowed_nums.add(str(n))
        for d in extracted.get("durationsDays") or []:
            allowed_nums.add(str(d))
        if extracted.get("feverDays") is not None:
            allowed_nums.add(str(extracted["feverDays"]))
        if extracted.get("painScore") is not None:
            allowed_nums.add(str(extracted["painScore"]))

    cand_nums = set(NUMBER_RE.findall(cand))
    extra_nums = cand_nums - allowed_nums
    if extra_nums:
        return False, f"unexpected_numbers:{','.join(sorted(extra_nums))}"

    allowed_signs: Set[str] = set((extracted or {}).get("symptoms") or [])
    if not extracted:
        allowed_signs = set(extract_scd_facts(raw_text)["symptoms"])

    cand_signs = set(extract_scd_facts(cand)["symptoms"])
    extra_signs = cand_signs - allowed_signs
    if extra_signs:
        return False, f"unexpected_signs:{','.join(sorted(extra_signs))}"

    allowed_durations: Set[int] = set((extracted or {}).get("durationsDays") or [])
    if extracted and extracted.get("feverDays") is not None:
        allowed_durations.add(int(extracted["feverDays"]))
    cand_durations = set(extract_scd_facts(cand)["durationsDays"])
    extra_durations = cand_durations - allowed_durations
    if extra_durations:
        return False, f"unexpected_durations:{','.join(str(x) for x in sorted(extra_durations))}"

    return True, None


def _build_deterministic_note(extracted: Dict[str, Any], lang: str, fallback_text: str) -> str:
    l = lang if lang in ("en", "mr", "hi") else "en"
    signs = extracted.get("symptoms") or []
    if not signs:
        return fallback_text
    labels = [SIGN_DISPLAY_LABELS[l].get(s, s) for s in signs]
    joined = ", ".join(labels)
    fd = extracted.get("feverDays")
    if l == "mr":
        dur = f" ({fd} दिवस)" if fd and "fever" in signs else ""
        return f"नोंदवलेली लक्षणे: {joined}{dur}."
    if l == "hi":
        dur = f" ({fd} दिन)" if fd and "fever" in signs else ""
        return f"दर्ज संकेत: {joined}{dur}।"
    dur = f" ({fd} day(s))" if fd and "fever" in signs else ""
    return f"Reported SCD signs: {joined}{dur}."


def normalize_voice_note(
    transcript: str,
    language: str = "en",
    patient_name_tokens: Optional[List[str]] = None,
) -> Dict[str, Any]:
    lang = (language or "en").strip().lower()[:2]
    if lang not in ("en", "mr", "hi"):
        lang = "en"

    # Step 1: Deterministic extraction FIRST on raw transcript
    extracted = extract_scd_facts(transcript)
    # Step 2: De-identify before any LLM call (never restore placeholders)
    deid = deidentify_text(transcript, patient_name_tokens)

    det_local = _build_deterministic_note(extracted, lang, deid)
    det_en = _build_deterministic_note(extracted, "en", deid)

    api_key, base_url, model = _resolve_llm_config()
    if api_key and base_url and model and deid:
        lang_name = {"en": "English", "mr": "Marathi", "hi": "Hindi"}[lang]
        system_prompt = (
            "You clean up casual or code-mixed Marathi/Hindi/English ASHA visit notes for sickle cell care. "
            "RULES: Do NOT add any new symptoms, numbers, dates, durations, diagnoses, or medicine doses. "
            "Keep placeholders like [NAME], [PHONE], [ID] unchanged. "
            "Return strict JSON: {\"cleaned_note\": string (in " + lang_name + "), \"english_copy\": string (in English)}."
        )
        user_prompt = (
            f"DE-IDENTIFIED TRANSCRIPT:\n{deid}\n\n"
            f"DETERMINISTIC EXTRACTED FACTS:\n{json.dumps(extracted, ensure_ascii=False)}"
        )
        body = json.dumps({
            "model": model,
            "temperature": 0.0,
            "max_tokens": 220,
            "chat_template_kwargs": {"enable_thinking": False},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }).encode("utf-8")
        try:
            req = urllib.request.Request(
                f"{base_url}/chat/completions",
                data=body,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                raw = json.loads(resp.read().decode("utf-8"))
            content = str(raw["choices"][0]["message"].get("content") or "").strip()
            if content.startswith("```"):
                content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.IGNORECASE).strip()
            parsed = json.loads(content)
            cleaned_note = str(parsed.get("cleaned_note") or "").strip()
            english_copy = str(parsed.get("english_copy") or "").strip()

            ok_local, err_local = validate_no_new_facts(cleaned_note, deid, extracted)
            ok_en, err_en = validate_no_new_facts(english_copy, deid, extracted)
            if ok_local and ok_en:
                return {
                    "deidentified_transcript": deid,
                    "cleaned_note": cleaned_note,
                    "english_copy": english_copy,
                    "extracted": extracted,
                    "llm_used": True,
                    "rejected_reason": None,
                    "confirmed_required": True,
                }
            return {
                "deidentified_transcript": deid,
                "cleaned_note": deid,
                "english_copy": det_en,
                "extracted": extracted,
                "llm_used": False,
                "rejected_reason": err_local or err_en,
                "confirmed_required": True,
            }
        except Exception as exc:
            return {
                "deidentified_transcript": deid,
                "cleaned_note": deid,
                "english_copy": det_en,
                "extracted": extracted,
                "llm_used": False,
                "rejected_reason": f"llm_error:{type(exc).__name__}",
                "confirmed_required": True,
            }

    return {
        "deidentified_transcript": deid,
        "cleaned_note": det_local,
        "english_copy": det_en,
        "extracted": extracted,
        "llm_used": False,
        "rejected_reason": None,
        "confirmed_required": True,
    }


def verify_stt_auth(authorization: Optional[str]) -> bool:
    """Require Bearer token for /stt/transcribe. Uses STT_API_TOKEN when set, else requires non-empty Bearer token."""
    if not authorization or not authorization.lower().startswith("bearer "):
        return False
    token = authorization[7:].strip()
    if not token:
        return False
    expected = os.getenv("STT_API_TOKEN", "").strip()
    if expected:
        return token == expected
    # Require a minimally well-formed token when STT_API_TOKEN isn't pinned (e.g. backend JWT)
    return len(token) >= 16


def transcribe_audio_bytes(
    data: bytes,
    filename: str = "audio.webm",
    content_type: str = "audio/webm",
    language: Optional[str] = None,
    provider: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Pluggable server STT transcription:
      - whisper_local: faster-whisper (small/medium, languages mr/hi/en)
      - openai_compatible: POST multipart to STT_API_URL with STT_API_KEY
    """
    mode = (provider or os.getenv("STT_PROVIDER", "whisper_local")).strip().lower()
    lang_hint = (language or "").strip().lower()[:2] or None
    if lang_hint and lang_hint not in ("mr", "hi", "en"):
        lang_hint = None

    if mode == "openai_compatible":
        endpoint = os.getenv("STT_API_URL", "").strip()
        api_key = os.getenv("STT_API_KEY", "").strip()
        model = os.getenv("STT_MODEL", "whisper-1").strip()
        if not endpoint:
            raise RuntimeError("STT_API_URL is not configured for openai_compatible STT mode.")
        boundary = "----SickleSathiSttBoundary"
        parts = [
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\n{model}\r\n".encode("utf-8"),
        ]
        if lang_hint:
            parts.append(
                f"--{boundary}\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\n{lang_hint}\r\n".encode("utf-8")
            )
        parts.append(
            (
                f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
                f"Content-Type: {content_type}\r\n\r\n"
            ).encode("utf-8")
            + data
            + f"\r\n--{boundary}--\r\n".encode("utf-8")
        )
        headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        req = urllib.request.Request(endpoint, data=b"".join(parts), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        return {
            "transcript": str(payload.get("text") or "").strip(),
            "language": str(payload.get("language") or lang_hint or "unknown"),
            "confidence": None,
            "provider": "openai_compatible",
        }

    # whisper_local via faster-whisper
    try:
        from faster_whisper import WhisperModel  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "faster-whisper is not installed in this Python runtime. Install `faster-whisper` or configure STT_PROVIDER=openai_compatible."
        ) from exc

    model_size = os.getenv("WHISPER_MODEL_SIZE", "small").strip()
    if model_size not in ("small", "medium", "base", "tiny"):
        model_size = "small"
    suffix = Path(filename).suffix or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(data)
        tmp_path = tmp.name
    try:
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments, info = model.transcribe(tmp_path, language=lang_hint, beam_size=3)
        text = " ".join(seg.text.strip() for seg in segments if seg.text).strip()
        prob = getattr(info, "language_probability", None)
        return {
            "transcript": text,
            "language": getattr(info, "language", None) or lang_hint or "unknown",
            "confidence": round(float(prob), 4) if prob is not None else None,
            "provider": f"whisper_local:{model_size}",
        }
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass
