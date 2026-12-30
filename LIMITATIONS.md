# SickleSathi v3 — Limitations & Clinical Safety Boundaries

> **Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.**

## 1. Synthetic Data Only
- All 160+ seeded patients (150 across Wardha, Nagpur rural, Gadchiroli, Chandrapur + Amravati cohort), households, events, alerts, facilities, inventory counts, phone numbers, and village-centroid GeoJSON coordinates are **synthetic and illustrative**.
- Do not place real patient identifiers (PII/PHI) in this repository or `ml-service/data/` without formal ethics approval.

## 2. Clinical Rules & Thresholds Pending Review
- Every clinical threshold and weight in [`docs/rules.json`](docs/rules.json) carries `"reviewStatus": "pending clinical review"`.
- All Sickle Cell Disease (SCD) rules, symptom weights, red flags, and operational intervals (CBC, vaccine, overdue visit, weather flags) are illustrative and require clinician validation before any real-world deployment.
- Red flags always override scores and ML predictions with `"Refer Immediately"`, including offline.

## 3. Experimental ML Model (Sickle Cell Only)
- The Random Forest model in `ml-service/` was trained on 20,000 synthetic rows. Its metrics do **not** reflect clinical performance.
- It is strictly a read-only second opinion for **sickle cell** crisis risk only. Deterministic SCD rules always take precedence.
- When `shap` is installed in the Python runtime, `POST /predict` computes real `shap.TreeExplainer` values (`explanationSource: "shap_tree_explainer"`). When `shap` is not installed (such as this sandbox Python runtime), it explicitly falls back to global feature importances (`explanationSource: "global_feature_importance_fallback"`) and clearly states they are **not per-patient SHAP**.

## 4. Illustrative Rates, Exports, and Alerts
- **Incentive amounts** in `incentive_rates` and `asha_incentives` are illustrative placeholder demo values, **not** official government payment schedules.
- **CSV exports** (`GET /api/exports/csv`) produce generic **HMIS-style illustrative** tables, **not** official HMIS, RCH, or NSCAEM templates.
- **SMS dispatch** defaults to a simulated outbox (`sms_outbox`, `SMS_PROVIDER=simulated`) and `sms:` deep links on the ASHA device (max 160 chars, no patient names or PII). Twilio/MSG91 providers can be plugged in via environment variables.
- **Dialect audio scripts (Gondi, Korku)** deliberately display `"Audio script pending verified translation"` with zero invented text.
- **Tele-consult advice** is labeled `"Doctor advice (demo, not a legal prescription)"`.

## 5. Known Technical Gaps
- **Leaflet tiles:** Admin surveillance renders cluster cards + coordinates without requiring external map tile CDNs (offline-safe in restricted environments). A live Leaflet tile layer can be enabled when a map tile source is approved.
- **Camera QR scanning:** Aarogya Pass uses real WebCrypto PBKDF2 + AES-GCM (256-bit) encrypt/decrypt via a pasted token string; camera scanning requires installing a QR library (`qrcode` / `html5-qrcode`) in an online environment.
- **SHAP runtime install:** `shap>=0.45.0` is listed in `ml-service/requirements.txt`; install it when building the ML container/venv to enable per-patient `TreeExplainer` values.
- **STT evaluation pending recordings:** `scripts/stt_eval/` is ready with 20 Marathi + 10 Hindi sentences and `evaluate_stt.py`, but audio recordings have not yet been supplied; see `docs/VOICE_EVAL.md`.
- **Calibrated ML model (`2.0.0-synthetic-calibrated`):** Trained on regenerated latent-risk synthetic data (`ml-service/data/scd_latent_risk_20000.csv`); `model.joblib` is gitignored and built locally by `python ml-service/train.py`. Metrics are **NOT** clinical performance.
- **Monitoring agent email alerts:** Default to `ALERT_DRY_RUN=true` (outbox logged to `notifications` and `audit_logs`); set SMTP env vars (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM`) and `ALERT_DRY_RUN=false` to send real email.
