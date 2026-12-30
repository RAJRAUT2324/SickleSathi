
import json
import numpy as np
import pandas as pd
import joblib

from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error


# ==================================================
# 1. PATHS
# ==================================================

INPUT_FILE = Path("data/processed/maharashtra_features.csv")

MODEL_DIR = Path("artifacts/models")
METRICS_DIR = Path("artifacts/metrics")

MODEL_DIR.mkdir(parents=True, exist_ok=True)
METRICS_DIR.mkdir(parents=True, exist_ok=True)


# ==================================================
# 2. LOAD DATA
# ==================================================

def load_data():

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Dataset not found: {INPUT_FILE}"
        )

    df = pd.read_csv(INPUT_FILE)

    df["report_date"] = pd.to_datetime(
        df["report_date"], errors="coerce"
    )

    df["target_next_report_date"] = pd.to_datetime(
        df["target_next_report_date"], errors="coerce"
    )

    df = df.dropna(
        subset=[
            "report_date",
            "target_next_report_date",
            "target_next_cases"
        ]
    ).copy()

    return df


# ==================================================
# 3. PREPARE FEATURES
# ==================================================

def prepare_features(df):

    numeric_candidates = [
        "cases_current",
        "cases_previous",
        "cases_lag_2",
        "days_since_previous_report",
        "cases_rolling_mean_3",
        "month_sin",
        "month_cos",
        "preci",
        "LAI",
        "Temp",
        "Deaths_missing",
        "preci_missing",
        "LAI_missing",
        "Temp_missing"
    ]

    categorical_candidates = [
        "district",
        "Disease"
    ]

    numeric_features = [
        col for col in numeric_candidates
        if col in df.columns
    ]

    categorical_features = [
        col for col in categorical_candidates
        if col in df.columns
    ]

    feature_columns = (
        numeric_features + categorical_features
    )

    if not feature_columns:
        raise ValueError(
            "No usable model features found."
        )

    X = df[feature_columns].copy()

    y = df["target_next_cases"].astype(float)

    return (
        X,
        y,
        numeric_features,
        categorical_features
    )


# ==================================================
# 4. BUILD MODEL PIPELINE
# ==================================================

def build_model(
    numeric_features,
    categorical_features
):

    numeric_pipeline = Pipeline([
        (
            "imputer",
            SimpleImputer(strategy="median")
        )
    ])

    categorical_pipeline = Pipeline([
        (
            "imputer",
            SimpleImputer(strategy="most_frequent")
        ),
        (
            "encoder",
            OneHotEncoder(
                handle_unknown="ignore"
            )
        )
    ])

    preprocessing = ColumnTransformer([
        (
            "numeric",
            numeric_pipeline,
            numeric_features
        ),
        (
            "categorical",
            categorical_pipeline,
            categorical_features
        )
    ])

    model = Pipeline([
        (
            "preprocessing",
            preprocessing
        ),
        (
            "regressor",
            RandomForestRegressor(
                n_estimators=200,
                max_depth=8,
                min_samples_leaf=2,
                random_state=42,
                n_jobs=-1
            )
        )
    ])

    return model


# ==================================================
# 5. EVALUATION
# ==================================================

def calculate_metrics(actual, predicted):

    mae = mean_absolute_error(
        actual,
        predicted
    )

    rmse = np.sqrt(
        mean_squared_error(
            actual,
            predicted
        )
    )

    return {
        "MAE": round(float(mae), 3),
        "RMSE": round(float(rmse), 3)
    }


# ==================================================
# 6. TRAIN AND EVALUATE
# ==================================================

def train_model():

    print("\nLoading dataset...")

    df = load_data()

    print("Total records:", len(df))

    # Chronological split
    cutoff = df["report_date"].quantile(0.80)

    train_df = df[
        (df["report_date"] <= cutoff) &
        (df["target_next_report_date"] <= cutoff)
    ].copy()

    test_df = df[
        df["report_date"] > cutoff
    ].copy()

    print("\n========== DATA SPLIT ==========")

    print("Date cutoff:", cutoff.date())

    print("Training records:", len(train_df))

    print("Testing records:", len(test_df))

    if len(train_df) < 30 or len(test_df) < 10:

        raise ValueError(
            "Not enough records for meaningful evaluation."
        )

    # Prepare training and testing data
    (
        X_train,
        y_train,
        numeric_features,
        categorical_features
    ) = prepare_features(train_df)

    X_test, y_test, _, _ = prepare_features(test_df)

    print("\nNumeric features:", numeric_features)

    print("Categorical features:", categorical_features)

    # ==================================================
    # MODEL 0: PERSISTENCE BASELINE
    # ==================================================

    baseline_predictions = (
        X_test["cases_current"].astype(float).values
    )

    baseline_metrics = calculate_metrics(
        y_test,
        baseline_predictions
    )

    # ==================================================
    # MODEL 1: NORMAL RANDOM FOREST
    # ==================================================

    print("\nTraining Normal Random Forest...")

    normal_model = build_model(
        numeric_features,
        categorical_features
    )

    normal_model.fit(
        X_train,
        y_train
    )

    normal_predictions = normal_model.predict(
        X_test
    )

    normal_predictions = np.maximum(
        normal_predictions,
        0
    )

    normal_metrics = calculate_metrics(
        y_test,
        normal_predictions
    )

    # ==================================================
    # MODEL 2: LOG-TRANSFORMED RANDOM FOREST
    # ==================================================

    print("\nTraining Log-Transformed Random Forest...")

    log_model = build_model(
        numeric_features,
        categorical_features
    )

    log_model.fit(
        X_train,
        np.log1p(y_train)
    )

    log_predictions = log_model.predict(
        X_test
    )

    log_predictions = np.expm1(
        log_predictions
    )

    log_predictions = np.maximum(
        log_predictions,
        0
    )

    log_metrics = calculate_metrics(
        y_test,
        log_predictions
    )

    # ==================================================
    # MODEL COMPARISON
    # ==================================================

    print("\n========== MODEL COMPARISON ==========")

    print("\nPersistence Baseline:")
    print(baseline_metrics)

    print("\nNormal Random Forest:")
    print(normal_metrics)

    print("\nLog-Transformed Random Forest:")
    print(log_metrics)

    # ==================================================
    # SAVE MODELS
    # ==================================================

    normal_model_path = (
        MODEL_DIR / "disease_random_forest.joblib"
    )

    log_model_path = (
        MODEL_DIR / "disease_random_forest_log.joblib"
    )

    joblib.dump(
        normal_model,
        normal_model_path
    )

    joblib.dump(
        log_model,
        log_model_path
    )

    # ==================================================
    # SAVE METRICS
    # ==================================================

    metrics = {
        "target": "next_observed_report_cases",
        "date_cutoff": str(cutoff.date()),
        "training_records": len(train_df),
        "testing_records": len(test_df),
        "baseline": baseline_metrics,
        "normal_random_forest": normal_metrics,
        "log_random_forest": log_metrics
    }

    metrics_path = (
        METRICS_DIR / "model_metrics.json"
    )

    with open(
        metrics_path,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            metrics,
            file,
            indent=4
        )

    # ==================================================
    # SAVE TEST PREDICTIONS
    # ==================================================

    results = test_df[
        [
            "district",
            "Disease",
            "report_date",
            "target_next_report_date",
            "cases_current",
            "target_next_cases"
        ]
    ].copy()

    results["baseline_prediction"] = (
        baseline_predictions
    )

    results["normal_prediction"] = (
        normal_predictions
    )

    results["log_prediction"] = (
        log_predictions
    )

    results["baseline_error"] = (
        results["target_next_cases"] -
        results["baseline_prediction"]
    ).abs()

    results["normal_error"] = (
        results["target_next_cases"] -
        results["normal_prediction"]
    ).abs()

    results["log_error"] = (
        results["target_next_cases"] -
        results["log_prediction"]
    ).abs()

    predictions_path = (
        METRICS_DIR / "test_predictions.csv"
    )

    results.to_csv(
        predictions_path,
        index=False
    )

    # ==================================================
    # FINAL REPORT
    # ==================================================

    print("\n========== SAVED FILES ==========")

    print("Normal model:", normal_model_path)

    print("Log model:", log_model_path)

    print("Metrics:", metrics_path)

    print("Predictions:", predictions_path)

    print("\nModel training completed successfully!")


# ==================================================
# MAIN
# ==================================================

if __name__ == "__main__":

    train_model()
