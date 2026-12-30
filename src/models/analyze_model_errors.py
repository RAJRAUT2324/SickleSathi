
import pandas as pd

from pathlib import Path
from sklearn.metrics import mean_absolute_error, mean_squared_error


# ==========================================
# PATHS
# ==========================================

INPUT_FILE = Path("artifacts/metrics/test_predictions.csv")
OUTPUT_DIR = Path("artifacts/metrics")


# ==========================================
# LOAD PREDICTIONS
# ==========================================

def load_predictions():

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Prediction file not found: {INPUT_FILE}"
        )

    df = pd.read_csv(INPUT_FILE)

    required_columns = [
        "district",
        "Disease",
        "target_next_cases",
        "baseline_prediction",
        "normal_prediction",
        "log_prediction"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Missing columns in prediction file: {missing}"
        )

    return df


# ==========================================
# ADD ERROR COLUMNS
# ==========================================

def calculate_errors(df):

    df = df.copy()

    df["baseline_error"] = (
        df["target_next_cases"] -
        df["baseline_prediction"]
    ).abs()

    df["normal_error"] = (
        df["target_next_cases"] -
        df["normal_prediction"]
    ).abs()

    df["log_error"] = (
        df["target_next_cases"] -
        df["log_prediction"]
    ).abs()

    return df


# ==========================================
# OVERALL ANALYSIS
# ==========================================

def overall_analysis(df):

    print("\n========== OVERALL ERROR ANALYSIS ==========")

    print("Test records:", len(df))

    models = {
        "Persistence Baseline": "baseline_prediction",
        "Normal Random Forest": "normal_prediction",
        "Log Random Forest": "log_prediction"
    }

    for model_name, column in models.items():

        mae = mean_absolute_error(
            df["target_next_cases"],
            df[column]
        )

        rmse = mean_squared_error(
            df["target_next_cases"],
            df[column]
        ) ** 0.5

        print(f"\n{model_name}")
        print("MAE:", round(mae, 3))
        print("RMSE:", round(rmse, 3))


# ==========================================
# DISTRICT-WISE ANALYSIS
# ==========================================

def district_analysis(df):

    results = (
        df.groupby("district")
        .agg(
            samples=("target_next_cases", "size"),
            actual_average=("target_next_cases", "mean"),
            predicted_average=("log_prediction", "mean"),
            log_mae=("log_error", "mean"),
            baseline_mae=("baseline_error", "mean")
        )
        .reset_index()
        .sort_values("log_mae", ascending=False)
    )

    print("\n========== DISTRICT-WISE ANALYSIS ==========")

    print(results.to_string(index=False))

    results.to_csv(
        OUTPUT_DIR / "district_model_errors.csv",
        index=False
    )

    return results


# ==========================================
# DISEASE-WISE ANALYSIS
# ==========================================

def disease_analysis(df):

    results = (
        df.groupby("Disease")
        .agg(
            samples=("target_next_cases", "size"),
            actual_average=("target_next_cases", "mean"),
            predicted_average=("log_prediction", "mean"),
            log_mae=("log_error", "mean"),
            baseline_mae=("baseline_error", "mean")
        )
        .reset_index()
        .sort_values("log_mae", ascending=False)
    )

    print("\n========== DISEASE-WISE ANALYSIS ==========")

    print(results.to_string(index=False))

    results.to_csv(
        OUTPUT_DIR / "disease_model_errors.csv",
        index=False
    )

    return results


# ==========================================
# LARGEST PREDICTION ERRORS
# ==========================================

def largest_errors(df):

    worst = df.sort_values(
        "log_error",
        ascending=False
    ).head(15)

    print("\n========== 15 LARGEST LOG MODEL ERRORS ==========")

    print(
        worst[
            [
                "district",
                "Disease",
                "target_next_cases",
                "log_prediction",
                "log_error",
                "baseline_error"
            ]
        ].to_string(index=False)
    )

    worst.to_csv(
        OUTPUT_DIR / "largest_model_errors.csv",
        index=False
    )


# ==========================================
# MAIN
# ==========================================

def analyze_errors():

    df = load_predictions()

    df = calculate_errors(df)

    overall_analysis(df)

    district_analysis(df)

    disease_analysis(df)

    largest_errors(df)

    print("\n========== ANALYSIS COMPLETED ==========")

    print("Saved:")
    print("1. district_model_errors.csv")
    print("2. disease_model_errors.csv")
    print("3. largest_model_errors.csv")


if __name__ == "__main__":

    analyze_errors()
