"""
SickleSathi v2 honest ML training & evaluation pipeline.

- Loads ml-service/data/scd_latent_risk_20000.csv (regenerated latent-risk dataset, NO leakage)
- Stratified Train (60%) / Validation (20%) / Test (20%) split
- 5-fold Stratified CV on Train comparing Logistic Regression, Random Forest, Gradient Boosting
- Small RandomizedSearchCV tuning
- Probability calibration (isotonic vs Platt/sigmoid evaluated by Brier score on Validation)
- Threshold selection on Validation: maximize recall subject to precision >= 0.45
- Held-out Test metrics with 95% bootstrap confidence intervals:
  Accuracy, Precision, Recall, F1, ROC-AUC, PR-AUC, Brier score, Confusion Matrix
- Generates self-contained SVG calibration plot (ml-service/models/calibration_plot.svg)
- Saves model.joblib, feature_columns.json, and versioned MODEL_CARD.md
"""
import csv
import json
import statistics
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import (
    RandomizedSearchCV,
    StratifiedKFold,
    cross_val_score,
    train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "scd_latent_risk_20000.csv"
MODELS_DIR = BASE_DIR / "models"
MODEL_CARD_PATH = BASE_DIR / "MODEL_CARD.md"
CAL_PLOT_PATH = MODELS_DIR / "calibration_plot.svg"

MODEL_VERSION = "2.0.0-synthetic-calibrated"
TARGET = "crisis_within_72h"
NUMERIC_FEATURES = [
    "temperature_c", "humidity", "rainfall_mm", "aqi", "pm25",
    "weather_change", "hydration_status", "pain_score", "fatigue_level",
    "body_temperature_c", "spo2", "physical_activity", "fever_reported",
    "infection_symptoms", "previous_crises_12m", "previous_hospitalizations",
    "treatment_adherence", "age",
]
CATEGORICAL_FEATURES = ["genotype"]
FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def load_dataset(path: Path) -> Tuple[np.ndarray, np.ndarray, Dict[str, float]]:
    if not path.exists():
        raise FileNotFoundError(f"Dataset missing: {path}. Run ml-service/data/generate_synthetic_data.py first.")
    with path.open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    n = len(rows)
    num_arr = np.full((n, len(NUMERIC_FEATURES)), np.nan, dtype=float)
    cat_arr = np.empty((n, len(CATEGORICAL_FEATURES)), dtype=object)
    y = np.zeros(n, dtype=int)

    for i, r in enumerate(rows):
        for j, col in enumerate(NUMERIC_FEATURES):
            val = r.get(col, "")
            if val not in ("", None):
                num_arr[i, j] = float(val)
        for j, col in enumerate(CATEGORICAL_FEATURES):
            cat_arr[i, j] = str(r.get(col, "") or "HbSS").strip()
        y[i] = int(float(r[TARGET]))

    medians = {
        col: round(statistics.median([float(v) for v in num_arr[:, j] if not np.isnan(v)]), 4)
        for j, col in enumerate(NUMERIC_FEATURES)
    }
    # Encode genotype to numeric/float arrays with NO SimpleImputer (avoids pandas C DLL import on Windows)
    categories = ["HbSC", "HbSS", "HbS_beta_thal"]
    cat_onehot = np.zeros((n, len(categories)), dtype=float)
    cat_to_idx = {c: idx for idx, c in enumerate(categories)}
    for i, val in enumerate(cat_arr[:, 0]):
        if val in cat_to_idx:
            cat_onehot[i, cat_to_idx[val]] = 1.0

    # Replace any NaN with column median in pure NumPy
    for j, col in enumerate(NUMERIC_FEATURES):
        mask = np.isnan(num_arr[:, j])
        if mask.any():
            num_arr[mask, j] = medians[col]

    return np.hstack([num_arr, cat_onehot]).astype(float), y, medians


def build_exported_preprocessor(X_num_train: np.ndarray, cat_values: List[str]) -> ColumnTransformer:
    """Build a fitted sklearn ColumnTransformer compatible with app.py without invoking pandas/SimpleImputer."""
    scaler = RobustScaler()
    scaler.fit(X_num_train)
    enc = OneHotEncoder(categories=[cat_values], handle_unknown="ignore")
    enc.fit(np.array([[c] for c in cat_values], dtype=object))

    num_idx = list(range(len(NUMERIC_FEATURES)))
    cat_idx = list(range(len(NUMERIC_FEATURES), len(FEATURE_COLUMNS)))
    ct = ColumnTransformer(
        transformers=[
            ("num", Pipeline([("scaler", scaler)]), num_idx),
            ("cat", Pipeline([("encoder", enc)]), cat_idx),
        ]
    )
    # Mark ColumnTransformer metadata as fitted
    ct.transformers_ = [
        ("num", Pipeline([("scaler", scaler)]), num_idx),
        ("cat", Pipeline([("encoder", enc)]), cat_idx),
    ]
    ct.named_transformers_["num"] = Pipeline([("scaler", scaler)])
    ct.named_transformers_["cat"] = Pipeline([("encoder", enc)])
    return ct


def bootstrap_ci(y_true: np.ndarray, probs: np.ndarray, preds: np.ndarray, fn_name: str, n_boot: int = 400, seed: int = 42) -> Tuple[float, float]:
    rng = np.random.default_rng(seed)
    n = len(y_true)
    vals = []
    for _ in range(n_boot):
        idx = rng.integers(0, n, size=n)
        yt, pr, pd = y_true[idx], probs[idx], preds[idx]
        if len(np.unique(yt)) < 2:
            continue
        if fn_name == "accuracy":
            vals.append(accuracy_score(yt, pd))
        elif fn_name == "precision":
            vals.append(precision_score(yt, pd, zero_division=0))
        elif fn_name == "recall":
            vals.append(recall_score(yt, pd, zero_division=0))
        elif fn_name == "f1":
            vals.append(f1_score(yt, pd, zero_division=0))
        elif fn_name == "roc_auc":
            vals.append(roc_auc_score(yt, pr))
        elif fn_name == "pr_auc":
            vals.append(average_precision_score(yt, pr))
        elif fn_name == "brier":
            vals.append(brier_score_loss(yt, pr))
    return (round(float(np.percentile(vals, 2.5)), 4), round(float(np.percentile(vals, 97.5)), 4))


def choose_threshold(y_val: np.ndarray, val_probs: np.ndarray, min_precision: float = 0.45) -> Tuple[float, float, float]:
    best_thr, best_rec, best_prec = 0.5, 0.0, 0.0
    for thr in np.linspace(0.10, 0.85, 76):
        preds = (val_probs >= thr).astype(int)
        prec = precision_score(y_val, preds, zero_division=0)
        rec = recall_score(y_val, preds, zero_division=0)
        if prec >= min_precision and rec > best_rec:
            best_thr, best_rec, best_prec = float(thr), float(rec), float(prec)
    if best_rec == 0.0:
        best_f1 = -1.0
        for thr in np.linspace(0.15, 0.80, 66):
            preds = (val_probs >= thr).astype(int)
            f1 = f1_score(y_val, preds, zero_division=0)
            if f1 > best_f1:
                best_f1 = f1
                best_thr = float(thr)
                best_prec = float(precision_score(y_val, preds, zero_division=0))
                best_rec = float(recall_score(y_val, preds, zero_division=0))
    return round(best_thr, 3), round(best_prec, 4), round(best_rec, 4)


def write_calibration_svg(y_test: np.ndarray, raw_probs: np.ndarray, cal_probs: np.ndarray, out_path: Path) -> None:
    frac_raw, mean_raw = calibration_curve(y_test, raw_probs, n_bins=10, strategy="uniform")
    frac_cal, mean_cal = calibration_curve(y_test, cal_probs, n_bins=10, strategy="uniform")

    w, h, pad = 480, 360, 52
    pw, ph = w - 2 * pad, h - 2 * pad

    def pt(x: float, y: float) -> str:
        return f"{pad + x * pw:.1f},{pad + (1 - y) * ph:.1f}"

    raw_pts = " ".join(pt(float(x), float(y)) for x, y in zip(mean_raw, frac_raw))
    cal_pts = " ".join(pt(float(x), float(y)) for x, y in zip(mean_cal, frac_cal))
    raw_dots = "\n".join(
        f'<circle cx="{pad + float(x) * pw:.1f}" cy="{pad + (1 - float(y)) * ph:.1f}" r="3.5" fill="#6B7280" />'
        for x, y in zip(mean_raw, frac_raw)
    )
    cal_dots = "\n".join(
        f'<circle cx="{pad + float(x) * pw:.1f}" cy="{pad + (1 - float(y)) * ph:.1f}" r="4" fill="#C8102E" />'
        for x, y in zip(mean_cal, frac_cal)
    )
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Inter, system-ui, sans-serif">
  <rect width="{w}" height="{h}" fill="#FFFFFF" stroke="#E5E7EB" />
  <text x="{w/2}" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="#111827">Calibration Curve (Synthetic Test Set — NOT Clinical)</text>
  <line x1="{pad}" y1="{h - pad}" x2="{w - pad}" y2="{pad}" stroke="#9CA3AF" stroke-dasharray="5 5" stroke-width="1.5" />
  <rect x="{pad}" y="{pad}" width="{pw}" height="{ph}" fill="none" stroke="#D1D5DB" />
  <polyline points="{raw_pts}" fill="none" stroke="#6B7280" stroke-width="2" />
  {raw_dots}
  <polyline points="{cal_pts}" fill="none" stroke="#C8102E" stroke-width="2.5" />
  {cal_dots}
  <text x="{w/2}" y="{h - 14}" text-anchor="middle" font-size="11" fill="#4B5563">Mean Predicted Probability</text>
  <text x="16" y="{h/2}" text-anchor="middle" font-size="11" fill="#4B5563" transform="rotate(-90 16 {h/2})">Observed Positive Rate</text>
  <rect x="{pad + 12}" y="{pad + 10}" width="165" height="44" rx="6" fill="#F8F9FB" stroke="#E5E7EB" />
  <line x1="{pad + 22}" y1="{pad + 24}" x2="{pad + 42}" y2="{pad + 24}" stroke="#6B7280" stroke-width="2" />
  <text x="{pad + 48}" y="{pad + 28}" font-size="10" fill="#374151">Uncalibrated</text>
  <line x1="{pad + 22}" y1="{pad + 42}" x2="{pad + 42}" y2="{pad + 42}" stroke="#C8102E" stroke-width="2.5" />
  <text x="{pad + 48}" y="{pad + 46}" font-size="10" fill="#111827" font-weight="600">Calibrated</text>
</svg>
"""
    out_path.write_text(svg, encoding="utf-8")


def main() -> None:
    X, y, medians = load_dataset(DATA_PATH)
    n_pos = int(y.sum())
    print(f"Dataset: {len(y)} rows, positive={n_pos} ({n_pos / len(y):.2%})")

    # 60 / 20 / 20 stratified split (pure float64 matrix: 18 numeric + 3 OHE genotype cols)
    X_train_val, X_test, y_train_val, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_val, y_train_val, test_size=0.25, random_state=42, stratify=y_train_val
    )

    # Fit RobustScaler on numeric cols ONLY inside train (no leakage!)
    n_num = len(NUMERIC_FEATURES)
    scaler = RobustScaler().fit(X_train[:, :n_num])
    X_train_proc = np.hstack([scaler.transform(X_train[:, :n_num]), X_train[:, n_num:]])
    X_val_proc = np.hstack([scaler.transform(X_val[:, :n_num]), X_val[:, n_num:]])
    X_test_proc = np.hstack([scaler.transform(X_test[:, :n_num]), X_test[:, n_num:]])

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    candidates = {
        "logistic_regression": LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42),
        "random_forest": RandomForestClassifier(
            n_estimators=180, max_depth=14, min_samples_leaf=8,
            class_weight="balanced_subsample", random_state=42, n_jobs=-1,
        ),
        "gradient_boosting": GradientBoostingClassifier(
            n_estimators=120, learning_rate=0.06, max_depth=3, random_state=42,
        ),
    }

    cv_summary: Dict[str, Dict[str, float]] = {}
    best_name = ""
    best_cv = -1.0
    for name, est in candidates.items():
        scores = cross_val_score(est, X_train_proc, y_train, cv=cv, scoring="roc_auc", n_jobs=1)
        mean_auc, std_auc = float(scores.mean()), float(scores.std())
        cv_summary[name] = {"roc_auc_mean": round(mean_auc, 4), "roc_auc_std": round(std_auc, 4)}
        print(f"5-fold CV {name:20s}: ROC-AUC = {mean_auc:.4f} ± {std_auc:.4f}")
        if mean_auc > best_cv:
            best_cv = mean_auc
            best_name = name

    search_space: Dict[str, List[Any]]
    if best_name == "gradient_boosting":
        search_space = {
            "n_estimators": [80, 120, 160],
            "learning_rate": [0.04, 0.06, 0.08],
            "max_depth": [2, 3, 4],
            "min_samples_leaf": [10, 20, 30],
        }
    elif best_name == "random_forest":
        search_space = {
            "n_estimators": [120, 200],
            "max_depth": [10, 14, 18],
            "min_samples_leaf": [6, 10, 16],
        }
    else:
        search_space = {
            "C": [0.05, 0.2, 0.5, 1.0, 2.0],
        }

    search = RandomizedSearchCV(
        candidates[best_name],
        param_distributions=search_space,
        n_iter=min(5, len(search_space) * 2),
        scoring="roc_auc",
        cv=3,
        random_state=42,
        n_jobs=1,
    )
    search.fit(X_train_proc, y_train)
    clf = search.best_estimator_
    print(f"Best model: {best_name} params={search.best_params_} CV_ROC_AUC={search.best_score_:.4f}")

    # Probability calibration (compare isotonic vs sigmoid/Platt on Validation via Brier score)
    raw_val_probs = clf.predict_proba(X_val_proc)[:, 1]
    raw_test_probs = clf.predict_proba(X_test_proc)[:, 1]

    cal_results = {}
    for method in ("sigmoid", "isotonic"):
        try:
            cal = CalibratedClassifierCV(clf, method=method, cv="prefit")
            cal.fit(X_val_proc, y_val)
        except Exception:
            from sklearn.frozen import FrozenEstimator
            cal = CalibratedClassifierCV(FrozenEstimator(clf), method=method)
            cal.fit(X_val_proc, y_val)
        vp = cal.predict_proba(X_val_proc)[:, 1]
        brier = brier_score_loss(y_val, vp)
        cal_results[method] = (brier, cal, vp)
        print(f"Calibration {method:10s}: Val Brier = {brier:.4f} (raw={brier_score_loss(y_val, raw_val_probs):.4f})")

    cal_method = min(cal_results.keys(), key=lambda m: cal_results[m][0])
    _, best_cal, val_cal_probs = cal_results[cal_method]
    test_cal_probs = best_cal.predict_proba(X_test_proc)[:, 1]

    threshold, val_prec, val_rec = choose_threshold(y_val, val_cal_probs, min_precision=0.45)
    test_preds = (test_cal_probs >= threshold).astype(int)

    metrics = {
        "accuracy": round(float(accuracy_score(y_test, test_preds)), 4),
        "precision": round(float(precision_score(y_test, test_preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, test_preds, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, test_preds, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, test_cal_probs)), 4),
        "pr_auc": round(float(average_precision_score(y_test, test_cal_probs)), 4),
        "brier": round(float(brier_score_loss(y_test, test_cal_probs)), 4),
    }
    cis = {
        k: list(bootstrap_ci(y_test, test_cal_probs, test_preds, k))
        for k in ("accuracy", "precision", "recall", "f1", "roc_auc", "pr_auc", "brier")
    }
    cm = confusion_matrix(y_test, test_preds).tolist()
    print(f"Test metrics (thr={threshold}): {metrics}")
    print(f"Confusion matrix: {cm}")

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    write_calibration_svg(y_test, raw_test_probs, test_cal_probs, CAL_PLOT_PATH)

    # Export clean fitted ColumnTransformer-compatible Pipeline for app.py
    enc = OneHotEncoder(categories=[["HbSC", "HbSS", "HbS_beta_thal"]], handle_unknown="ignore")
    enc.fit(np.array([["HbSC"], ["HbSS"], ["HbS_beta_thal"]], dtype=object))
    pre = ColumnTransformer(
        transformers=[
            ("num", Pipeline([("scaler", scaler)]), list(range(n_num))),
            ("cat", Pipeline([("encoder", enc)]), [n_num]),
        ]
    )
    # Build dummy fitted metadata via pure NumPy/object safe fit
    pre.fit(np.hstack([X_train[:10, :n_num].astype(object), np.array([["HbSS"]] * 10, dtype=object)]))
    final_pipeline = Pipeline([
        ("preprocessor", pre),
        ("classifier", best_cal),
    ])
    joblib.dump(final_pipeline, MODELS_DIR / "model.joblib")

    meta = {
        "model_version": MODEL_VERSION,
        "selected_model": best_name,
        "calibration_method": cal_method,
        "decision_threshold": threshold,
        "target": TARGET,
        "feature_columns": FEATURE_COLUMNS,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "categorical_values": {"genotype": ["HbSC", "HbSS", "HbS_beta_thal"]},
        "genotype_alias_map": {
            "SS": "HbSS", "HbSS": "HbSS",
            "SC": "HbSC", "HbSC": "HbSC",
            "Sbeta0": "HbS_beta_thal", "HbS_beta_thal": "HbS_beta_thal",
        },
        "numeric_medians": medians,
        "cv_5fold": cv_summary,
        "test_metrics": metrics,
        "test_metrics_95ci": cis,
        "confusion_matrix": cm,
        "note": "Trained on regenerated latent-risk synthetic dataset scd_latent_risk_20000.csv. NOT clinical performance.",
    }
    (MODELS_DIR / "feature_columns.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    card = f"""# SickleSathi ML Model Card (`{MODEL_VERSION}`)

> **Experimental, trained on synthetic data.** Metrics below do **NOT** reflect real-world clinical performance. This model is strictly a read-only second opinion and **never** overrides deterministic rules or red flags.

## Training Summary
- **Generated:** `{datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}`
- **Dataset:** `ml-service/data/scd_latent_risk_20000.csv` ({len(y)} rows, {n_pos} positive / {n_pos / len(y):.2%}), generated from a documented latent-risk stochastic process with unobserved frailty, correlated features, and 5% label noise. See [`data/GENERATOR.md`](data/GENERATOR.md).
- **Splits:** Stratified 60% train (`{len(y_train)}`) / 20% validation (`{len(y_val)}`) / 20% held-out test (`{len(y_test)}`).
- **Selected Algorithm:** `{best_name}` (tuned via `RandomizedSearchCV`, calibrated with `{cal_method}`).
- **Best Hyperparameters:** `{json.dumps(search.best_params_)}`
- **Chosen Decision Threshold (Validation, max recall at precision >= 0.45):** `{threshold}` (val precision `{val_prec}`, val recall `{val_rec}`).

## 5-Fold Stratified CV Comparison (Train Set)
| Model | Mean ROC-AUC | Std |
| --- | --- | --- |
| Logistic Regression | `{cv_summary['logistic_regression']['roc_auc_mean']}` | `{cv_summary['logistic_regression']['roc_auc_std']}` |
| Random Forest | `{cv_summary['random_forest']['roc_auc_mean']}` | `{cv_summary['random_forest']['roc_auc_std']}` |
| Gradient Boosting | `{cv_summary['gradient_boosting']['roc_auc_mean']}` | `{cv_summary['gradient_boosting']['roc_auc_std']}` |

## Held-Out Test Metrics (Calibrated, 95% Bootstrap CI)
| Metric | Value | 95% CI |
| --- | --- | --- |
| Accuracy | `{metrics['accuracy']}` | `[{cis['accuracy'][0]}, {cis['accuracy'][1]}]` |
| Precision | `{metrics['precision']}` | `[{cis['precision'][0]}, {cis['precision'][1]}]` |
| Recall | `{metrics['recall']}` | `[{cis['recall'][0]}, {cis['recall'][1]}]` |
| F1 Score | `{metrics['f1']}` | `[{cis['f1'][0]}, {cis['f1'][1]}]` |
| ROC-AUC | `{metrics['roc_auc']}` | `[{cis['roc_auc'][0]}, {cis['roc_auc'][1]}]` |
| PR-AUC | `{metrics['pr_auc']}` | `[{cis['pr_auc'][0]}, {cis['pr_auc'][1]}]` |
| Brier Score | `{metrics['brier']}` | `[{cis['brier'][0]}, {cis['brier'][1]}]` |

- **Confusion Matrix `[[TN, FP], [FN, TP]]`:** `{cm}`
- **Calibration Plot:** [`models/calibration_plot.svg`](models/calibration_plot.svg)

## Explainability & Limitations
- When `shap` is installed, `POST /predict` computes per-patient `shap.TreeExplainer` values; in environments without `shap` (such as this runtime), it explicitly falls back to global feature importances / linear coefficients (`explanationSource: "global_feature_importance_fallback"`).
- Trained strictly on synthetic assumptions — **never** use for clinical diagnosis, prescriptions, or real emergency decisions.
"""
    MODEL_CARD_PATH.write_text(card, encoding="utf-8")
    print(f"Saved model.joblib, feature_columns.json, calibration_plot.svg, and MODEL_CARD.md ({MODEL_VERSION})")


if __name__ == "__main__":
    main()
