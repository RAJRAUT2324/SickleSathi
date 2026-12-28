# SickleSathi REST API Contract

Base path: `/api`  
Format: JSON, ISO-8601 dates (`YYYY-MM-DD` or `YYYY-MM-DDTHH:mm:ssZ`).  
Auth header: `Authorization: Bearer <token>` (except `POST /api/auth/login` and `/api/health`).

> Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe.  
> Illustrative weights. Clinical review required.

## Error Format
```json
{
  "error": "ERROR_CODE",
  "message": "Human readable explanation"
}
```

## Authentication & Consent
- `POST /api/auth/login` — Body: `{ "username": "asha1", "password": "..." }` → `{ "token", "username", "name", "role", "village", "phc", "district", "language" }`
- `POST /api/consents` — Record patient consent flag (`patientId`, `purpose`, `granted`, `grantedAt`). Genetic results and carrier counseling require active consent flags.

## ASHA Endpoints (role: `ASHA` or `ADMIN`)
- `GET /api/priority-list` — Ranked patients for the logged-in ASHA's village (or optional `village`, `riskLevel` query filters). `RED_FLAG` first, then descending `score`. Includes `firedRules[]`, `reason`, `redFlagMessage`, `mlSecondOpinion` (optional, never modifies level), `activeReferral`.
- `GET /api/patients/{id}` — Patient profile, latest risk snapshot, red flags, consent flags, genotype (masked unless genetic consent is granted), active tasks and referrals, ML second opinion.
- `GET /api/patients/{id}/timeline` — Chronological events (`eventDate` desc) and risk snapshot history.
- `POST /api/events` — Record event (`patientId`, `type`, `eventDate`, `severity`, `missedDoseReason`, `notes`, `flags`, `clientEventId`, `syncedFromOffline`). Recomputes risk using `docs/rules.json`, saves `risk_snapshots`, updates tasks, and auto-creates a `referrals` document on `RED_FLAG`.
- `POST /api/sync` — Batch idempotent upload of offline events (`{ "events": [ ... ] }`), deduplicated by `clientEventId`. Returns `{ "syncedCount", "skippedDuplicateCount", "failedCount", "errors", "priorityList" }`.
- `GET /api/tasks` — List follow-up tasks (`status`, `type` optional filters).
- `PATCH /api/tasks/{id}` — Update task status (`OPEN | DONE | ESCALATED`).
- `POST /api/referrals` — Create a referral (`patientId`, `reason`).
- `PATCH /api/referrals/{id}` — Update referral status (`REFERRED | REACHED | ADMITTED | DISCHARGED`). Automatically marks `escalated` if still `REFERRED` beyond `referralEscalationHours` (default 24h in `docs/rules.json`).
- `POST /api/counseling/calculate` — Carrier inheritance outcome probabilities (`person1Id`, `person2Id`, `status1`, `status2`, `consentPerson1`, `consentPerson2`, `referToCounselor`). Rejects (`403`) if consent flags are not granted.
- `GET /api/households` — List households with member screening status and `unscreenedMembers`.
- `POST /api/households` — Create or register a household record.
- `GET /api/patients/{id}/pregnancy` — Get pregnancy status and trimester.
- `PUT /api/patients/{id}/pregnancy` — Update `isPregnant` and `trimester` (1-3 or null).

## Doctor Endpoints (owned by Doctor developer — not implemented in ASHA branch)
- `GET /api/doctor/overview`
- `GET /api/doctor/analytics`
- `GET /api/doctor/referrals`
- `GET /api/doctor/patients`
- `GET /api/patients/{id}/handover`
- `GET /api/rules`
- `PUT /api/rules`

## ML Service (Internal, Python FastAPI)
- `GET /health` — `{ "status", "modelLoaded", "modelVersion", "featureColumnsCount", "message" }`
- `POST /predict` — Returns `{ "probability", "label", "topFeatures": [{ "feature", "importance", "direction" }], "disclaimer", "inputMode", "imputedDefaults" }`

Spring Boot calls `/predict` with a **2-second timeout**. If unavailable or slow, it stores `mlSecondOpinion: null` silently and never alters rule scores, red flags, or tasks.
