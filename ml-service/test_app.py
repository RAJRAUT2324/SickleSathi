from pathlib import Path
from app import PredictRequest, health, load_artifacts, predict, state


def test_health_and_predict_asha_domain_features():
    load_artifacts()
    h = health()
    assert h["modelLoaded"] is True
    assert h["featureColumnsCount"] == 19

    req = PredictRequest(
        age=14,
        genotype="SS",
        on_hydroxyurea=1,
        prior_crises_12m=3,
        fever_days=1,
        pain_score_0_10=7,
        low_fluid_intake=1,
        recent_infection=1,
        breathlessness=0,
        pale_or_yellow_eyes=1,
        missed_hu_doses_14d=2,
        days_since_last_visit=45,
        max_temp_c=38.6,
    )
    body = predict(req)
    assert 0.0 <= body["probability"] <= 1.0
    assert body["label"] in {"LOW_RISK_SIGNAL", "MODERATE_RISK_SIGNAL", "HIGH_RISK_SIGNAL"}
    assert len(body["topFeatures"]) > 0
    assert body["inputMode"] == "asha_domain_13_features"
    assert "not clinically validated" in body["disclaimer"].lower()


def test_predict_model_native_19_features():
    load_artifacts()
    req = PredictRequest(
        age=27,
        genotype="HbS_beta_thal",
        temperature_c=34.2,
        humidity=75.1,
        rainfall_mm=0.0,
        aqi=99.0,
        pm25=41.7,
        weather_change=0,
        hydration_status=0,
        pain_score=7,
        fatigue_level=2,
        body_temperature_c=38.4,
        spo2=91.9,
        physical_activity=0,
        fever_reported=1,
        infection_symptoms=1,
        previous_crises_12m=6,
        previous_hospitalizations=3,
        treatment_adherence=1,
    )
    body = predict(req)
    assert body["inputMode"] == "model_native_19_features"
    assert body["imputedDefaults"] == []
    assert 0.0 <= body["probability"] <= 1.0


def test_missing_model_degrades_gracefully(monkeypatch):
    import app as ml_app

    monkeypatch.setattr(ml_app, "MODEL_PATH", Path("nonexistent_model.joblib"))
    load_artifacts()
    h = health()
    assert h["modelLoaded"] is False
    assert h["status"] == "DEGRADED_MODEL_MISSING"
    assert "missing" in h["message"].lower()


def test_rag_explain_grounded_and_word_limit():
    from app import RagExplainRequest, rag_explain

    req = RagExplainRequest(
        age_band="under_2",
        sex="M",
        genotype="SS",
        is_pregnant=False,
        on_hydroxyurea=False,
        score=0,
        level="RED_FLAG",
        red_flag_reasons=["Any fever or infection", "Severe illness in a child under 2 years"],
        fired_rules=[],
        ml_output={"probability": 0.82, "label": "HIGH_RISK_SIGNAL"},
        language="en",
    )
    res = rag_explain(req)
    assert res["headline"]
    assert res["combined_reasoning"]
    assert res["ml_status_pill"] in {"ML live", "ML cached", "ML offline - using rule + cached context"}
    assert res["why_it_matters"]
    assert res["grounded"] is True
    assert 1 <= len(res["citations"]) <= 3
    for c in res["citations"]:
        assert c["chunkId"].startswith("chk_")
        assert c["page"] >= 1
        assert len(c["excerpt"].split()) <= 25


def test_rag_explain_multilingual_fallback():
    from app import RagExplainRequest, rag_explain

    for lang in ("mr", "hi", "en"):
        req = RagExplainRequest(
            age_band="18_to_39",
            sex="F",
            genotype="SS",
            score=5,
            level="MODERATE",
            fired_rules=[{"rule_id": "missed_doses_ge_2", "label": "Two or more missed doses", "points": 2, "detail": "2 missed"}],
            language=lang,
        )
        res = rag_explain(req)
        assert res["language"] == lang
        assert res["headline"]
        assert len(res["plain_steps"]) >= 1


def test_agent_ask_deidentified_and_disclaimer():
    from app import AgentAskRequest, agent_ask

    req = AgentAskRequest(
        question="What warning signs should I watch for in this fever case?",
        language="en",
        patient_context={
            "name": "SHOULD_BE_STRIPPED",
            "abhaId": "91-9999-9999-9999",
            "age_band": "under_2",
            "sex": "M",
            "genotype": "SS",
            "risk_level": "RED_FLAG",
            "red_flag_reasons": ["Any fever or infection"],
            "open_tasks": ["Overdue follow-up visit"],
        },
    )
    res = agent_ask(req)
    assert res["answer"]
    assert "SHOULD_BE_STRIPPED" not in res["answer"]
    assert "91-9999-9999-9999" not in res["answer"]
    assert "not a diagnosis" in res["disclaimer"].lower()
    for c in res["citations"]:
        assert len(c["excerpt"].split()) <= 25


def test_predict_labels_shap_or_honest_fallback():
    load_artifacts()
    req = PredictRequest(age=20, genotype="SS", pain_score_0_10=6, fever_days=0)
    body = predict(req)
    assert body["explanationSource"] in {"shap_tree_explainer", "global_feature_importance_fallback"}
    assert body["explanationNote"]
    if body["explanationSource"] == "global_feature_importance_fallback":
        assert "not per-patient shap" in body["explanationNote"].lower()


def test_agent_citation_validation_and_dedupe():
    from rag.engine import validate_and_dedupe_citations

    valid_map = {
        "chk_001": {"chunkId": "chk_001", "source": "NHLBI SCD 2014", "page": 12, "text": "one two three " * 12},
        "chk_002": {"chunkId": "chk_002", "source": "NHLBI SCD 2014", "page": 15, "text": "short excerpt"},
    }
    res = validate_and_dedupe_citations(
        [
            {"chunkId": "chk_001"},
            {"chunkId": "chk_001"},
            {"chunkId": "chk_FAKE_999"},
            {"chunkId": "chk_002"},
        ],
        valid_map,
    )
    ids = [c["chunkId"] for c in res]
    assert ids == ["chk_001", "chk_002"]
    assert all(len(c["excerpt"].split()) <= 25 for c in res)


def test_agent_no_guideline_proof_found_fallback(monkeypatch):
    from app import AgentAskRequest, agent_ask
    import rag.engine as engine

    monkeypatch.setattr(engine, "_retrieve_for_query", lambda *args, **kwargs: [])
    monkeypatch.setenv("LLM_API_KEY", "")
    res = agent_ask(AgentAskRequest(question="Unrelated astronomy question?", language="en", patient_context={"risk_level": "LOW"}))
    assert res["citations"] == []
    assert res["no_guideline_match"] is True
    assert "no guideline proof found" in res["answer"].lower()
    assert "what to do:" in res["answer"].lower()


def test_voice_deidentify_and_fact_validation():
    from voice_service import deidentify_text, extract_scd_facts, normalize_voice_note, validate_no_new_facts

    raw = "Kavita Meshram phone 9876543210 id 12345678 has fever for 2 days and pain"
    deid = deidentify_text(raw, ["Kavita", "Meshram"])
    assert "kavita" not in deid.lower()
    assert "meshram" not in deid.lower()
    assert "9876543210" not in deid
    assert "12345678" not in deid
    assert "[NAME]" in deid and "[PHONE]" in deid and "[ID]" in deid

    extracted = extract_scd_facts(raw)
    assert "fever" in extracted["symptoms"]
    assert "pain" in extracted["symptoms"]
    assert extracted["feverDays"] == 2

    ok, err = validate_no_new_facts("Fever for 2 days and pain reported.", deid, extracted)
    assert ok is True and err is None

    bad_num, err_num = validate_no_new_facts("Fever for 5 days and pain.", deid, extracted)
    assert bad_num is False and err_num and "unexpected" in err_num

    bad_sign, err_sign = validate_no_new_facts("Fever for 2 days with breathlessness.", deid, extracted)
    assert bad_sign is False and err_sign and "unexpected_signs" in err_sign

    norm = normalize_voice_note(raw, "en", ["Kavita", "Meshram"])
    assert norm["confirmed_required"] is True
    assert "kavita" not in norm["deidentified_transcript"].lower()


def test_stt_transcribe_auth_and_limits():
    import asyncio
    import io
    import pytest
    from fastapi import HTTPException, UploadFile
    from app import stt_transcribe

    def make_upload(content: bytes):
        return UploadFile(filename="a.webm", file=io.BytesIO(content))

    with pytest.raises(HTTPException) as exc_no_auth:
        asyncio.run(stt_transcribe(file=make_upload(b"abc"), language="mr", duration_seconds=5.0, provider=None, authorization=None))
    assert exc_no_auth.value.status_code == 401

    auth = "Bearer valid_test_token_123456"
    with pytest.raises(HTTPException) as exc_long:
        asyncio.run(stt_transcribe(file=make_upload(b"abc"), language="mr", duration_seconds=61.0, provider=None, authorization=auth))
    assert exc_long.value.status_code == 400

    with pytest.raises(HTTPException) as exc_big:
        asyncio.run(stt_transcribe(file=make_upload(b"x" * (5 * 1024 * 1024 + 10)), language="mr", duration_seconds=10.0, provider=None, authorization=auth))
    assert exc_big.value.status_code == 413


def test_rag_explain_uses_patient_trigger_facts_and_ml_agreement():
    from app import RagExplainRequest, rag_explain

    red_req = RagExplainRequest(
        age_band="under_2",
        sex="M",
        genotype="SS",
        level="RED_FLAG",
        red_flag_reasons=["Any fever or infection"],
        trigger_facts=[{"type": "fever", "feverDays": 2, "date": "28 Dec"}],
        language="en",
    )
    red_res = rag_explain(red_req)
    assert "2 day" in red_res["why_it_matters"].lower()
    assert "28 dec" in red_res["why_it_matters"].lower()
    assert "under 2 years" in red_res["why_it_matters"].lower()
    assert 1 <= len(red_res["citations"]) <= 3

    mod_req = RagExplainRequest(
        age_band="18_to_39",
        sex="F",
        genotype="SS",
        score=5,
        level="MODERATE",
        fired_rules=[{"rule_id": "pain_moderate", "label": "Pain score 4 to 6", "points": 2, "detail": "Pain 5/10"}],
        ml_output={"probability": 0.72, "label": "HIGH_RISK_SIGNAL"},
        language="en",
    )
    mod_res = rag_explain(mod_req)
    assert "disagrees" in mod_res["why_it_matters"].lower()
    assert "rule level is always final" in mod_res["why_it_matters"].lower()

