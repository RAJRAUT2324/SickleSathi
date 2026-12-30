
import pandas as pd
from pathlib import Path

INPUT_FILE = Path(
    "data/processed/maharashtra_resolved.csv"
)

OUTPUT_DIR = Path("data/processed")


def analyze_intervals():

    df = pd.read_csv(INPUT_FILE)

    df["report_date"] = pd.to_datetime(
        df["report_date"],
        errors="coerce"
    )

    df = df.sort_values(
        ["district", "Disease", "report_date"]
    )

    df["days_between_reports"] = (
        df.groupby(["district", "Disease"])["report_date"]
        .diff()
        .dt.days
    )

    intervals = df["days_between_reports"].dropna()

    print("\n========== REPORTING INTERVAL ANALYSIS ==========")

    print("\nStatistical summary:")
    print(intervals.describe())

    print("\nReporting frequency:")

    ranges = {
        "1-7 days": (1, 7),
        "8-14 days": (8, 14),
        "15-30 days": (15, 30),
        "31-90 days": (31, 90),
        "Above 90 days": (91, float("inf"))
    }

    for label, (low, high) in ranges.items():

        count = (
            (intervals >= low) &
            (intervals <= high)
        ).sum()

        percentage = count / len(intervals) * 100

        print(
            f"{label}: {count} ({percentage:.2f}%)"
        )

    # District and disease observation counts
    counts = (
        df.groupby(["district", "Disease"])
        .agg(
            observations=("Cases", "size"),
            first_report=("report_date", "min"),
            last_report=("report_date", "max")
        )
        .reset_index()
    )

    counts = counts.sort_values(
        "observations",
        ascending=False
    )

    intervals.to_csv(
        OUTPUT_DIR / "reporting_intervals.csv",
        index=False
    )

    counts.to_csv(
        OUTPUT_DIR / "observation_counts.csv",
        index=False
    )

    print("\nTop district-disease combinations:")
    print(counts.head(20).to_string(index=False))

    print("\nAnalysis completed successfully.")


if __name__ == "__main__":
    analyze_intervals()
