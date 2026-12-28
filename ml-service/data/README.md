# ML Training Data Directory

Place CSV training files for `ml-service/train.py` in this folder.

## Included Baseline File
- `sicklesathi_synthetic_20000_with_symptoms.csv` — copied from `backend/models/` (20,000 synthetic records).

## Where Additional Data May Be Placed
1. **SynthMD generator output** — formatted to match the required columns below.
2. **Other public datasets** — ONLY after verifying the dataset license permits research/commercial reuse and confirming column fit and synthetic/de-identified status.

## Required Columns for `train.py`
`temperature_c`, `humidity`, `rainfall_mm`, `aqi`, `pm25`, `weather_change`, `hydration_status`, `pain_score`, `fatigue_level`, `body_temperature_c`, `spo2`, `physical_activity`, `fever_reported`, `infection_symptoms`, `previous_crises_12m`, `previous_hospitalizations`, `treatment_adherence`, `age`, `genotype`, `crisis_within_72h`.

## Governance Rule (Mandatory)
**Real patient data must NEVER be added to this directory without documented institutional ethics committee approval, formal de-identification, and explicit data-use authorization.**
