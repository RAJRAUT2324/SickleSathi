"""
SickleSathi ML training script.

Reads every CSV file in ml-service/data/, validates required columns, performs a
stratified 80/20 train/test split, trains Logistic Regression and Gradient Boosting
classifiers, prints accuracy, precision, recall, ROC-AUC, and confusion matrix,
saves the best model to ml-service/models/model.joblib plus feature_columns.json,
and writes ml-service/MODEL_CARD.md.

Uses stdlib csv + NumPy (no hard dependency on pandas C DLLs).
"""
import csv
import json
import statistics
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
MODEL_CARD_PATH = BASE_DIR / "MODEL_CARD.md"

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
REQUIRED_COLUMNS = set(FEATURE_COLUMNS + [TARGET])


def load_all_csvs(data_dir: Path) -> Tuple[List[Dict[str, str]], List[str]]:
    csv_files = sorted(data_dir.glob("*.csv"))
    if not csv_files:
        raise FileNotFoundError(f"No CSV files found in {data_dir}")

    all_rows: List[Dict[str, str]] = []
    used_files: List[str] = []

    for csv_path in csv_files:
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            headers = set(reader.fieldnames or [])
            missing = sorted(REQUIRED_COLUMNS - headers)
            if missing:
                raise ValueError(f"{csv_path.name} is missing required columns: {missing}")
            count = 0
            for row in reader:
                all_rows.append(row)
                count += 1
            used_files.append(f"{csv_path.name} ({count} rows)")
            print(f"Loaded {csv_path.name}: {count} rows")

    return all_rows, used_files


def prepare_arrays(rows: List[Dict[str, str]]) -> Tuple[np.ndarray, np.ndarray, Dict[str, float]]:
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

    medians: Dict[str, float] = {}
    for j, col in enumerate(NUMERIC_FEATURES):
        col_vals = [float(v) for v in num_arr[:, j] if not np.isnan(v)]
        medians[col] = round(statistics.median(col_vals), 4) if col_vals else 0.0

    X_combined = np.hstack([num_arr.astype(object), cat_arr])
    return X_combined, y, medians


def main() -> None:
    rows, used_files = load_all_csvs(DATA_DIR)
    X, y, medians = prepare_arrays(rows)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    num_indices = list(range(len(NUMERIC_FEATURES)))
    cat_indices = list(range(len(NUMERIC_FEATURES), len(FEATURE_COLUMNS)))

    def make_preprocessor() -> ColumnTransformer:
        return ColumnTransformer(
            transformers=[
                ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", RobustScaler())]), num_indices),
                ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("encoder", OneHotEncoder(handle_unknown="ignore"))]), cat_indices),
            ]
        )

    candidates = {
        "Logistic Regression": Pipeline([
            ("preprocessor", make_preprocessor()),
            ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced", random_state=42)),
        ]),
        "Gradient Boosting": Pipeline([
            ("preprocessor", make_preprocessor()),
            ("classifier", GradientBoostingClassifier(n_estimators=150, learning_rate=0.05, max_depth=3, random_state=42)),
        ]),
    }

    metrics_report = {}
    best_name = ""
    best_auc = -1.0
    best_pipeline = None

    for name, pipe in candidates.items():
        print(f"\nTraining {name}...")
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        probs = pipe.predict_proba(X_test)[:, 1]

        acc = accuracy_score(y_test, preds)
        prec = precision_score(y_test, preds, zero_division=0)
        rec = recall_score(y_test, preds, zero_division=0)
        f1 = f1_score(y_test, preds, zero_division=0)
        auc = roc_auc_score(y_test, probs)
        cm = confusion_matrix(y_test, preds).tolist()

        print(f"  Accuracy : {acc:.4f}")
        print(f"  Precision: {prec:.4f}")
        print(f"  Recall   : {rec:.4f}")
        print(f"  F1 Score : {f1:.4f}")
        print(f"  ROC-AUC  : {auc:.4f}")
        print(f"  Confusion Matrix: {cm}")

        metrics_report[name] = {
            "accuracy": round(acc, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "roc_auc": round(auc, 4),
            "confusion_matrix": cm,
        }
        if auc > best_auc:
            best_auc = auc
            best_name = name
            best_pipeline = pipe

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipeline, MODELS_DIR / "model.joblib")

    cats = sorted({str(r.get("genotype", "HbSS")).strip() for r in rows})
    feature_meta = {
        "model_version": f"retrained-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M')}",
        "algorithm": best_name,
        "target": TARGET,
        "feature_columns": FEATURE_COLUMNS,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "categorical_values": {"genotype": cats},
        "genotype_alias_map": {
            "SS": "HbSS", "HbSS": "HbSS",
            "SC": "HbSC", "HbSC": "HbSC",
            "Sbeta0": "HbS_beta_thal", "HbS_beta_thal": "HbS_beta_thal",
        },
        "numeric_medians": medians,
        "note": "Trained by ml-service/train.py on synthetic data only.",
    }
    (MODELS_DIR / "feature_columns.json").write_text(json.dumps(feature_meta, indent=2), encoding="utf-8")

    card_lines = [
        "# SickleSathi ML Model Card",
        "",
        "> Trained on synthetic data; metrics do not reflect clinical performance.",
        "",
        f"- **Selected Model:** {best_name}",
        f"- **Target:** `{TARGET}`",
        f"- **Training Date (UTC):** {datetime.now(timezone.utc).isoformat()}",
        f"- **Data Sources:** {', '.join(used_files)}",
        f"- **Total Rows:** {len(rows)} (80/20 stratified split)",
        "",
        "## Evaluation Metrics (Synthetic Hold-out Set)",
        "",
        "| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | Confusion Matrix |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for name, m in metrics_report.items():
        card_lines.append(
            f"| {name} | {m['accuracy']} | {m['precision']} | {m['recall']} | {m['f1']} | {m['roc_auc']} | `{m['confusion_matrix']}` |"
        )
    card_lines.extend([
        "",
        "## Intended Use & Limits",
        "- Experimental **second opinion only** displayed in the ASHA portal.",
        "- **Never** alters rule-based scores, risk levels, red flags, or follow-up tasks.",
        "- Not clinically validated. Not cleared for diagnosis, triage, or prescribing.",
        "- Synthetic data lacks real-world confounding, laboratory markers, and regional epidemiology.",
    ])
    MODEL_CARD_PATH.write_text("\n".join(card_lines) + "\n", encoding="utf-8")
    print(f"\nSaved best model ({best_name}) to {MODELS_DIR / 'model.joblib'} and updated {MODEL_CARD_PATH}")


if __name__ == "__main__":
    main()
