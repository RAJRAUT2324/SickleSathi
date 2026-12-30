import pandas as pd
from pathlib import Path

INPUT_FILE = Path("artifacts/metrics/test_predictions.csv")

def inspect_outbreak_samples():

    df = pd.read_csv(INPUT_FILE)

    outbreak = df[
        df["target_next_cases"] > 100
    ].copy()

    outbreak["log_error"] = (
        outbreak["target_next_cases"]
        - outbreak["log_prediction"]
    )

    outbreak["baseline_error"] = (
        outbreak["target_next_cases"]
        - outbreak["baseline_prediction"]
    )

    columns = [
        "district",
        "Disease",
        "report_date",
        "target_next_report_date",
        "cases_current",
        "target_next_cases",
        "baseline_prediction",
        "log_prediction",
        "log_error",
        "baseline_error"
    ]

    outbreak = outbreak.sort_values(
        "target_next_cases",
        ascending=False
    )

    print("\n========== HIGH OUTBREAK CASES ==========")
    print(
        outbreak[columns].to_string(index=False)
    )

if __name__ == "__main__":
    inspect_outbreak_samples()