# SickleSathi REST API Contract

Base path: `/api`
Format: JSON, ISO-8601 dates (`YYYY-MM-DD` or `YYYY-MM-DDTHH:mm:ssZ`).
Auth header: `Authorization: Bearer <token>` (except `POST /api/auth/login` and `/api/health`).

> Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.
> Illustrative weights. Clinical review required.

## Error Format
```json
{
  "error": "ERROR_CODE",
  "message": "Human readable explanation"
}
```

## Authentication & Consent
- `POST /api/auth/login` — Body: `{ "username", "password", "deviceId?" }` → `{ "token", "username", "name", "role", "village", "phc", "district", "language" }`
- `GET /api/health` — Public health check.
- `POST /api/consents` — Record patient consent flag (`patientId`, `purpose`, `granted`, `grantedAt`). Genetic results (`GENETIC_RESULTS`) and carrier counseling require active consent flags.

## ASHA Endpoints (role: `ASHA`, `ADMIN`, or `DOCTOR` where noted)
- `GET /api/priority-list` — Ranked patients (`RED_FLAG` first, then `HIGH`, `MODERATE`, `LOW`, descending score). Query: `village`, `riskLevel`. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/today-summary` — KPI strip for logged-in ASHA village (`referNow`, `highRisk`, `dueToday`, `visitsThisMonth`). (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients` — Paged patient search/filter (`q`, `district`, `village`, `risk`, `genotype`, `pregnant`, `overdue`, `sort`, `page`, `size`, `scope=MY_VILLAGE|MY_DISTRICT|ALL_DISTRICTS`). Broader ASHA scope reads are audited. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/districts` — District → village aggregate counts (total, redFlags, highRisk, overdue). (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients/{id}` — Patient profile, latest risk snapshot, consent-gated genotype, tasks, referrals, consents, household, vaccinations. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients/{id}/timeline` — Chronological events and risk snapshot history. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients/{id}/schedule` — 12-month visit counts, longest gap, upcoming intervals (follow-up, CBC, vaccines) from `docs/rules.json`. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients/{id}/risk-assessment?lang=en|mr|hi` — 6-part assessment: deterministic rule level/score, fired rules, ML second opinion + comparison status, weather context, and de-identified RAG explanation. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/weather?district=&village=` — Cached Open-Meteo weather context for Vidarbha coordinates with illustrative flags (`HEAT_STRESS`, `COLD_STRESS`, `HIGH_HUMIDITY`, `HIGH_WIND`). (`ASHA`, `ADMIN`, `DOCTOR`)
- `POST /api/patients/{id}/agent/ask` — De-identified patient-grounded Q&A agent backed by `agent_messages`. (`ASHA`, `ADMIN`, `DOCTOR`)
- `GET /api/patients/{id}/agent/messages` — Recent agent Q&A history for a patient. (`ASHA`, `ADMIN`, `DOCTOR`)
- `POST /api/events` — Record clinical event. Recomputes risk, saves `risk_snapshots`, syncs tasks, and auto-creates a `RED_FLAG` referral. (`ASHA`, `ADMIN`)
- `POST /api/sync` — Batch idempotent upload of offline events deduplicated by `clientEventId`. (`ASHA`, `ADMIN`)
- `GET /api/tasks` — List follow-up tasks (`status`, `type`). (`ASHA`, `ADMIN`)
- `PATCH /api/tasks/{id}` — Update task status (`OPEN | DONE | ESCALATED`). (`ASHA`, `ADMIN`)
- `GET /api/referrals` — List referrals (village-scoped for `ASHA`). (`ASHA`, `ADMIN`, `DOCTOR`)
- `POST /api/referrals` — Create a referral. (`ASHA`, `ADMIN`)
- `PATCH /api/referrals/{id}` — Update referral status (`REFERRED | REACHED | ADMITTED | DISCHARGED` + `IN_TRANSIT | COMPLETED` in v3). Auto-escalates past `referralEscalationHours`. (`ASHA`, `ADMIN`)
- `POST /api/counseling/calculate` — Carrier inheritance outcome probabilities (requires `consentPerson1=true` and `consentPerson2=true`, else `403`). (`ASHA`, `ADMIN`)
- `GET /api/households` / `POST /api/households` — Household screening records. (`ASHA`, `ADMIN`)
- `GET /api/patients/{id}/pregnancy` / `PUT /api/patients/{id}/pregnancy` — Pregnancy status and trimester.

## Doctor Endpoints (role: `DOCTOR`)
- `GET /api/doctor/overview` — KPI summary, highest-risk rows, cascading filter options, active rules version.
- `GET /api/doctor/analytics` — Risk by village, 12-week overdue trend, referral completion stats, missed-dose reasons (`forgot` vs `stockout`), pregnant SCD cohort.
- `GET /api/doctor/referrals` — Filtered referrals sorted with escalated cases first.
- `GET /api/doctor/patients` — Paged searchable patient list.
- `GET /api/patients/{id}/handover` — Printable one-page handover summary (90-day timeline, consent-gated genotype, missed doses, tasks, referrals, household).
- `GET /api/rules` — Current active rules config + audit history.
- `PUT /api/rules` — Update rule weights/thresholds (increments version, locks red-flag `"Refer Immediately"` message, writes `audit_logs`).

## ML & RAG Service (Internal, Python FastAPI, port `8000`)
- `GET /health` — Model load status, version, feature count, disclaimer.
- `POST /predict` — Experimental synthetic Random Forest second opinion (`probability`, `label`, `topFeatures`, `inputMode`, `imputedDefaults`, `disclaimer`).
- `POST /rag/explain` — Grounded de-identified guideline explanation (`headline`, `combined_reasoning`, `ml_status_pill`, `why_it_matters`, `citations[]` ≤ 25 words, `plain_steps[]`, `language`, `source_mode`).
- `POST /agent/ask` — De-identified patient-grounded Q&A with validated citations and safety disclaimer.
