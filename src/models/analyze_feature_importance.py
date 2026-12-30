import joblib
import pandas as pd
from pathlib import Path

MODEL_FILE = Path(
    "artifacts/models/disease_random_forest_log.joblib"
)

OUTPUT_FILE = Path(
    "artifacts/metrics/feature_importance.csv"
)


def analyze_feature_importance():

    model = joblib.load(MODEL_FILE)

    # Access actual pipeline steps
    preprocessor = model.named_steps["preprocessing"]
    random_forest = model.named_steps["regressor"]

    # Get transformed feature names
    feature_names = preprocessor.get_feature_names_out()

    # Get Random Forest importance
    importance = random_forest.feature_importances_

    results = pd.DataFrame({
        "feature": feature_names,
        "importance": importance
    })

    results = results.sort_values(
        by="importance",
        ascending=False
    )

    print("\n========== TOP 20 FEATURE IMPORTANCE ==========")

    print(
        results.head(20).to_string(index=False)
    )

    results.to_csv(OUTPUT_FILE, index=False)

    print("\nSaved:", OUTPUT_FILE)


if __name__ == "__main__":
    analyze_feature_importance()