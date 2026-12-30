import pandas as pd
from pathlib import Path


INPUT_FILE = Path(
    "data/processed/maharashtra_cleaned.csv"
)

OUTPUT_FILE = Path(
    "data/processed/maharashtra_resolved.csv"
)

EXACT_DUPLICATES_FILE = Path(
    "data/processed/exact_duplicates.csv"
)

AMBIGUOUS_FILE = Path(
    "data/processed/ambiguous_records.csv"
)


def resolve_duplicates():

    df = pd.read_csv(INPUT_FILE)

    keys = [
        "district",
        "Disease",
        "report_date"
    ]

    print("Original records:", len(df))

    # Step 1: Identify and save exact duplicates
    exact_mask = df.duplicated(keep="first")

    exact_duplicates = df[exact_mask].copy()

    exact_duplicates.to_csv(
        EXACT_DUPLICATES_FILE,
        index=False
    )

    df = df.drop_duplicates().copy()

    print(
        "Exact duplicate rows removed:",
        len(exact_duplicates)
    )

    # Step 2: Identify conflicting district-disease-date groups
    duplicate_mask = df.duplicated(
        subset=keys,
        keep=False
    )

    ambiguous_records = df[duplicate_mask].copy()

    ambiguous_records.to_csv(
        AMBIGUOUS_FILE,
        index=False
    )

    # Step 3: Exclude ambiguous groups from initial training data
    resolved_df = df[~duplicate_mask].copy()

    resolved_df = resolved_df.sort_values(
        keys
    ).reset_index(drop=True)

    # Step 4: Save resolved dataset
    resolved_df.to_csv(
        OUTPUT_FILE,
        index=False
    )

    print("\n========== RESOLUTION REPORT ==========")

    print("Original records:", len(pd.read_csv(INPUT_FILE)))
    print("Exact duplicates:", len(exact_duplicates))
    print("Ambiguous records:", len(ambiguous_records))
    print("Resolved records:", len(resolved_df))

    print(
        "Remaining duplicate keys:",
        resolved_df.duplicated(subset=keys).sum()
    )

    print("\nSaved files:")
    print(OUTPUT_FILE)
    print(EXACT_DUPLICATES_FILE)
    print(AMBIGUOUS_FILE)

    print("\nDuplicate resolution completed!")


if __name__ == "__main__":
    resolve_duplicates()