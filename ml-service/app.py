import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, ConfigDict, Field

from rag.engine import answer_agent_question, explain_deidentified
from voice_service import (
    MAX_STT_BYTES,
    MAX_STT_SECONDS,
    normalize_voice_note,
    transcribe_audio_bytes,
    verify_stt_auth,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("sicklesathi-ml")

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = Path(os.getenv("MODELS_DIR", str(BASE_DIR / "models")))
MODEL_PATH = MODELS_DIR / "model.joblib"
FEATURES_PATH = MODELS_DIR / "feature_columns.json"

DISCLAIMER = (
    "Experimental model trained on synthetic data. Not clinically validated. "
    "Does not affect the risk level or red flags."
)

state: Dict[str, Any] = {
    "model": None,
    "feature_meta": None,
    "startup_message": "Model not initialized yet",
    "transformed_feature_names": [],
}


def load_artifacts() -> None:
    if not MODEL_PATH.exists() or not FEATURES_PATH.exists():
        missing = []
        if not MODEL_PATH.exists():
            missing.append(str(MODEL_PATH))
        if not FEATURES_PATH.exists():
            missing.append(str(FEATURES_PATH))
        msg = (
            f"ML model files missing: {', '.join(missing)}. "
            "Service started in degraded mode (GET /health works; POST /predict returns 503). "
            "Copy model.joblib and feature_columns.json into ml-service/models/ or run train.py."
        )
        logger.warning(msg)
        state["model"] = None
        state["feature_meta"] = None
        state["startup_message"] = msg
        return

    try:
        meta = json.loads(FEATURES_PATH.read_text(encoding="utf-8"))
        model = joblib.load(MODEL_PATH)
        state["model"] = model
        state["feature_meta"] = meta
        state["transformed_feature_names"] = _build_transformed_feature_names(model, meta)
        state["startup_message"] = (
            f"Loaded model {meta.get('model_version', 'unknown')} "
            f"with {len(meta.get('feature_columns', []))} input features."
        )
        logger.info(state["startup_message"])
    except Exception as exc:
        msg = f"Failed to load ML artifacts from {MODELS_DIR}: {exc}"
        logger.error(msg)
        state["model"] = None
        state["feature_meta"] = None
        state["startup_message"] = msg


def _build_transformed_feature_names(model: Any, meta: Dict[str, Any]) -> List[str]:
    names: List[str] = list(meta.get("numeric_features", []))
    try:
        pre = model.named_steps.get("preprocessor")
        if pre is not None and "cat" in pre.named_transformers_:
            enc = pre.named_transformers_["cat"].named_steps.get("encoder")
            cat_cols = meta.get("categorical_features", [])
            if enc is not None and hasattr(enc, "categories_"):
                for col, cats in zip(cat_cols, enc.categories_):
                    for c in cats:
                        names.append(f"{col}_{c}")
    except Exception:
        pass
    return names


def _apply_step_numpy(step: Any, X: np.ndarray) -> np.ndarray:
    """Applies fitted sklearn imputer/scaler steps purely in NumPy (avoids pandas import)."""
    if hasattr(step, "statistics_"):
        out = X.copy().astype(float)
        stats = np.asarray(step.statistics_, dtype=float)
        mask = np.isnan(out)
        if mask.any():
            out[mask] = np.take(stats, np.where(mask)[1])
        return out
    if hasattr(step, "mean_") and hasattr(step, "scale_"):
        mean = np.asarray(step.mean_, dtype=float)
        scale = np.asarray(step.scale_, dtype=float)
        safe_scale = np.where(scale == 0.0, 1.0, scale)
        return (X.astype(float) - mean) / safe_scale
    return X


def _predict_without_pandas(model: Any, meta: Dict[str, Any], row: Dict[str, Any]) -> Tuple[float, np.ndarray]:
    """
    Runs the fitted sklearn Pipeline (ColumnTransformer + Classifier) using pure NumPy arrays
    so inference works identically even on environments where pandas C DLLs are unavailable.
    """
    num_cols: List[str] = meta.get("numeric_features", [])
    cat_cols: List[str] = meta.get("categorical_features", [])

    num_vec = np.array([[float(row[c]) if row.get(c) is not None else np.nan for c in num_cols]], dtype=float)
    cat_vec = np.array([[str(row[c]) if row.get(c) is not None else "" for c in cat_cols]], dtype=object)

    if hasattr(model, "named_steps") and "preprocessor" in model.named_steps and "classifier" in model.named_steps:
        pre = model.named_steps["preprocessor"]
        clf = model.named_steps["classifier"]
        num_pipe = pre.named_transformers_["num"]
        X_num = num_vec
        if hasattr(num_pipe, "steps"):
            for _, step in num_pipe.steps:
                X_num = _apply_step_numpy(step, X_num)
        else:
            X_num = _apply_step_numpy(num_pipe, X_num)

        if cat_cols and "cat" in pre.named_transformers_:
            cat_pipe = pre.named_transformers_["cat"]
            enc = cat_pipe.named_steps.get("encoder") if hasattr(cat_pipe, "named_steps") else cat_pipe
            if enc is not None and hasattr(enc, "categories_"):
                parts = []
                for col_idx, cats in enumerate(enc.categories_):
                    val = str(cat_vec[0, col_idx])
                    onehot = np.array([[1.0 if str(c) == val else 0.0 for c in cats]], dtype=float)
                    parts.append(onehot)
                X_cat = np.hstack(parts) if parts else np.zeros((1, 0), dtype=float)
            else:
                X_cat = cat_pipe.transform(cat_vec)
                if hasattr(X_cat, "toarray"):
                    X_cat = X_cat.toarray()
            X_proc = np.hstack([X_num, X_cat])
        else:
            X_proc = X_num
        probs = clf.predict_proba(X_proc)[0]
        return float(probs[1]), X_proc[0]

    # Fallback for non-ColumnTransformer estimators expecting flat numeric vector
    cols = meta.get("feature_columns", [])
    flat = np.array([[float(row.get(c, 0.0)) for c in cols]], dtype=float)
    probs = model.predict_proba(flat)[0]
    return float(probs[1]), flat[0]


def _map_input_to_model_row(payload: Dict[str, Any], meta: Dict[str, Any]) -> Tuple[Dict[str, Any], str, List[str]]:
    """
    Accepts either:
      1) Raw 19 model feature columns (from sicklesathi_synthetic_20000_with_symptoms.csv), OR
      2) The 13 ASHA portal domain features (mapping equivalents & imputing uncollected defaults).
    """
    num_cols: List[str] = meta.get("numeric_features", [])
    medians: Dict[str, float] = meta.get("numeric_medians", {})
    alias_map: Dict[str, str] = meta.get("genotype_alias_map", {
        "SS": "HbSS", "SC": "HbSC", "Sbeta0": "HbS_beta_thal",
        "HbSS": "HbSS", "HbSC": "HbSC", "HbS_beta_thal": "HbS_beta_thal",
    })

    has_raw_model_fields = sum(1 for k in ("temperature_c", "humidity", "spo2", "body_temperature_c") if k in payload and payload[k] is not None) >= 2
    row: Dict[str, Any] = {}
    imputed: List[str] = []

    raw_geno = str(payload.get("genotype") or "HbSS").strip()
    mapped_geno = alias_map.get(raw_geno, raw_geno)

    if has_raw_model_fields:
        input_mode = "model_native_19_features"
        for col in num_cols:
            if col in payload and payload[col] is not None:
                row[col] = float(payload[col])
            else:
                row[col] = float(medians.get(col, 0.0))
                imputed.append(col)
        row["genotype"] = mapped_geno
        return row, input_mode, imputed

    # Map 13 ASHA portal domain features -> 19 model features
    input_mode = "asha_domain_13_features"
    fever_days = float(payload.get("fever_days") or 0)
    pain_score = float(payload.get("pain_score_0_10") or 0)
    low_fluid = int(bool(payload.get("low_fluid_intake")))
    recent_inf = int(bool(payload.get("recent_infection")))
    breathlessness = int(bool(payload.get("breathlessness")))
    pale_or_yellow = int(bool(payload.get("pale_or_yellow_eyes")))
    missed_doses = float(payload.get("missed_hu_doses_14d") or 0)
    on_hu = int(bool(payload.get("on_hydroxyurea")))
    prior_crises = float(payload.get("prior_crises_12m") or 0)
    max_temp_c = payload.get("max_temp_c")
    age = float(payload.get("age") or medians.get("age", 22.0))

    # Map adherence scale (0=poor, 1=moderate, 2=good)
    if missed_doses >= 3:
        adherence = 0.0
    elif missed_doses >= 1:
        adherence = 1.0
    elif on_hu == 1:
        adherence = 2.0
    else:
        adherence = float(medians.get("treatment_adherence", 1.0))

    derived_map: Dict[str, Optional[float]] = {
        "age": age,
        "pain_score": pain_score,
        "previous_crises_12m": prior_crises,
        "fever_reported": 1.0 if fever_days >= 1 else 0.0,
        "infection_symptoms": 1.0 if recent_inf else 0.0,
        "hydration_status": 1.0 if low_fluid else 0.0,
        "body_temperature_c": float(max_temp_c) if max_temp_c is not None else float(medians.get("body_temperature_c", 36.9)),
        "spo2": 90.5 if breathlessness else float(medians.get("spo2", 94.4)),
        "fatigue_level": 2.0 if pale_or_yellow else (1.0 if pain_score >= 4 else 0.0),
        "treatment_adherence": adherence,
    }

    for col in num_cols:
        if col in payload and payload[col] is not None:
            row[col] = float(payload[col])
        elif col in derived_map and derived_map[col] is not None:
            row[col] = float(derived_map[col])
        else:
            row[col] = float(medians.get(col, 0.0))
            imputed.append(col)

    row["genotype"] = mapped_geno
    return row, input_mode, imputed


def _unwrap_estimator(clf: Any) -> Any:
    """Unwrap CalibratedClassifierCV / FrozenEstimator to reach the fitted base estimator."""
    if hasattr(clf, "calibrated_classifiers_") and clf.calibrated_classifiers_:
        inner = clf.calibrated_classifiers_[0]
        if hasattr(inner, "estimator"):
            est = inner.estimator
            if hasattr(est, "estimator") and not hasattr(est, "feature_importances_") and not hasattr(est, "coef_"):
                return est.estimator
            return est
    if hasattr(clf, "estimator"):
        return clf.estimator
    return clf


def _compute_shap_features(model: Any, feature_names: List[str], x_proc: np.ndarray, top_k: int = 5) -> Optional[List[Dict[str, Any]]]:
    """
    Computes REAL SHAP values using shap.TreeExplainer on the fitted tree classifier.
    Returns None cleanly if shap is not installed or incompatible (never simulates SHAP).
    """
    try:
        import shap  # type: ignore

        raw_clf = model.named_steps.get("classifier") if hasattr(model, "named_steps") else model
        clf = _unwrap_estimator(raw_clf)
        explainer = shap.TreeExplainer(clf)
        x_2d = np.asarray(x_proc, dtype=float).reshape(1, -1)
        vals = explainer.shap_values(x_2d)

        # Handle sklearn binary classification shapes across shap versions
        if isinstance(vals, list) and len(vals) >= 2:
            sv = np.asarray(vals[1][0], dtype=float)
        else:
            arr = np.asarray(vals, dtype=float)
            if arr.ndim == 3 and arr.shape[-1] >= 2:
                sv = arr[0, :, 1]
            elif arr.ndim == 2:
                sv = arr[0]
            else:
                return None

        names = feature_names if len(feature_names) == len(sv) else [f"feature_{i}" for i in range(len(sv))]
        pairs = []
        for name, s in zip(names, sv):
            sf = float(s)
            direction = "increases_risk" if sf > 0.005 else ("decreases_risk" if sf < -0.005 else "neutral")
            pairs.append((name, abs(sf), round(sf, 4), direction))
        pairs.sort(key=lambda item: item[1], reverse=True)
        return [
            {"feature": name, "importance": round(mag, 4), "shapValue": signed, "direction": direction}
            for name, mag, signed, direction in pairs[:top_k]
        ]
    except Exception as exc:
        logger.debug("SHAP TreeExplainer unavailable (falling back to global importance): %s", exc)
        return None


def _top_features(model: Any, feature_names: List[str], x_proc: np.ndarray, top_k: int = 5) -> Tuple[List[Dict[str, Any]], str, str]:
    shap_feats = _compute_shap_features(model, feature_names, x_proc, top_k=top_k)
    if shap_feats is not None:
        return (
            shap_feats,
            "shap_tree_explainer",
            "Top factors computed via real SHAP TreeExplainer on the synthetic model.",
        )

    raw_clf = model.named_steps.get("classifier") if hasattr(model, "named_steps") else model
    clf = _unwrap_estimator(raw_clf)
    importances = None
    if hasattr(clf, "feature_importances_"):
        importances = np.asarray(clf.feature_importances_, dtype=float)
    elif hasattr(clf, "coef_"):
        importances = np.abs(np.asarray(clf.coef_[0], dtype=float))

    if importances is None or len(importances) == 0:
        return [], "unavailable", "Feature importance unavailable."

    if len(feature_names) != len(importances):
        feature_names = [f"feature_{i}" for i in range(len(importances))]

    pairs = []
    for name, imp, val in zip(feature_names, importances, x_proc[: len(importances)]):
        direction = "elevated" if float(val) > 0.25 else ("lower" if float(val) < -0.25 else "baseline")
        pairs.append((name, float(imp), direction))

    pairs.sort(key=lambda item: item[1], reverse=True)
    return (
        [
            {"feature": name, "importance": round(imp, 4), "direction": direction}
            for name, imp, direction in pairs[:top_k]
        ],
        "global_feature_importance_fallback",
        "SHAP unavailable in this runtime; showing clearly labeled global model feature importances (not per-patient SHAP).",
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_artifacts()
    yield


app = FastAPI(
    title="SickleSathi ML Second-Opinion Service",
    description="Experimental synthetic-data risk prediction service. Never overrides rule-based risk levels or red flags.",
    version="1.0.0",
    lifespan=lifespan,
)


class PredictRequest(BaseModel):
    model_config = ConfigDict(extra="allow")

    # ASHA domain 13 fields
    age: Optional[float] = Field(default=None, ge=0, le=120)
    genotype: Optional[str] = "SS"
    on_hydroxyurea: Optional[int] = 0
    prior_crises_12m: Optional[int] = Field(default=0, ge=0)
    fever_days: Optional[int] = Field(default=0, ge=0)
    pain_score_0_10: Optional[float] = Field(default=0, ge=0, le=10)
    low_fluid_intake: Optional[int] = 0
    recent_infection: Optional[int] = 0
    breathlessness: Optional[int] = 0
    pale_or_yellow_eyes: Optional[int] = 0
    missed_hu_doses_14d: Optional[int] = Field(default=0, ge=0)
    days_since_last_visit: Optional[int] = Field(default=0, ge=0)
    max_temp_c: Optional[float] = None


@app.get("/health")
def health() -> Dict[str, Any]:
    meta = state.get("feature_meta") or {}
    loaded = state.get("model") is not None
    return {
        "status": "UP" if loaded else "DEGRADED_MODEL_MISSING",
        "modelLoaded": loaded,
        "modelVersion": meta.get("model_version"),
        "featureColumnsCount": len(meta.get("feature_columns", [])),
        "message": state.get("startup_message"),
        "disclaimer": DISCLAIMER,
    }


@app.post("/predict")
def predict(req: PredictRequest) -> Dict[str, Any]:
    model = state.get("model")
    meta = state.get("feature_meta")
    if model is None or meta is None:
        raise HTTPException(
            status_code=503,
            detail=state.get("startup_message", "Model artifacts not loaded"),
        )

    payload = req.model_dump()
    row, input_mode, imputed = _map_input_to_model_row(payload, meta)
    prob, x_proc = _predict_without_pandas(model, meta, row)
    prob = max(0.0, min(1.0, prob))

    if prob >= 0.65:
        label = "HIGH_RISK_SIGNAL"
    elif prob >= 0.35:
        label = "MODERATE_RISK_SIGNAL"
    else:
        label = "LOW_RISK_SIGNAL"

    top_feats, explanation_source, explanation_note = _top_features(
        model, state.get("transformed_feature_names", []), x_proc
    )

    return {
        "probability": round(prob, 4),
        "label": label,
        "topFeatures": top_feats,
        "explanationSource": explanation_source,
        "explanationNote": explanation_note,
        "disclaimer": DISCLAIMER,
        "inputMode": input_mode,
        "imputedDefaults": imputed,
    }


class RagExplainRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")  # drops any unexpected identifying fields defensively

    age_band: Optional[str] = "18_to_39"
    sex: Optional[str] = "unknown"
    genotype: Optional[str] = "unknown"
    is_pregnant: Optional[bool] = False
    on_hydroxyurea: Optional[bool] = False
    score: Optional[int] = 0
    level: Optional[str] = "LOW"
    red_flag_reasons: Optional[List[str]] = Field(default_factory=list)
    fired_rules: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    ml_output: Optional[Dict[str, Any]] = None
    weather_flags: Optional[Dict[str, Any]] = None
    ruleEngine: Optional[Dict[str, Any]] = None
    mlSecondOpinion: Optional[Dict[str, Any]] = None
    weatherContext: Optional[Dict[str, Any]] = None
    patientContext: Optional[Dict[str, Any]] = None
    trigger_facts: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    lang: Optional[str] = None
    language: Optional[str] = "en"


@app.post("/rag/explain")
def rag_explain(req: RagExplainRequest) -> Dict[str, Any]:
    return explain_deidentified(req.model_dump())


class AgentAskRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    question: str = Field(..., min_length=1, max_length=1000)
    language: Optional[str] = "en"
    patient_context: Optional[Dict[str, Any]] = Field(default_factory=dict)


@app.post("/agent/ask")
def agent_ask(req: AgentAskRequest) -> Dict[str, Any]:
    return answer_agent_question(req.model_dump())


class VoiceNormalizeRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    transcript: str = Field(..., min_length=1, max_length=4000)
    language: Optional[str] = "en"
    patient_name_tokens: Optional[List[str]] = Field(default_factory=list)


@app.post("/voice/normalize")
def voice_normalize(req: VoiceNormalizeRequest) -> Dict[str, Any]:
    return normalize_voice_note(req.transcript, req.language or "en", req.patient_name_tokens or [])


@app.post("/stt/transcribe")
async def stt_transcribe(
    file: UploadFile = File(...),
    language: Optional[str] = Form(None),
    duration_seconds: Optional[float] = Form(None),
    provider: Optional[str] = Form(None),
    authorization: Optional[str] = Header(None),
) -> Dict[str, Any]:
    if not verify_stt_auth(authorization):
        raise HTTPException(status_code=401, detail="Authentication required for /stt/transcribe.")
    if duration_seconds is not None and duration_seconds > MAX_STT_SECONDS:
        raise HTTPException(status_code=400, detail=f"Audio exceeds maximum duration of {int(MAX_STT_SECONDS)} seconds.")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio upload.")
    if len(data) > MAX_STT_BYTES:
        raise HTTPException(status_code=413, detail="Audio exceeds maximum upload size of 5 MB.")
    try:
        return transcribe_audio_bytes(
            data=data,
            filename=file.filename or "audio.webm",
            content_type=file.content_type or "audio/webm",
            language=language,
            provider=provider,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"STT transcription failed: {exc}")
