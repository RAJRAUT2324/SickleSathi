import pandas as pd
from pathlib import Path

INPUT_FILE = Path("artifacts/metrics/test_predictions.csv")
OUTPUT_FILE = Path("artifacts/metrics/outbreak_errors.csv")


def analyze_outbreak_errors():

    df = pd.read_csv(INPUT_FILE)

    # Absolute prediction errors
    df["log_absolute_error"] = (
        df["target_next_cases"] - df["log_prediction"]
    ).abs()

    df["baseline_absolute_error"] = (
        df["target_next_cases"] - df["baseline_prediction"]
    ).abs()

    # Define historical outbreak levels for analysis
    df["outbreak_level"] = pd.cut(
        df["target_next_cases"],
        bins=[-1, 10, 50, 100, float("inf")],
        labels=[
            "Low (0-10)",
            "Moderate (11-50)",
            "High (51-100)",
            "Very High (100+)"
        ]
    )

    results = []

    for level, group in df.groupby(
        "outbreak_level", observed=True
    ):

        results.append({
            "outbreak_level": str(level),
            "samples": len(group),
            "average_actual_cases": round(
                group["target_next_cases"].mean(), 2
            ),
            "baseline_mae": round(
                group["baseline_absolute_error"].mean(), 3
            ),
            "log_model_mae": round(
                group["log_absolute_error"].mean(), 3
            ),
            "average_log_prediction": round(
                group["log_prediction"].mean(), 2
            )
        })

    result_df = pd.DataFrame(results)

    print("\n========== OUTBREAK-WISE ERROR ANALYSIS ==========")
    print(result_df.to_string(index=False))

    result_df.to_csv(OUTPUT_FILE, index=False)

    print("\nSaved:", OUTPUT_FILE)


if __name__ == "__main__":
    analyze_outbreak_errors()