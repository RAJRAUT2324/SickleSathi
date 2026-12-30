# Synthetic SCD Dataset Generator (`scd_latent_risk_20000.csv`)

> **Disclaimer:** Relationships below are **illustrative assumptions inspired by published sickle cell disease literature**, **NOT** real patient data or clinically validated outcomes.

## Why Regenerated (Leakage Audit of v1 CSV)
The original `sicklesathi_synthetic_20000_with_symptoms.csv` had:
1. Strong direct synthetic correlations with `aqi`/`pm25` (`r ≈ +0.33`), `pain_score` (`r ≈ +0.30`), and `fatigue_level` (`r ≈ +0.27`), plus post-hoc text columns (`symptoms`, `problem_arises`).
2. No documented latent-risk process, no unobserved shock/frailty, and no label noise.
3. Prior notebook evaluation used a single 80/20 split without validation/test separation, calibration, Brier score, PR-AUC, or confidence intervals.

## v2 Latent-Risk Process (`generate_synthetic_data.py`, seed `20261230`)
- **Rows:** `20,000` synthetic records keeping the same 19 input features for API compatibility.
- **Unobserved variables (NOT exported):**
  - Patient frailty `U ~ N(0, 0.85^2)`
  - Seasonal regime (summer / monsoon / winter, Vidarbha-like distributions)
  - Acute unobserved shock `eps ~ N(0, 1.15^2)`
- **Correlated feature groups:**
  - Environment: `(temperature_c, humidity, rainfall_mm)` by season; `aqi ≈ 1.95 * pm25 + noise`.
  - History: `previous_crises_12m ~ Poisson(exp(...))`; `previous_hospitalizations ~ Binomial(previous_crises_12m, 0.42)`.
  - Symptoms: noisy measurements (`pain_score`, `fatigue_level`, `spo2`, `fever_reported`, `body_temperature_c`, `infection_symptoms`, `hydration_status`) driven by `latent_acute` plus independent Gaussian/logistic noise.
- **Target `crisis_within_72h`:**
  - Sampled stochastically as `Bernoulli(sigmoid(true_logit))` where `true_logit` includes the unobserved shock `eps`.
  - **5% label flip noise** simulates missed reporting and mild self-resolved episodes.
  - Strictly **independent** of `docs/rules.json` thresholds — never a deterministic rule mirror.
- **Class imbalance:** Approximately ~18–22% positive (reported exactly in `MODEL_CARD.md` after generation).
