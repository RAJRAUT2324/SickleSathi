
"""
SickleSathi AI
Module: src/data/preprocessing.py

Responsibilities:
1. Clean column names and labels.
2. Convert numerical columns.
3. Create reporting dates.
4. Handle missing-value indicators.
5. Validate case counts.
6. Save processed Maharashtra data.
"""

from pathlib import Path
import pandas as pd
import numpy as np


def clean_column_names(df):

    df = df.copy()

    df.columns = (
        df.columns
        .str.strip()
        .str.replace(" ", "_")
    )

    # Remove unnecessary CSV index columns
    df = df.loc[
        :,
        ~df.columns.str.match(r"^Unnamed:")
    ]

    return df


def clean_text_columns(df):

    df = df.copy()

    text_columns = [
        "state_ut",
        "district",
        "Disease"
    ]

    for col in text_columns:

        df[col] = (
            df[col]
            .astype("string")
            .str.strip()
            .str.replace(r"\s+", " ", regex=True)
        )

    return df


def convert_numeric_columns(df):

    df = df.copy()

    numeric_columns = [
        "Cases",
        "Deaths",
        "Latitude",
        "Longitude",
        "preci",
        "LAI",
        "Temp",
        "day",
        "mon",
        "year",
        "week_of_outbreak"
    ]

    for col in numeric_columns:

        if col in df.columns:
            df[col] = pd.to_numeric(
                df[col],
                errors="coerce"
            )

    return df


def create_date_feature(df):

    df = df.copy()

    df["report_date"] = pd.to_datetime(
        dict(
            year=df["year"],
            month=df["mon"],
            day=df["day"]
        ),
        errors="coerce"
    )

    invalid_dates = df["report_date"].isna().sum()

    if invalid_dates > 0:

        print(
            f"Warning: {invalid_dates} invalid dates found."
        )

    return df


def create_missing_indicators(df):

    df = df.copy()

    columns = [
        "Deaths",
        "preci",
        "LAI",
        "Temp"
    ]

    for col in columns:

        if col in df.columns:

            df[f"{col}_missing"] = (
                df[col].isna().astype(int)
            )

    return df


def validate_data(df):

    df = df.copy()

    # Remove records with invalid essential fields
    df = df.dropna(
        subset=[
            "district",
            "Disease",
            "report_date",
            "Cases"
        ]
    )

    # Case count cannot be negative
    invalid_cases = df[df["Cases"] < 0]

    if not invalid_cases.empty:

        raise ValueError(
            "Negative case counts found. "
            "Check the original surveillance records."
        )

    # Geographic coordinates validation
    invalid_lat = ~df["Latitude"].between(-90, 90)

    invalid_lon = ~df["Longitude"].between(-180, 180)

    if (invalid_lat | invalid_lon).any():

        raise ValueError(
            "Invalid geographic coordinates found."
        )

    return df.reset_index(drop=True)


def preprocess_data(df):

    print("\nStarting preprocessing...")

    df = clean_column_names(df)

    df = clean_text_columns(df)

    df = convert_numeric_columns(df)

    df = create_date_feature(df)

    df = create_missing_indicators(df)

    df = validate_data(df)

    # Sort chronologically
    df = df.sort_values(
        by=[
            "district",
            "Disease",
            "report_date"
        ]
    ).reset_index(drop=True)

    print("\nPreprocessing completed!")

    print("Final shape:", df.shape)

    print("\nMissing values after preprocessing:")

    print(df.isnull().sum())

    return df


def save_processed_data(
    df,
    output_path="data/processed/maharashtra_cleaned.csv"
):

    output = Path(output_path)

    output.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    df.to_csv(
        output,
        index=False
    )

    print(
        f"\nProcessed dataset saved: {output}"
    )


if __name__ == "__main__":

    input_path = "data/processed/maharashtra_raw.csv"

    df = pd.read_csv(input_path)

    processed_df = preprocess_data(df)

    save_processed_data(processed_df)

    print("\nSample processed records:")

    print(
        processed_df.head().to_string(index=False)
    )
