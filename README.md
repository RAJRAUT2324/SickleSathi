# SickleSathi AI – District-Wise Disease Forecasting

An AI-powered disease forecasting system that analyzes historical district-level disease records and predicts the expected cases in the next observed report. The project aims to support disease monitoring and data-driven public health planning across Maharashtra.

## Project Overview

SickleSathi AI uses Machine Learning to analyze historical disease records and generate district-wise disease case predictions.

The system provides:
- District-wise disease forecasting.
- Historical reported case analysis.
- Disease and district monitoring.
- Increasing disease trend analysis.
- Interactive dashboard-ready API.
- Automatic predictions using district and disease selection.

## Key Features

### 1. Maharashtra Disease Intelligence Dashboard

The dashboard provides:

- Total reported cases.
- Number of districts monitored.
- Number of diseases monitored.
- Increasing historical trends.
- District-wise current cases and forecast estimates.

### 2. District-Wise Disease Prediction

Users can select a district and disease to receive a prediction.

Example:

| Field | Result |
|---|---|
| District | Nagpur |
| Disease | Dengue |
| Latest historical cases | 23 |
| Predicted next reported cases | 3 |
| Latest report date | 28 August 2019 |

### 3. Machine Learning Pipeline

- Data collection and preprocessing.
- Missing-value handling.
- Duplicate record resolution.
- Feature engineering.
- Historical case analysis.
- Random Forest Regression.
- Model evaluation.
- Prediction service and REST API.

## Technology Stack

**Machine Learning**
- Python
- Pandas
- NumPy
- Scikit-learn
- Random Forest Regression
- Joblib

**Backend**
- FastAPI
- Uvicorn
- Pydantic

**Frontend**
- React
- JavaScript
- Tailwind CSS
- Recharts

## Dataset

The project uses the historical EpiClim dataset.

- Geographic coverage: Maharashtra, India.
- Historical period: 2009–2022.
- Districts: 33.
- Diseases: 9.
- Original records include disease cases, deaths, dates, and environmental variables such as temperature, precipitation, and leaf area index.

Dataset source: https://zenodo.org/records/14580510

## Model Information

The project uses a Random Forest Regression model trained on historical disease reporting records.

The model uses features such as:

- Current reported cases.
- Previous reported cases.
- Lagged case counts.
- Rolling average of cases.
- Days since previous report.
- Month-related seasonal features.
- District and disease categories.
- Environmental variables.

The model predicts the expected case count for the **next observed report**, not a fixed 7-day or 30-day period.

## Project Structure

```text
SickleSathi-Disease-Forecasting/
│
├── api/
│   └── main.py
│
├── src/
│   ├── data/
│   │   ├── load_data.py
│   │   └── preprocessing.py
│   │
│   ├── features/
│   │   ├── feature_engineering.py
│   │   └── prepare_training_data.py
│   │
│   └── models/
│       ├── train_disease_model.py
│       ├── prediction_engine.py
│       └── prediction_service.py
│
├── data/
│   ├── raw/
│   └── processed/
│
├── artifacts/
│   ├── models/
│   └── metrics/
│
├── requirements.txt
└── README.md
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd SickleSathi-Disease-Forecasting
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
venv\Scripts\Activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Start the FastAPI backend

```bash
python -m uvicorn api.main:app --reload
```

### 5. Open API documentation

Visit:

http://127.0.0.1:8000/docs

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API status |
| GET | `/health` | Health check |
| GET | `/districts` | Get available districts |
| GET | `/diseases` | Get available diseases |
| GET | `/diseases?district=Nagpur` | Get diseases in a district |
| GET | `/dashboard` | Get dashboard statistics and predictions |
| POST | `/predict` | Predict disease cases |

### Prediction API Example

**POST** `/predict`

Request:

```json
{
  "district": "Nagpur",
  "disease": "Dengue"
}
```

Example response:

```json
{
  "success": true,
  "prediction": {
    "district": "Nagpur",
    "disease": "Dengue",
    "latest_historical_report_date": "2019-08-28",
    "latest_reported_cases": 23,
    "prediction": 3,
    "forecast_type": "Next observed report",
    "data_type": "Historical dataset"
  }
}
```

### Dashboard API

**GET** `/dashboard`

Returns:

- Total reported cases.
- District count.
- Disease count.
- Increasing historical trends.
- District-wise prediction records.

## Model Evaluation

The selected log-transformed Random Forest model achieved the following test metrics:

| Metric | Result |
|---|---:|
| MAE | 25.025 |
| RMSE | 54.484 |

These metrics are calculated on the historical test split. Large outbreak spikes can be underpredicted, so the forecasts should be interpreted cautiously.

## Important Limitations

- The model is trained on historical data from 2009–2022.
- Predictions are not live 2026 disease statistics.
- The forecast represents the next observed reporting event, not a guaranteed time period.
- Historical reporting intervals are irregular.
- Predictions are estimates, not confirmed patient counts.
- The system is a research and demonstration project, not a clinical diagnostic or public health decision-making tool.

## Future Improvements

- Integration of updated government disease surveillance data.
- More reliable outbreak forecasting.
- Interactive Maharashtra district map.
- District-wise disease trend visualization.
- Improved forecasting for large outbreak spikes.
- Automated data updates.
- Role-based reporting and monitoring.

## Project Goal

To develop an AI-powered district-level disease intelligence platform that can analyze historical disease patterns, forecast future reported cases, and make disease information easier to understand through an interactive dashboard.

---

**SickleSathi AI – Making Disease Data More Understandable Through Machine Learning.**