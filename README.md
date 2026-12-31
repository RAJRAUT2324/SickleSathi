# 🩸 SickleSathi 
# Live Demo :- https://sicklesathia.netlify.app/

**Offline-first Sickle Cell Disease (SCD) care continuity for rural and tribal Maharashtra (Vidarbha).**

[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](LICENSE)
[![Data: Synthetic Demo](https://img.shields.io/badge/Data-Synthetic%20Demo%20Only-B45309.svg)](#%EF%B8%8F-clinical-safety--limitations)
[![Backend: Spring Boot 3.3.5](https://img.shields.io/badge/Backend-Spring%20Boot%203.3.5-0F766E.svg)](#%EF%B8%8F-system-architecture)
[![ML/RAG: FastAPI](https://img.shields.io/badge/ML%2FRAG-FastAPI%20%2B%20scikit--learn-1D4ED8.svg)](#%EF%B8%8F-system-architecture)
[![Languages: EN | मराठी | हिंदी](https://img.shields.io/badge/Languages-EN%20%7C%20%E0%A4%AE%E0%A4%B0%E0%A4%BE%E0%A4%A0%E0%A5%80%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%82%E0%A4%A6%E0%A5%80-334155.svg)](#-our-solution--key-workflows)

**Made by Team Antardrushti.**

> [!WARNING]
> **Clinical Safety Notice:** This demo uses **synthetic data only**. It provides **decision-support and triage assistance** — it is **not** a diagnosis or prescription. Deterministic clinical risk rules (`docs/rules.json`) are illustrative and pending clinical review, and they **always win**. The experimental ML model (sickle cell only) is strictly read-only and **never overrides** risk levels, red flags, or tasks. Do **not** enter real patient information or Aadhaar numbers.

---

## 🎯 Problem Statement

Rural and tribal communities across Vidarbha face recurring Sickle Cell Disease (SCD) continuity gaps between households, ASHA workers, Primary Health Centres (PHCs), doctors, and district officers:

- **Intermittent connectivity:** Village home visits frequently happen offline, risking dropped follow-ups, missed hydroxyurea adherence checks, and delayed red-flag escalations.
- **Fragmented multi-lingual handoffs:** Care spans Marathi, Hindi, and English across ASHA workers, PHC nurses, doctors, and district administrators, making fast, plain-language handovers difficult.
- **Genetics privacy & PII safety:** Screening genotypes are sensitive and require explicit consent gating; demographic registrations must prevent duplicate entries without collecting real Aadhaar numbers.
- **Environmental context gaps:** Extreme heat and humidity shifts in Vidarbha matter for hydration reminders and surveillance, but population-level analytics must stay strictly decoupled from patient-level triage.

---

## 💡 Our Solution & Key Workflows

SickleSathi brings four focused workspaces around one shared Spring Boot 3 backend and MongoDB database — with strict role separation, offline resilience, and privacy-first guardrails:

| Capability | Description |
| --- | --- |
| 📱 **Offline-First ASHA PWA (`:5173`)** | Daily Mission List, village-locked patient registration (`POST /api/patients`, `source="ASHA_ENTRY"`), Dexie offline event queue, idempotent sync (`clientEventId`), SMS fallback preview, Web Speech API STT + TTS read-aloud, and grounded Ask AI chat. |
| 🩺 **Doctor & PHC Nurse Portal (`:5174`, `/login`)** | Session-isolated clinical portal (`sicklesathi_doctor_token` / `sicklesathi_doctor_user`) for pre-consult summaries, tele-triage, `DOCTOR_VISIT` logging (`CLINIC_VISIT` / `TELECONSULT`), patient registration (`RegisterPatientDialog`, hidden from `PHC_NURSE`), printable Handover Summary, PHC low-stock inventory, and nearest-stocked Smart Routing. |
| 🏛️ **District Admin Portal (`:5174/admin`, `/admin/login`)** | Session-isolated admin portal (`sicklesathi_admin_token` / `sicklesathi_admin_user`, `/admin/alert-log`) for `<5`-masked district aggregates, region explorer, MongoDB patient registration + detail view (`/admin/patients/:id`), ASHA device revocation, illustrative incentive approvals, and read-only Databricks climate aggregates. |
| ⚖️ **Deterministic Rules + Grounded RAG** | `RiskRuleEngine` (driven by `docs/rules.json`) computes authoritative `LOW` / `MODERATE` / `HIGH` / `RED_FLAG` tiers. `ml-service` returns a read-only second opinion (`2s` timeout) and grounded RAG explanations with deduplicated guideline citations (`<= 25` words per quote from `docs/knowledge/nhlbi_scd_2014_key_excerpts.txt`). |
| 🌦️ **Open-Meteo Weather Context** | Cached (`45 min` TTL) Vidarbha weather context enriches ASHA hydration and heat-awareness reminders without modifying clinical rule scores. |
| 🔐 **Offline Aarogya Pass (`PBKDF2` + `AES-GCM`)** | Client-side WebCrypto `PBKDF2` + `AES-GCM` encrypted offline QR pass (`frontend-asha/src/lib/aarogyaPass.ts` & `cryptoCache.ts`). Genotype is included **only** when `GENETIC_RESULTS` consent is granted. |
| 🛡️ **Consent, Duplicate & Aadhaar Guards** | `POST /api/patients` requires `CARE_TRACKING` consent, stores optional `GENETIC_RESULTS` separately in `consents`, runs Devanagari-to-Latin fuzzy duplicate checks (`village + age ±1`), auto-generates `provisionalId` when blank, logs `CREATE_PATIENT` in `audit_logs`, and rejects 12-digit Aadhaar-like numbers in **every** field while allowing 14-digit ABHA IDs. |
| 📧 **De-Identified Monitoring Alerts** | Scheduled `MonitoringAgentService` emits `DRY_RUN_LOGGED` (default) or SMTP email previews referencing only `syntheticId` — never patient names or phone numbers. |

> [!NOTE]
> **Admin Supplies Page Removed:** The admin Supplies page, `/admin/supplies` route, **Export Stock CSV** button, and `[Synthetic Preview]` demand forecast were removed. Backend inventory endpoints (`GET /api/inventory`, `PATCH /api/inventory/{id}`, `GET /api/inventory/route`) and models remain **active** because PHC Nurse stock management, Smart Routing, and `AdminOverviewPage` (`lowStockFacilities`) depend on them.

---

## 🏗️ System Architecture

```text
┌────────────────────────┐   ┌────────────────────────┐   ┌────────────────────────┐
│ frontend-landing :5175 │   │ frontend-asha :5173    │   │ frontend-doctor :5174  │
│ Entry Portal           │   │ Offline-First PWA      │   │ /login → Doctor / PHC  │
│ (EN / मराठी / हिंदी)    │   │ Dexie queue, STT/TTS,  │   │ /admin/login → Admin   │
└───────────┬────────────┘   │ Aarogya Pass (AES-GCM) │   │ (Isolated sessions)    │
            │                └───────────┬────────────┘   └───────────┬────────────┘
            │                            │  REST /api (JWT Bearer)    │
            │                            └────────────┬───────────────┘
            │                                         ▼
            │                            ┌────────────────────────────────────┐
            │                            │ backend :8080                      │
            │                            │ Spring Boot 3.3.5 (Java 17/JDK 26) │
            │                            │ • RiskRuleEngine (docs/rules.json) │
            │                            │ • MonitoringAgentService (alerts/) │
            │                            │ • PlatformV3 / ProfileAndVisits    │
            │                            │ • DatabricksRecordsController      │
            │                            └─────┬──────────────┬───────────────┘
            │                                  │              │ 2s / 6s timeout
            │                   ┌──────────────┘              ▼ (read-only)
            │                   ▼                    ┌────────────────────────┐
            │        ┌────────────────────┐          │ ml-service :8000       │
            │        │ MongoDB 8.2 :27017 │          │ FastAPI + scikit-learn │
            │        │ sicklesathi DB     │          │ Calibrated RF v2       │
            │        │ + databricks_      │          │ + 13 RAG chunks        │
            │        │   climate_summary  │          └────────────────────────┘
            │        └─────────▲──────────┘
            │                  │ (Optional read-only aggregate sync)
            │        ┌─────────┴──────────────────────────────┐
            │        │ analytics/databricks/summary.json      │
            │        │ ← Databricks SQL Warehouse / ETL Job   │
            │        └────────────────────────────────────────┘
            └─ Links bound explicitly to 127.0.0.1 (--host 127.0.0.1)
```

### Services & Ports

| Service / Path | Port | Tech Stack | Role |
| --- | --- | --- | --- |
| `frontend-landing/` | `5175` | React, Vite, i18next | Unified EN / मराठी / हिंदी landing portal linking to all three workspaces |
| `frontend-asha/` | `5173` | React, Vite PWA, Dexie, WebCrypto | Offline-first ASHA mobile PWA with encrypted cache & Aarogya Pass |
| `frontend-doctor/` | `5174` | React, Vite, TanStack Query, Recharts, Leaflet | Houses **two session-isolated portals**: Doctor/PHC (`/login`) and District Admin (`/admin/login`) |
| `backend/` | `8080` | Spring Boot 3.3.5, Java 17 target (JDK 26 locally) | Core REST API, JWT + RBAC, rules engine, monitoring agent, audit logs, Databricks sidecar reader |
| `ml-service/` | `8000` | FastAPI, scikit-learn, joblib, SHAP | Experimental v2 calibrated model (`19` features), RAG explanations, Ask AI, voice normalize/STT |
| MongoDB | `27017` | MongoDB 8.2 | Primary `sicklesathi` database (161 synthetic patient docs verified locally) |
| `analytics/databricks/` | file | JSON snapshot | Read-only de-identified climate × SCD aggregate snapshot (`summary.json`) |

---

## 📊 Databricks Sidecar Usage

Databricks is integrated strictly as an **additive, read-only analytics sidecar** inside `backend/src/main/java/com/sicklesathi/platform/DatabricksRecordsController.java`. It does **not** touch `backend/.../doctor`, `ml-service`, triage rules, weather caching, voice extraction, or Aarogya Pass logic.

### Endpoint & Guardrails
- **Endpoint:** `GET /api/admin/databricks-records`
- **Authorization:** `@PreAuthorize("hasRole('ADMIN')")` (returns `401 Unauthorized` when unauthenticated; Admin UI sends `getAuthToken('admin')`)
- **8-Field De-Identification Allowlist:** Any extra fields (such as `name`) are stripped server-side. Only these aggregate columns are returned:
  `district`, `village`, `temp_bucket`, `humidity_bucket`, `patients_total`, `red_flag_count`, `red_flag_rate_pct`, `avg_prior_crises_12m`
- **Read Precedence:**
  1. MongoDB collection `databricks_climate_summary` (when present and non-empty)
  2. Local snapshot file `analytics/databricks/summary.json` (also checks `../analytics/databricks/summary.json`)
  3. Safe **HTTP `200`** fallback so existing Admin screens never break:
     ```json
     {
       "source": "none",
       "lastSyncedAt": null,
       "rows": [],
       "configured": false,
       "note": "Offline sidecar snapshot not synced yet"
     }
     ```
- **Environment Variables (never hardcoded):**
  - `DATABRICKS_HOST` — Databricks workspace URL (placeholder only; no credentials committed)
  - `DATABRICKS_WAREHOUSE_ID` — SQL Warehouse ID (placeholder only)
  - `DATABRICKS_SUMMARY_PATH` — optional path override (defaults to `analytics/databricks/summary.json`)

### Admin UI Modal
- Compact **Databricks records** button on `AdminOverviewPage.tsx` opens `DatabricksRecordsDialog.tsx` with:
  - `De-identified aggregate only` badge
  - `Source` & `Last synced` metadata bar + **Refresh** button
  - Friendly offline/empty state
  - 8-column aggregate table with EN, MR, and HI labels (no emojis or gradients)

### Current Synthetic Demo Snapshot (`analytics/databricks/summary.json`)

> [!NOTE]
> These 3 rows are **synthetic de-identified demo aggregates** for local UI verification — no live Databricks workspace credentials are configured or committed.

| district | village | temp_bucket | humidity_bucket | patients_total | red_flag_count | red_flag_rate_pct | avg_prior_crises_12m |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| Wardha | Seloo | `35-40C` | `30-50%` | 18 | 3 | `16.7%` | `1.4` |
| Gadchiroli | Aheri | `30-35C` | `50-70%` | 14 | 2 | `14.3%` | `1.8` |
| Chandrapur | Warora | `40C+` | `20-40%` | 12 | 3 | `25.0%` | `2.1` |

> [!TIP]
> **Optional Submission Proof Placeholders:** Store Databricks Lakehouse/SQL Warehouse screenshots, exported job logs, or query artifacts under `docs/oss-proof/` (not yet created in this repo) before final submission.

---

## 🧩 IBM Bob & Open-Source Challenge Notes

### Verified Repository Facts
- All clinical safety invariants (deterministic `RiskRuleEngine`, read-only ML with `2s` timeout, consent-gated genetics, Aadhaar rejection, de-identified alerts, and session-isolated portals) are implemented and verified in this repository.
- No live Databricks credentials, API tokens, or `.env` secrets are committed to Git.
- Standard open-source MIT licensing is included in [LICENSE](LICENSE).

### Optional Submission Proof Checklist (`docs/oss-proof/` placeholders)
- [ ] Add `docs/oss-proof/` folder with screenshots of the running Landing, ASHA, Doctor/PHC, Admin, and Databricks modal views.
- [ ] Archive selected IBM Bob prompts, code review notes, and key diff highlights used during development.
- [ ] Attach exported Databricks SQL Warehouse query/job screenshots once a live workspace is connected (`DATABRICKS_HOST` / `DATABRICKS_WAREHOUSE_ID`).
- [ ] Add `DEMO_NURSE_PASSWORD` to local `.env` if capturing `nurse1` screenshots.

---

## 📡 API Endpoints Summary

| Area | Endpoints | Allowed Roles | Notes |
| --- | --- | --- | --- |
| **Auth & Profile** | `POST /api/auth/login`, `GET/PUT /api/me`, `POST /api/me/password`, `POST /api/consents`, `GET /api/auth/devices`, `POST /api/auth/revoke-device` | Auth / `ADMIN` for devices | JWT Bearer auth; optional `X-Device-Id` revocation check |
| **Registration** | `POST /api/patients`, `POST /api/patients/check-duplicate`, `GET /api/users/asha?village=`, `GET/POST /api/households` | `ADMIN`, `DOCTOR`, `ASHA` (`PHC_NURSE` on duplicate check) | Aadhaar rejection across all fields, `CARE_TRACKING` required, optional `GENETIC_RESULTS`, initial risk/tasks, `audit_logs` |
| **Clinical & ASHA** | `GET /api/mission-list`, `GET /api/priority-list`, `GET /api/today-summary`, `GET /api/patients`, `GET /api/patients/{id}`, `/timeline`, `/schedule`, `/risk-assessment`, `/pass`, `/weather`, `POST /api/events`, `POST /api/sync/push`, `GET /api/sync/pull`, `POST /api/voice/extract` | `ASHA`, `DOCTOR`, `ADMIN` (`PHC_NURSE` on `/pass` & conflicts) | Idempotent offline event sync (`clientEventId`), cached Open-Meteo context, consent-gated Aarogya Pass payload |
| **Doctor Portal** | `GET /api/doctor/overview`, `/analytics`, `/referrals`, `/patients`, `/patients/{id}/handover`, `GET/PUT /api/rules`, `POST /api/patients/{id}/visits` | `DOCTOR` | Pre-consult, tele-triage, printable handover, `CLINIC_VISIT` / `TELECONSULT` visit entries |
| **PHC & Inventory** | `GET /api/inventory`, `PATCH /api/inventory/{id}`, `GET /api/inventory/route?item=&lat=&lng=` | `ASHA`, `PHC_NURSE`, `DOCTOR`, `ADMIN` (`PATCH` restricted to staff/admin) | Kept active for PHC Nurse low-stock tracking and nearest-stocked Smart Routing |
| **Monitoring Agent** | `GET /api/alert-logs`, `POST /api/alert-logs/run-once`, `PATCH /api/alert-logs/{id}/acknowledge`, `GET /api/notifications/me` | `DOCTOR`, `PHC_NURSE`, `ADMIN` | De-identified dry-run (`DRY_RUN_LOGGED`) or SMTP alert logs |
| **Databricks Sidecar** | `GET /api/admin/databricks-records` | `ADMIN` | Read-only 8-field de-identified aggregate snapshot; safe HTTP `200` empty fallback |
| **ML / RAG Service** | `GET /health`, `POST /predict`, `POST /rag/explain`, `POST /agent/ask`, `POST /voice/normalize`, `POST /stt/transcribe` | Internal / Auth | Port `8000`; experimental calibrated RF v2 (`19` features) + grounded RAG citations |

See [docs/API.md](docs/API.md) and [LIMITATIONS.md](LIMITATIONS.md) for extended contracts and known limits.

---

## 🚀 Local Setup, Env Vars & Verification

### 1. Environment Variables (`.env` placeholders — never commit secrets)
Copy `.env.example` to `.env` and fill in your local values:

```env
MONGODB_URI=mongodb://localhost:27017/sicklesathi
MONGODB_DATABASE=sicklesathi
JWT_SECRET=<32+-char-random-secret>
BACKEND_PORT=8080
SEED_ON_STARTUP=true

DEMO_ASHA_PASSWORD=<set-local-password>
DEMO_NURSE_PASSWORD=<set-local-password-for-nurse1>
DEMO_DOCTOR_PASSWORD=<set-local-password>
DEMO_ADMIN_PASSWORD=<set-local-password>

ML_SERVICE_URL=http://localhost:8000
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174,http://localhost:5175,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175

# Optional Databricks Sidecar (leave blank for offline snapshot mode)
DATABRICKS_HOST=
DATABRICKS_WAREHOUSE_ID=
DATABRICKS_SUMMARY_PATH=analytics/databricks/summary.json
```

### 2. Demo Accounts (Passwords from `.env` only)

| Username | Role | Portal URL | Password Env Var |
| --- | --- | --- | --- |
| `asha1` | `ASHA` | `http://127.0.0.1:5173` | `DEMO_ASHA_PASSWORD` |
| `nurse1` | `PHC_NURSE` | `http://127.0.0.1:5174/login` | `DEMO_NURSE_PASSWORD` *(currently unset locally)* |
| `doctor1` | `DOCTOR` | `http://127.0.0.1:5174/login` | `DEMO_DOCTOR_PASSWORD` |
| `admin1` | `ADMIN` | `http://127.0.0.1:5174/admin/login` | `DEMO_ADMIN_PASSWORD` |

### 3. Run Locally (Windows PowerShell, without Docker)
> Bind Vite dev servers explicitly to `127.0.0.1` so landing page links do not hit IPv6-only (`::1`) `ERR_CONNECTION_REFUSED` issues. Use `npm.cmd` if PowerShell execution policy blocks `npm.ps1`.

```powershell
# 1. ML / RAG Service (:8000)
Set-Location ml-service; python -m uvicorn app:app --host 0.0.0.0 --port 8000

# 2. Spring Boot Backend (:8080, with .env loaded & JDK 26 / Maven)
mvn.cmd -f backend/pom.xml spring-boot:run

# 3. Frontends (bound to 127.0.0.1)
Set-Location frontend-landing; .\node_modules\.bin\vite.cmd --port 5175 --host 127.0.0.1
Set-Location frontend-asha;    .\node_modules\.bin\vite.cmd --port 5173 --host 127.0.0.1
Set-Location frontend-doctor;  .\node_modules\.bin\vite.cmd --port 5174 --host 127.0.0.1
```

### 4. Verification Results & Live Health Checks

| Check | Command / URL | Result |
| --- | --- | --- |
| Backend unit tests | `mvn.cmd test` | `42` passed (`0` failures), plus `2` passed for `DatabricksRecordsControllerTest` |
| ML / RAG tests | `python -m pytest test_app.py -q` | `12 passed` |
| Frontend builds | `npm.cmd run build` (`tsc` + `vite build`) | Passed on `frontend-landing`, `frontend-asha`, and `frontend-doctor` |
| Landing / ASHA / Clinical | `http://127.0.0.1:5175` · `:5173` · `:5174` | HTTP `200` |
| Backend health | `http://127.0.0.1:8080/actuator/health` | HTTP `200` |
| Databricks endpoint guard | `http://127.0.0.1:8080/api/admin/databricks-records` | HTTP `401` unauthenticated (`ADMIN` guard active) |
| ML / RAG health | `http://127.0.0.1:8000/health` | HTTP `200` (`2.0.0-synthetic-calibrated`, `19` features) |

### 5. Local Uncommitted Working-Tree Note
The following Databricks sidecar additions are currently kept **uncommitted** locally:
- `analytics/databricks/summary.json` (3 synthetic demo rows)
- `backend/src/main/java/com/sicklesathi/platform/DatabricksRecordsController.java`
- `backend/src/test/java/com/sicklesathi/platform/DatabricksRecordsControllerTest.java`
- `frontend-doctor/src/components/admin/DatabricksRecordsDialog.tsx`
- `frontend-doctor/src/pages/admin/AdminOverviewPage.tsx`
- `frontend-doctor/src/i18n/locales/{en,mr,hi}.json`

---
##Proofs Of Work
<img width="1246" height="832" alt="IBM_BOB" src="https://github.com/user-attachments/assets/a0eaad53-f3d2-4718-be9d-5152ff3354b3" />
<img width="1344" height="758" alt="DATABRICKS" src="https://github.com/user-attachments/assets/9cddb43e-4e1a-4886-91dc-051fdf890be5" />
<img width="1912" height="1022" alt="Screenshot 2026-12-31 185424" src="https://github.com/user-attachments/assets/4379f910-640d-4a3c-8fe1-66bf93991495" />



## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.
