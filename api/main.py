
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import pandas as pd

from src.models.prediction_service import DiseasePredictionService

app = FastAPI(
    title="SickleSathi Disease Forecasting API",
    description="District-wise disease forecasting",
    version="2.1.0"
)

service = DiseasePredictionService()


class PredictionRequest(BaseModel):
    district: str
    disease: str


@app.get("/")
def home():
    return {
        "message": "SickleSathi Disease Forecasting API",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": True
    }


@app.get("/districts")
def get_districts():
    districts = sorted(
        service.data["district"].dropna().unique().tolist()
    )
    return {
        "success": True,
        "total_districts": len(districts),
        "districts": districts
    }


@app.get("/diseases")
def get_diseases(district: str = None):
    data = service.data

    if district:
        data = data[
            data["district"].str.lower() == district.lower()
        ]

        if data.empty:
            raise HTTPException(
                status_code=404,
                detail=f"District '{district}' not found"
            )

    diseases = sorted(
        data["Disease"].dropna().unique().tolist()
    )

    return {
        "success": True,
        "total_diseases": len(diseases),
        "diseases": diseases
    }


@app.post("/predict")
def predict_disease(request: PredictionRequest):
    try:
        result = service.predict_district_disease(
            district=request.district,
            disease=request.disease
        )

        return {
            "success": True,
            "prediction": result
        }

    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))


@app.get("/dashboard")
def get_dashboard():
    data = service.data.copy()

    # Sort historical records
    data["report_date"] = pd.to_datetime(data["report_date"])
    data = data.sort_values("report_date")

    # Latest record for every district-disease combination
    latest_records = (
        data.groupby(["district", "Disease"], group_keys=False)
        .tail(1)
        .copy()
    )

    # Dashboard summary
    total_cases = int(latest_records["Cases"].sum())
    total_districts = int(data["district"].nunique())
    total_diseases = int(data["Disease"].nunique())

    # Count combinations where latest cases increased
    increasing_trends = 0

    for _, group in data.groupby(["district", "Disease"]):
        group = group.sort_values("report_date")

        if len(group) >= 2:
            previous_cases = group.iloc[-2]["Cases"]
            latest_cases = group.iloc[-1]["Cases"]

            if latest_cases > previous_cases:
                increasing_trends += 1

    # Generate predictions for each available combination
    prediction_rows = []

    for _, record in latest_records.iterrows():
        district = record["district"]
        disease = record["Disease"]

        try:
            result = service.predict_district_disease(
                district=district,
                disease=disease
            )

            prediction_rows.append({
                "district": district,
                "disease": disease,
                "current_cases": int(record["Cases"]),
                "forecast_cases": result["prediction"],
                "latest_report_date": str(
                    record["report_date"].date()
                )
            })

        except ValueError:
            continue

    return {
        "success": True,
        "data_type": "Historical dataset",
        "summary": {
            "total_reported_cases": total_cases,
            "districts_monitored": total_districts,
            "diseases_monitored": total_diseases,
            "increasing_trends": increasing_trends
        },
        "district_predictions": prediction_rows
    }

