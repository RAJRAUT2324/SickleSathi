# SickleSathi — Doctor Portal Integration Guide (`docs/DOCTOR.md`)

**Owned folders:**
- `frontend-doctor/`
- `backend/src/main/java/com/sicklesathi/doctor/`
- `backend/src/test/java/com/sicklesathi/doctor/`
- `docs/DOCTOR.md`

No files in `backend/.../common`, `backend/.../asha`, `ml-service`, or `frontend-asha` were edited.

---

## 1. REST Endpoints Implemented (`com.sicklesathi.doctor.controller.DoctorController`)

All endpoints require `Authorization: Bearer <jwt>` and role **`DOCTOR`** (`@PreAuthorize("hasRole('DOCTOR')")`).  
Errors follow `{ "error": "CODE", "message": "..." }` via `DoctorExceptionHandler`.

| Method | Path | Query / Path Params | Purpose |
|---|---|---|---|
| `GET` | `/api/doctor/overview` | `district`, `phc`, `village` | KPI summary cards, highest-risk patient rows, cascading filter options, active rules version |
| `GET` | `/api/doctor/analytics` | `district`, `phc`, `village` | Risk by village, 12-week overdue trend, referral completion stats, missed-dose reasons (`forgot` vs `stockout`), pregnant SCD list |
| `GET` | `/api/doctor/referrals` | `status`, `escalated`, `district`, `phc`, `village` | Filtered referrals sorted with escalated cases first |
| `GET` | `/api/doctor/patients` | `search`, `district`, `phc`, `village`, `riskLevel`, `isPregnant`, `page`, `size` | Paged searchable patient list for Handover Summary & filtering |
| `GET` | `/api/patients/{id}/handover` | `id` (Mongo id or `syntheticId`) | Printable one-page handover: profile, consent-gated genotype, risk snapshot, 90-day timeline, missed doses, pending tasks, referral history, household screening status |
| `GET` | `/api/rules` | — | Current active rules document + `audit_logs` history (`entity` prefix `rules:`) |
| `PUT` | `/api/rules` | Body: `{ weights, redFlags, thresholds?, changeNote? }` | Increments rules `version`, forces fixed `"Refer Immediately"` message on all red flags, writes `audit_logs` entry |

---

## 2. MongoDB Aggregation Pipelines (`DoctorAggregationService`)

Database name: `sicklesathi`. Connection string is supplied solely through `MONGODB_URI` environment variable (configured in shared Spring Boot config — never hardcoded).

1. **Risk level by village (`risk_snapshots` → `$lookup` `patients`):** keeps latest snapshot per patient, joins patient location, groups by `{ village, phc, district, level }`.
2. **Overdue follow-ups over 12 weeks (`tasks`):** matches `status ∈ {OPEN, ESCALATED}` in the trailing 84-day window, projects ISO week (`%G-W%V`), groups by `{ isoWeek, status }`.
3. **Referral status counts (`referrals`):** groups by `status`, sums `escalated == true`, computes completion rate (`DISCHARGED / total`).
4. **Missed-dose reasons (`events`):** matches `type == "missed_dose"` and `missedDoseReason ∈ {forgot, stockout}` to highlight PHC supply gaps.

---

## 3. Requests for Shared Backend Core (`com.sicklesathi.common`)

Because this branch does not modify `backend/.../common`, minimal stubs live in `com.sicklesathi.doctor.stub` with `TODO` comments. When merging into `main`, please provide or confirm the following in `com.sicklesathi.common`:

1. **Repositories & Documents:** `Patient`, `Household`, `Event`, `RiskSnapshot`, `Task`, `Referral`, `Consent`, `Rules`, `AuditLog` collections matching the shared contract fields.
2. **Extra fields requested (optional/non-breaking):**
   - `patients.phc` (String) — needed for District → PHC → Village cascading filters and referral monitoring.
   - `referrals.admittedAt`, `referrals.dischargedAt` (Instant, optional) — enriches the 4-stage referral stepper timestamps.
   - `phc_contacts` collection (or config map): `{ phc, district, phone, medicalOfficer }` so `GET /doctor/referrals` returns a real `tel:` number for the **Contact PHC** button.
   - `audit_logs.summary` (String, optional) — stores doctor-provided change note on `PUT /rules`.
3. **CORS configuration:** allow `http://localhost:5174` (Vite dev server for `frontend-doctor`) in addition to `http://localhost:5173` (`frontend-asha`).
4. **Rules endpoint coordination:** confirm `GET /rules` and `PUT /rules` are owned by `DoctorController` (and if ASHA needs read-only access to `rules.json`, expose a shared read service or permit `ASHA` only on `GET /rules` if agreed via PR).
5. **Spring Security method security:** ensure `@EnableMethodSecurity` is enabled in `common` security config so `@PreAuthorize("hasRole('DOCTOR')")` is enforced on every Doctor endpoint.
6. **Env-based seed user:** confirm `doctor1` password is read from an environment variable (never committed to code) and returns `role: "DOCTOR"` in `POST /api/auth/login` response `{ token, user }`.
7. **`docs/rules.json` single source of truth:** confirm the JSON schema matches `frontend-doctor/src/mocks/rules.json` (`version`, `thresholds`, `weights[]`, `redFlags[]` with fixed message `"Refer Immediately"`).
8. **Optional live impact-preview endpoint:** `POST /api/rules/preview` so Rules Management impact preview computes against the full MongoDB cohort when `VITE_USE_MOCK=false`.

---

## 4. Safety & Privacy Compliance Checklist

- **No diagnosis, no drug doses, no treatment advice** anywhere in UI, mock data, or backend DTOs.
- **Red-flag override:** `RED_FLAG` always bypasses numerical scoring/ML and enforces fixed message `"Refer Immediately"`.
- **Consent-gated genetics:** `genotype` is nulled in both `DoctorPortalService` and `mockEngine.ts` unless consent purpose `care_continuity_genetic_display` has `granted == true`.
- **Mandatory disclaimers:**
  - Rules banner: *"Illustrative weights. Clinical review required."*
  - Global footer: *"Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe."*
- **i18n:** 242 UI keys translated across English (`en`), Marathi (`mr`), and Hindi (`hi`) with zero missing keys.

---

## 5. Switching Frontend from Mock Mode to Live API

In `frontend-doctor/.env`:
```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_USE_MOCK=false
```
Rebuild or restart `npm run dev`. All TanStack Query hooks automatically call the real Spring Boot endpoints with `Authorization: Bearer <token>`.
