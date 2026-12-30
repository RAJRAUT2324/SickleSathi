
import pandas as pd
from pathlib import Path
from sklearn.metrics import mean_absolute_error, mean_squared_error


INPUT_FILE = Path("artifacts/metrics/test_predictions.csv")
OUTPUT_FILE = Path("artifacts/metrics/interval_model_errors.csv")


def analyze_interval_errors():

    df = pd.read_csv(INPUT_FILE)

    df["report_date"] = pd.to_datetime(df["report_date"])
    df["target_next_report_date"] = pd.to_datetime(
        df["target_next_report_date"]
    )

    # Calculate actual reporting interval
    df["interval_days"] = (
        df["target_next_report_date"] -
        df["report_date"]
    ).dt.days

    # Define interval groups
    conditions = [
        df["interval_days"].between(1, 7),
        df["interval_days"].between(8, 30),
        df["interval_days"].between(31, 90),
        df["interval_days"] > 90
    ]

    labels = [
        "1-7 days",
        "8-30 days",
        "31-90 days",
        "Above 90 days"
    ]

    df["interval_group"] = pd.cut(
        df["interval_days"],
        bins=[0, 7, 30, 90, float("inf")],
        labels=labels
    )

    results = []

    for group, data in df.groupby(
        "interval_group",
        observed=True
    ):

        if len(data) == 0:
            continue

        actual = data["target_next_cases"]

        baseline = data["baseline_prediction"]
        log_prediction = data["log_prediction"]

        baseline_mae = mean_absolute_error(
            actual, baseline
        )

        log_mae = mean_absolute_error(
            actual, log_prediction
        )

        baseline_rmse = mean_squared_error(
            actual, baseline
        ) ** 0.5

        log_rmse = mean_squared_error(
            actual, log_prediction
        ) ** 0.5

        results.append({
            "interval": str(group),
            "samples": len(data),
            "average_actual_cases": round(
                actual.mean(), 2
            ),
            "baseline_mae": round(baseline_mae, 3),
            "log_model_mae": round(log_mae, 3),
            "baseline_rmse": round(baseline_rmse, 3),
            "log_model_rmse": round(log_rmse, 3)
        })

    results_df = pd.DataFrame(results)

    print("\n========== INTERVAL-WISE MODEL ANALYSIS ==========")

    if results_df.empty:
        print("No valid reporting intervals found.")
        return

    print(results_df.to_string(index=False))

    results_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    print("\nSaved:", OUTPUT_FILE)


if __name__ == "__main__":
    analyze_interval_errors()
