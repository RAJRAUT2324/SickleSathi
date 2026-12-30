# SickleSathi REST API Contract (v3)

Base path: `/api`
Format: JSON, ISO-8601 dates.
Auth header: `Authorization: Bearer <token>` (optional `X-Device-Id: <deviceId>` for revocation checks).
Error format: `{ "error": "ERROR_CODE", "message": "Human readable explanation" }`

> Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription.

## Auth, Profile, Consents & Devices
- `POST /api/auth/login` — Login for `ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`.
- `GET /api/health` — Public health check.
- `GET /api/me` & `PUT /api/me` — Authenticated user profile & monthly summary; `requestedVillage`/`requestedPhc` saved as pending admin approval. Audited.
- `POST /api/me/password` — Change password with current-password check. Audited.
- `POST /api/consents` — Record consent flag (`GENETIC_RESULTS`, `CARE_TRACKING`, `CARRIER_COUNSELING`).
- `GET /api/auth/devices` (`ADMIN`) — List ASHA device sessions.
- `POST /api/auth/revoke-device` (`ADMIN`) — Revoke a device session (`401 DEVICE_REVOKED` on next call with `X-Device-Id`).

## ASHA & Multi-Pathway Endpoints
- `GET /api/mission-list` (`ASHA`, `DOCTOR`, `ADMIN`) — Up to `rules.missionListSize` (5) prioritized visits.
- `GET /api/priority-list` (`ASHA`, `DOCTOR`, `ADMIN`) — Ranked patients (`RED_FLAG` first).
- `GET /api/today-summary` (`ASHA`, `DOCTOR`, `ADMIN`) — Village KPI strip.
- `GET /api/patients` / `GET /api/districts` — Paged search/filter with audited scope switching.
- `POST /api/patients` (`ADMIN`, `DOCTOR`, `ASHA`) — Register a new patient directly in MongoDB (`patients`, `consents` for required `CARE_TRACKING` and optional `GENETIC_RESULTS`, optional new `households` record, initial risk snapshot & tasks via `EventService`, and `audit_logs` entry). `ASHA` is limited to her own village (`source="ASHA_ENTRY"`, otherwise `"ADMIN_ENTRY"`). Rejects 12-digit Aadhaar-like numbers in any field (`400 AADHAAR_NOT_ALLOWED`). Auto-generates `provisionalId` when blank.
- `GET /api/users/asha?village=` (`ADMIN`, `DOCTOR`, `ASHA`) — List ASHA accounts optionally filtered by village for assignment dropdowns.
- `POST /api/patients/check-duplicate` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Devanagari-to-Latin fuzzy duplicate check (village + age ±1).
- `GET /api/patients/{id}` / `/timeline` / `/schedule` / `/risk-assessment?lang=en|mr|hi`
- `GET /api/patients/{id}/pass` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Aarogya Pass payload (genotype included ONLY with `GENETIC_RESULTS` consent).
- `GET /api/patients/{id}/preconsult` (`DOCTOR`, `PHC_NURSE`, `ADMIN`) — 5-second pre-consult card.
- `POST /api/patients/{id}/agent/ask` & `GET /api/patients/{id}/agent/messages` — De-identified RAG Q&A agent.
- `POST /api/voice/extract` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Deterministic `en`/`mr`/`hi` keyword field extractor.
- `GET /api/weather?district=&village=` — Cached Open-Meteo Vidarbha weather context.
- `POST /api/events` & `POST /api/sync` — Append-only idempotent event ingestion (`clientEventId`).
- `POST /api/sync/push` & `GET /api/sync/pull?since=ISO` — Batch events + versioned patient field-level merge (`sync_conflicts` created on critical fields `genotype`, `isPregnant`, `consent`).
- `GET /api/sync/conflicts` & `PATCH /api/sync/conflicts/{id}/resolve` (`PHC_NURSE`, `DOCTOR`, `ADMIN`).
- `GET /api/tasks`, `PATCH /api/tasks/{id}`, `GET/POST /api/referrals`, `PATCH /api/referrals/{id}`, `GET/POST /api/households`, `GET/PUT /api/patients/{id}/pregnancy` (boolean SCD context flag only), `POST /api/counseling/calculate`.
- `POST /api/patients/{id}/visits` (`DOCTOR` only) — Records `DOCTOR_VISIT` event (`CLINIC_VISIT` | `TELECONSULT`), updates `lastVisitDate`, and creates ASHA follow-up task when `nextFollowUpDate` is supplied.
- `GET /api/patients/{id}/visits` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Returns both doctor and ASHA visits together.

## Alerts, Monitoring Agent, Inventory, Routing & Tele-Consults
- `GET /api/alert-logs` (`DOCTOR`, `ADMIN`, `PHC_NURSE`) — De-identified monitoring-agent email delivery log (`DRY_RUN_LOGGED` / `SENT` / `FAILED`).
- `GET /api/notifications/me` (authenticated; scoped for `ASHA`) — User notification list.
- `POST /api/alert-logs/run-once` (`DOCTOR`, `ADMIN`) — Trigger one monitoring scan manually.
- `PATCH /api/alert-logs/{id}/acknowledge` (authenticated) — Acknowledge an alert log entry.
- `GET /api/alerts` (`PHC_NURSE`, `DOCTOR`, `ADMIN`) — Sorted by severity then rule score.
- `POST /api/alerts` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Creates alert + simulated SMS outbox entry when `channel=SMS_FALLBACK`.
- `PATCH /api/alerts/{id}/acknowledge` (`PHC_NURSE`, `DOCTOR`, `ADMIN`) — Mark `ACKNOWLEDGED` or `RESOLVED`.
- `GET /api/inventory` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Facility stock with `lowStock` flag (used by PHC Nurse workspace & Smart Routing; Admin Supplies page and forecast preview removed).
- `PATCH /api/inventory/{id}` (`PHC_NURSE`, `DOCTOR`, `ADMIN`) — Update quantity (audited).
- `GET /api/inventory/route?item=&lat=&lng=` (`ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN`) — Ranks facilities with stock `> 0` by distance from 2dsphere coordinates.
- `GET /api/tele-consults`, `POST /api/tele-consults` (`<= 1 MB` per image ref), `PATCH /api/tele-consults/{id}/review` (`DOCTOR`).

## Incentives, Exports & Doctor Portal
- `GET /api/incentives`, `GET /api/incentives/rates`, `PATCH /api/incentives/{id}/approve` (`ADMIN`).
- `GET /api/exports/csv?type=patients|referrals|alerts|inventory` (`ADMIN`, `DOCTOR`) — Generic HMIS-style illustrative CSV.
- `GET /api/doctor/overview`, `/doctor/analytics`, `/doctor/referrals`, `/doctor/patients`, `/patients/{id}/handover`, `GET/PUT /api/rules` (`DOCTOR`).

## ML & RAG Service (FastAPI, port `8000`)
- `GET /health`
- `POST /predict` — Returns `probability`, `label`, `topFeatures`, `explanationSource` (`shap_tree_explainer` or `global_feature_importance_fallback`), `explanationNote`, `disclaimer`.
- `POST /rag/explain` — Grounded de-identified SCD risk summary (`trigger_facts`, `<= 25` words per citation, validated rewrite).
- `POST /agent/ask` — De-identified patient Q&A agent (validated deduplicated `chunkId` citations).
- `POST /voice/normalize` — De-identifies transcript, runs deterministic SCD extraction, validates optional LLM wording cleanup (never adds facts).
- `POST /stt/transcribe` — Auth-required multipart upload (`<= 60s`, `<= 5 MB`), pluggable `whisper_local` | `openai_compatible`.
