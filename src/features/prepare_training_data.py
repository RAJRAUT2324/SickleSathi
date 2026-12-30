
import pandas as pd
from pathlib import Path


INPUT_FILE = Path(
    "data/processed/maharashtra_features.csv"
)

OUTPUT_DIR = Path("data/processed")


def prepare_training_data():

    df = pd.read_csv(INPUT_FILE)

    df["report_date"] = pd.to_datetime(
        df["report_date"]
    )

    df["target_next_report_date"] = pd.to_datetime(
        df["target_next_report_date"]
    )

    # Validate target and interval
    df = df.dropna(
        subset=[
            "target_next_cases",
            "days_until_next_report"
        ]
    ).copy()

    df = df[
        df["days_until_next_report"] > 0
    ].copy()

    # Short interval candidate dataset
    short_interval = df[
        df["days_until_next_report"] <= 30
    ].copy()

    # Strict weekly candidate dataset
    weekly = df[
        df["days_until_next_report"] <= 7
    ].copy()

    # Count observations for each district-disease combination
    group_summary = (
        short_interval.groupby(
            ["district", "Disease"]
        )
        .agg(
            sample_count=("target_next_cases", "size"),
            average_interval=("days_until_next_report", "mean"),
            median_interval=("days_until_next_report", "median"),
            average_cases=("target_next_cases", "mean")
        )
        .reset_index()
        .sort_values("sample_count", ascending=False)
    )

    # Save datasets
    short_interval.to_csv(
        OUTPUT_DIR / "short_interval_candidates.csv",
        index=False
    )

    weekly.to_csv(
        OUTPUT_DIR / "weekly_candidates.csv",
        index=False
    )

    group_summary.to_csv(
        OUTPUT_DIR / "district_disease_sample_summary.csv",
        index=False
    )

    # Reporting
    print("\n========== TRAINING DATA AUDIT ==========")

    print("Total feature records:", len(df))

    print(
        "Next reports within 7 days:",
        len(weekly)
    )

    print(
        "Next reports within 30 days:",
        len(short_interval)
    )

    print(
        "District-disease groups:",
        len(group_summary)
    )

    print(
        "Groups with at least 5 samples:",
        (group_summary["sample_count"] >= 5).sum()
    )

    print("\nTop eligible combinations:")

    print(
        group_summary.head(20).to_string(index=False)
    )

    print("\nSaved files:")
    print("short_interval_candidates.csv")
    print("weekly_candidates.csv")
    print("district_disease_sample_summary.csv")

    print("\nTraining data audit completed!")


if __name__ == "__main__":
    prepare_training_data()
