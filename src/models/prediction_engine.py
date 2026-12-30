
import joblib
import pandas as pd

from pathlib import Path

MODEL_PATH = Path(
    "artifacts/models/disease_random_forest_log.joblib"
)

FEATURE_COLUMNS = [
    "cases_current",
    "cases_previous",
    "cases_lag_2",
    "days_since_previous_report",
    "cases_rolling_mean_3",
    "month_sin",
    "month_cos",
    "preci",
    "LAI",
    "Temp",
    "Deaths_missing",
    "preci_missing",
    "LAI_missing",
    "Temp_missing",
    "district",
    "Disease"
]


class DiseasePredictionEngine:

    def __init__(self):

        if not MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Model not found: {MODEL_PATH}"
            )

        self.model = joblib.load(MODEL_PATH)

        print("Disease prediction model loaded successfully!")

    def predict(self, input_data):

        data = pd.DataFrame([input_data])

        missing_columns = [
            col for col in FEATURE_COLUMNS
            if col not in data.columns
        ]

        if missing_columns:
            raise ValueError(
                f"Missing features: {missing_columns}"
            )

        data = data[FEATURE_COLUMNS]

        prediction = self.model.predict(data)[0]

        prediction = max(0, round(float(prediction)))

        return {
            "district": input_data["district"],
            "disease": input_data["Disease"],
            "predicted_next_cases": prediction,
            "forecast_type": "Next observed report"
        }


if __name__ == "__main__":

    engine = DiseasePredictionEngine()

    sample = {
        "district": "Nagpur",
        "Disease": "Dengue",
        "cases_current": 25,
        "cases_previous": 18,
        "cases_lag_2": 12,
        "days_since_previous_report": 15,
        "cases_rolling_mean_3": 18.33,
        "month_sin": 0.5,
        "month_cos": 0.866,
        "preci": 120,
        "LAI": 2.5,
        "Temp": 30,
        "Deaths_missing": 0,
        "preci_missing": 0,
        "LAI_missing": 0,
        "Temp_missing": 0
    }

    result = engine.predict(sample)

    print("\n========== PREDICTION RESULT ==========")
    print(result)
