
import pandas as pd
from pathlib import Path

from src.models.prediction_engine import DiseasePredictionEngine

DATA_FILE = Path("data/processed/maharashtra_features.csv")


class DiseasePredictionService:

    def __init__(self):
        self.engine = DiseasePredictionEngine()
        self.data = pd.read_csv(DATA_FILE)

        self.data["report_date"] = pd.to_datetime(
            self.data["report_date"]
        )

        print("Prediction service initialized!")

    def predict_district_disease(self, district, disease):

        filtered = self.data[
            (self.data["district"].str.lower() == district.lower()) &
            (self.data["Disease"].str.lower() == disease.lower())
        ].copy()

        if filtered.empty:
            raise ValueError(
                "No historical records found for this district and disease."
            )

        # Select latest historical observation
        latest = filtered.sort_values(
            "report_date"
        ).iloc[-1]

        features = {
            "district": latest["district"],
            "Disease": latest["Disease"],
            "cases_current": latest["cases_current"],
            "cases_previous": latest["cases_previous"],
            "cases_lag_2": latest["cases_lag_2"],
            "days_since_previous_report": latest[
                "days_since_previous_report"
            ],
            "cases_rolling_mean_3": latest[
                "cases_rolling_mean_3"
            ],
            "month_sin": latest["month_sin"],
            "month_cos": latest["month_cos"],
            "preci": latest["preci"],
            "LAI": latest["LAI"],
            "Temp": latest["Temp"],
            "Deaths_missing": latest["Deaths_missing"],
            "preci_missing": latest["preci_missing"],
            "LAI_missing": latest["LAI_missing"],
            "Temp_missing": latest["Temp_missing"]
        }

        prediction = self.engine.predict(features)

        return {
            "district": district,
            "disease": disease,
            "latest_historical_report_date": (
                latest["report_date"].strftime("%Y-%m-%d")
            ),
            "latest_reported_cases": int(
                latest["cases_current"]
            ),
            "prediction": prediction["predicted_next_cases"],
            "forecast_type": "Next observed report",
            "data_type": "Historical dataset"
        }


if __name__ == "__main__":

    service = DiseasePredictionService()

    result = service.predict_district_disease(
        district="Nagpur",
        disease="Dengue"
    )

    print("\n========== AUTOMATIC DISTRICT PREDICTION ==========")
    print(result)
