# SickleSathi v3 — Limitations & Clinical Safety Boundaries

> **Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.**

## 1. Synthetic Data Only
- All 160+ seeded patients (150 across Wardha, Nagpur rural, Gadchiroli, Chandrapur + Amravati/Melghat cohort), households, events, alerts, facilities, inventory counts, phone numbers, and village-centroid GeoJSON coordinates are **synthetic and illustrative**.
- Do not place real patient identifiers (PII/PHI) in this repository or `ml-service/data/` without formal ethics approval.

## 2. Clinical Rules & Thresholds Pending Review
- Every clinical threshold and weight in [`docs/rules.json`](docs/rules.json) carries `"reviewStatus": "pending clinical review"`.
- Pregnancy BP (`>= 140/90 mmHg`), WHO child MUAC bands (`SAM < 11.5 cm`, `MAM 11.5 to < 12.5 cm`, `NORMAL >= 12.5 cm` for 6–59 months), outbreak clustering (`>= 3` similar cases within `48h` and `10 km`), and weather flags are illustrative and require clinician validation before any real-world deployment.
- Red flags always override scores and ML predictions with `"Refer Immediately"`, including offline.

## 3. Experimental ML Model (Sickle Cell Only)
- The Random Forest model in `ml-service/` was trained on 20,000 synthetic rows. Its metrics do **not** reflect clinical performance.
- It is strictly a read-only second opinion for **sickle cell** pathways only. Maternal, child-nutrition, snakebite, and fever/outbreak pathways use deterministic rules only.
- When `shap` is installed in the Python runtime, `POST /predict` computes real `shap.TreeExplainer` values (`explanationSource: "shap_tree_explainer"`). When `shap` is not installed (such as this sandbox Python runtime), it explicitly falls back to global feature importances (`explanationSource: "global_feature_importance_fallback"`) and clearly states they are **not per-patient SHAP**.

## 4. Illustrative Rates, Exports, and Alerts
- **Incentive amounts** in `incentive_rates` and `asha_incentives` are illustrative placeholder demo values, **not** official government payment schedules.
- **CSV exports** (`GET /api/exports/csv`) produce generic **HMIS-style illustrative** tables, **not** official HMIS, RCH, or NSCAEM templates.
- **Outbreak markers** are labeled `"Surveillance signal, not a confirmed outbreak"`.
- **SMS dispatch** defaults to a simulated outbox (`sms_outbox`, `SMS_PROVIDER=simulated`) and `sms:` deep links on the ASHA device (max 160 chars, no patient names or PII). Twilio/MSG91 providers can be plugged in via environment variables.
- **Dialect audio scripts (Gondi, Korku)** deliberately display `"Audio script pending verified translation"` with zero invented text.
- **Tele-consult advice** is labeled `"Doctor advice (demo, not a legal prescription)"`.

## 5. Known Technical Gaps
- **Leaflet tiles:** Admin surveillance renders cluster cards + coordinates without requiring external map tile CDNs (offline-safe in restricted environments). A live Leaflet tile layer can be enabled when a map tile source is approved.
- **Camera QR scanning:** Aarogya Pass uses real WebCrypto PBKDF2 + AES-GCM (256-bit) encrypt/decrypt via a pasted token string; camera scanning requires installing a QR library (`qrcode` / `html5-qrcode`) in an online environment.
- **SHAP runtime install:** `shap>=0.45.0` is listed in `ml-service/requirements.txt`; install it when building the ML container/venv to enable per-patient `TreeExplainer` values.
