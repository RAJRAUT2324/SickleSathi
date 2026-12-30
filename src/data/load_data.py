import pandas as pd
from pathlib import Path


REQUIRED_COLUMNS = [
    "state_ut",
    "district",
    "Disease",
    "Cases",
    "Deaths",
    "day",
    "mon",
    "year",
    "Latitude",
    "Longitude",
    "preci",
    "LAI",
    "Temp"
]


def load_csv(file_path):

    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(
            f"Dataset not found: {path}"
        )

    df = pd.read_csv(path)

    if df.empty:
        raise ValueError("Dataset is empty")

    missing = [
        col for col in REQUIRED_COLUMNS
        if col not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Missing columns: {missing}"
        )

    print("Dataset loaded successfully!")
    print("Shape:", df.shape)

    return df


def filter_maharashtra(df):

    mh_df = df[
        df["state_ut"]
        .astype(str)
        .str.strip()
        .str.lower()
        == "maharashtra"
    ].copy()

    if mh_df.empty:
        raise ValueError(
            "No Maharashtra records found"
        )

    print("\nMaharashtra filtering completed")
    print("Records:", len(mh_df))
    print(
        "Districts:",
        mh_df["district"].nunique()
    )
    print(
        "Diseases:",
        mh_df["Disease"].nunique()
    )

    return mh_df


def dataset_summary(df):

    print("\nDATASET SUMMARY")
    print("-" * 40)

    print("Total records:", len(df))

    print("\nDisease counts:")
    print(df["Disease"].value_counts())

    print("\nDistrict counts:")
    print(df["district"].value_counts())

    print("\nMissing values:")
    print(df.isnull().sum())

    print("\nDuplicate records:", df.duplicated().sum())


if __name__ == "__main__":

    df = load_csv("data/raw/Final_data.csv")

    mh_df = filter_maharashtra(df)

    dataset_summary(mh_df)

    Path("data/processed").mkdir(
        parents=True,
        exist_ok=True
    )

    mh_df.to_csv(
        "data/processed/maharashtra_raw.csv",
        index=False
    )

    print("\nMaharashtra dataset saved successfully!")