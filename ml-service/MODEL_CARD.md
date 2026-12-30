# SickleSathi ML Model Card (`2.0.0-synthetic-calibrated`)

> **Experimental, trained on synthetic data.** Metrics below do **NOT** reflect real-world clinical performance. This model is strictly a read-only second opinion and **never** overrides deterministic rules or red flags.

## Training Summary
- **Generated:** `2026-12-30 13:17 UTC`
- **Dataset:** `ml-service/data/scd_latent_risk_20000.csv` (20000 rows, 4437 positive / 22.18%), generated from a documented latent-risk stochastic process with unobserved frailty, correlated features, and 5% label noise. See [`data/GENERATOR.md`](data/GENERATOR.md).
- **Splits:** Stratified 60% train (`12000`) / 20% validation (`4000`) / 20% held-out test (`4000`).
- **Selected Algorithm:** `logistic_regression` (tuned via `RandomizedSearchCV`, calibrated with `isotonic`).
- **Best Hyperparameters:** `{"C": 0.2}`
- **Chosen Decision Threshold (Validation, max recall at precision >= 0.45):** `0.35` (val precision `0.4638`, val recall `0.1804`).

## 5-Fold Stratified CV Comparison (Train Set)
| Model | Mean ROC-AUC | Std |
| --- | --- | --- |
| Logistic Regression | `0.6342` | `0.015` |
| Random Forest | `0.6235` | `0.0083` |
| Gradient Boosting | `0.6303` | `0.0138` |

## Held-Out Test Metrics (Calibrated, 95% Bootstrap CI)
| Metric | Value | 95% CI |
| --- | --- | --- |
| Accuracy | `0.7712` | `[0.7582, 0.784]` |
| Precision | `0.4591` | `[0.4061, 0.5088]` |
| Recall | `0.177` | `[0.1512, 0.2014]` |
| F1 Score | `0.2555` | `[0.2209, 0.286]` |
| ROC-AUC | `0.6471` | `[0.6262, 0.6676]` |
| PR-AUC | `0.3327` | `[0.3067, 0.357]` |
| Brier Score | `0.1643` | `[0.1573, 0.171]` |

- **Confusion Matrix `[[TN, FP], [FN, TP]]`:** `[[2928, 185], [730, 157]]`
- **Calibration Plot:** [`models/calibration_plot.svg`](models/calibration_plot.svg)

## Explainability & Limitations
- When `shap` is installed, `POST /predict` computes per-patient `shap.TreeExplainer` values; in environments without `shap` (such as this runtime), it explicitly falls back to global feature importances / linear coefficients (`explanationSource: "global_feature_importance_fallback"`).
- Trained strictly on synthetic assumptions — **never** use for clinical diagnosis, prescriptions, or real emergency decisions.
