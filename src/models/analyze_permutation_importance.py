import joblib
import pandas as pd

from pathlib import Path
from sklearn.inspection import permutation_importance

DATA_FILE = Path("data/processed/maharashtra_features.csv")
MODEL_FILE = Path("artifacts/models/disease_random_forest_log.joblib")
OUTPUT_FILE = Path("artifacts/metrics/permutation_importance.csv")

CUTOFF_DATE = "2018-06-29"

NUMERIC_FEATURES = [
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

CATEGORICAL_FEATURES = ["district", "Disease"]


def analyze_permutation_importance():

    print("Loading dataset and model...")

    df = pd.read_csv(DATA_FILE)

    df["report_date"] = pd.to_datetime(df["report_date"])
    df["target_next_report_date"] = pd.to_datetime(
        df["target_next_report_date"]
    )

    cutoff = pd.Timestamp(CUTOFF_DATE)

    # Reproduce the original chronological test split
    test_df = df[df["report_date"] > cutoff].copy()

    feature_columns = NUMERIC_FEATURES + CATEGORICAL_FEATURES

    X_test = test_df[feature_columns]
    y_test = test_df["target_next_cases"]

    model = joblib.load(MODEL_FILE)

    print("Test records:", len(test_df))
    print("Calculating permutation importance...")

    result = permutation_importance(
        model,
        X_test,
        y_test,
        scoring="neg_mean_absolute_error",
        n_repeats=10,
        random_state=42,
        n_jobs=-1
    )

    results_df = pd.DataFrame({
        "feature": feature_columns,
        "importance_mean": result.importances_mean,
        "importance_std": result.importances_std
    })

    results_df = results_df.sort_values(
        "importance_mean",
        ascending=False
    )

    print("\n========== PERMUTATION IMPORTANCE ==========")
    print(results_df.to_string(index=False))

    results_df.to_csv(OUTPUT_FILE, index=False)

    print("\nSaved:", OUTPUT_FILE)


if __name__ == "__main__":
    analyze_permutation_importance()