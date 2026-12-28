# SickleSathi ML Model Card

> Trained on synthetic data; metrics do not reflect clinical performance.

## Current Shipped Artifact (`ml-service/models/model.joblib`)
- **Origin:** Copied from `backend/models/sicklesathi_model.pkl` (branch `model`, trained in `backend/models/model.ipynb`).
- **Algorithm:** `sklearn.pipeline.Pipeline` (`ColumnTransformer` + `RandomForestClassifier`, 500 trees, `max_depth=20`, `max_features='log2'`, `min_samples_leaf=6`, `min_samples_split=15`, `class_weight='balanced_subsample'`, `random_state=42`).
- **Dataset:** `sicklesathi_synthetic_20000_with_symptoms.csv` (20,000 synthetic rows, 80/20 stratified split).
- **Target:** `crisis_within_72h` (binary; 78.05% negative / 21.95% positive).
- **Notebook Test Metrics (`model.ipynb` cell 45):**
  - Accuracy: `0.8270`
  - Precision: `0.5930`
  - Recall: `0.6754`
  - F1 Score: `0.6315`
  - ROC-AUC: `0.8554`
  - Confusion Matrix: `[[2715, 407], [285, 593]]`
- **Features (19 input → 21 after OHE):**
  - Numeric (18): `temperature_c`, `humidity`, `rainfall_mm`, `aqi`, `pm25`, `weather_change`, `hydration_status`, `pain_score`, `fatigue_level`, `body_temperature_c`, `spo2`, `physical_activity`, `fever_reported`, `infection_symptoms`, `previous_crises_12m`, `previous_hospitalizations`, `treatment_adherence`, `age`
  - Categorical (1): `genotype` (`HbSC`, `HbSS`, `HbS_beta_thal`)

## Intended Use & Limits
- Displayed strictly as an **experimental second opinion** in the ASHA portal.
- **Never** modifies deterministic rule scores, risk levels, red flags, or tasks.
- When called with the 13 ASHA portal fields, uncollected environmental/clinical features fall back to the training medians recorded in `ml-service/models/feature_columns.json` (and are listed in `imputedDefaults`).
- Trained on synthetic data; metrics do not reflect clinical performance.
