
import pandas as pd

df = pd.read_csv(
    "data/processed/maharashtra_cleaned.csv"
)

keys = [
    "district",
    "Disease",
    "report_date"
]

duplicates = df[
    df.duplicated(
        subset=keys,
        keep=False
    )
].sort_values(keys)

print("Total duplicate rows:", len(duplicates))

print("\nDuplicate groups:")
print(
    duplicates.groupby(keys).size()
    .sort_values(ascending=False)
    .head(20)
)

print("\nSample duplicate records:")
print(duplicates.head(20).to_string(index=False))

duplicates.to_csv(
    "data/processed/duplicate_records.csv",
    index=False
)

import pandas as pd

df = pd.read_csv(
    "data/processed/maharashtra_cleaned.csv"
)

keys = ["district", "Disease", "report_date"]

# 1. Count exact duplicate rows across all columns
exact_duplicates = df.duplicated(keep="first")

print("Original rows:", len(df))
print("Exact duplicate rows:", exact_duplicates.sum())

# Remove only exact copies
df_unique = df.drop_duplicates().copy()

print("Rows after exact duplicate removal:", len(df_unique))

# 2. Check remaining duplicate groups
remaining = df_unique[
    df_unique.duplicated(subset=keys, keep=False)
].sort_values(keys)

print("\nRemaining duplicate rows:", len(remaining))

# 3. Inspect cases and deaths within each group
if not remaining.empty:
    summary = (
        remaining.groupby(keys)
        .agg(
            records=("Cases", "size"),
            cases_values=("Cases", lambda x: list(x)),
            unique_cases=("Cases", "nunique"),
            deaths_values=("Deaths", lambda x: list(x)),
            unique_deaths=("Deaths", "nunique")
        )
        .reset_index()
    )

    print("\nRemaining duplicate group summary:")
    print(summary.to_string(index=False))

    summary.to_csv(
        "data/processed/duplicate_group_audit.csv",
        index=False
    )

# 4. Save cleaned exact-duplicate-free dataset
df_unique.to_csv(
    "data/processed/maharashtra_deduplicated.csv",
    index=False
)

print("\nDeduplicated dataset saved successfully.")