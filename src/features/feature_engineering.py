
import pandas as pd
from pathlib import Path


INPUT_FILE = Path(
    "data/processed/maharashtra_resolved.csv"
)

OUTPUT_FILE = Path(
    "data/processed/maharashtra_features.csv"
)


GROUP_COLUMNS = ["district", "Disease"]


def load_data():
    """Load the resolved Maharashtra dataset."""

    if not INPUT_FILE.exists():
        raise FileNotFoundError(
            f"Dataset not found: {INPUT_FILE}"
        )

    df = pd.read_csv(INPUT_FILE)

    df["report_date"] = pd.to_datetime(
        df["report_date"],
        errors="coerce"
    )

    return df


def create_time_features(df):
    """Create calendar-based features."""

    df = df.copy()

    df["month"] = df["report_date"].dt.month
    df["year"] = df["report_date"].dt.year
    df["day_of_year"] = df["report_date"].dt.day_of_year
    df["days_since_previous_report"] = (
    df.groupby(["district", "Disease"])["report_date"]
    .diff()
    .dt.days
)

    # Seasonal representation
    df["month_sin"] = (
        __import__("numpy").sin(
            2 * __import__("numpy").pi * df["month"] / 12
        )
    )

    df["month_cos"] = (
        __import__("numpy").cos(
            2 * __import__("numpy").pi * df["month"] / 12
        )
    )

    return df


def create_case_features(df):
    """Create historical case-count features."""

    df = df.copy()

    df = df.sort_values(
        GROUP_COLUMNS + ["report_date"]
    )

    grouped_cases = df.groupby(
        GROUP_COLUMNS
    )["Cases"]

    # Current reported cases are known at prediction time.
    df["cases_current"] = df["Cases"]

    # Previous reporting-period cases.
    df["cases_previous"] = grouped_cases.shift(1)

    # Two reporting periods before.
    df["cases_lag_2"] = grouped_cases.shift(2)

    # Rolling average including current known observation.
    df["cases_rolling_mean_3"] = (
        grouped_cases.transform(
            lambda x: x.rolling(
                window=3,
                min_periods=1
            ).mean()
        )
    )

    return df


def create_target(df):
    """Predict cases in the next observed reporting period."""

    df = df.copy()

    grouped = df.groupby(
        GROUP_COLUMNS,
        sort=False
    )

    df["target_next_cases"] = (
        grouped["Cases"].shift(-1)
    )

    df["target_next_report_date"] = (
        grouped["report_date"].shift(-1)
    )

    df["days_until_next_report"] = (
        df["target_next_report_date"] - df["report_date"]
    ).dt.days

    return df


def build_features(df):
    """Build complete forecasting dataset."""

    df = df.copy()

    required_columns = [
        "district",
        "Disease",
        "Cases",
        "report_date"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Missing required columns: {missing}"
        )

    if df[required_columns].isnull().any().any():
        raise ValueError(
            "Missing values found in essential columns."
        )

    if df.duplicated(
        subset=GROUP_COLUMNS + ["report_date"]
    ).any():
        raise ValueError(
            "Duplicate district-disease-date records found."
        )

    df = df.sort_values(
        GROUP_COLUMNS + ["report_date"]
    ).reset_index(drop=True)

    df = create_time_features(df)
    df = create_case_features(df)
    df = create_target(df)

    # Remove records without a future observation.
    df = df.dropna(
        subset=["target_next_cases"]
    ).copy()

    df["target_next_cases"] = (
        df["target_next_cases"].astype(int)
    )

    # Keep rows with a valid forecasting interval.
    df = df[
        df["days_until_next_report"] > 0
    ].copy()

    df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    return df


if __name__ == "__main__":

    print("Loading resolved dataset...")

    data = load_data()

    print("Input records:", len(data))

    print("\nCreating forecasting features...")

    features_df = build_features(data)

    print("\n========== FEATURE ENGINEERING REPORT ==========")

    print("Feature records:", len(features_df))

    print(
        "Unique districts:",
        features_df["district"].nunique()
    )

    print(
        "Unique diseases:",
        features_df["Disease"].nunique()
    )

    print(
        "Average reporting interval (days):",
        round(
            features_df["days_until_next_report"].mean(),
            2
        )
    )

    print("\nGenerated columns:")

    print(features_df.columns.tolist())

    print("\nTarget distribution:")

    print(
        features_df["target_next_cases"].describe()
    )

    print("\nSaved:", OUTPUT_FILE)

    print("\nFeature engineering completed!")
