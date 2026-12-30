# SickleSathi — Offline-first care continuity for rural and tribal Maharashtra

> **Demo uses synthetic data. Decision-support and triage only. Not a diagnosis or prescription. Risk rules are illustrative and pending clinical review. The ML model is experimental (sickle cell only) and never overrides risk levels or red flags.**

SickleSathi combines an offline-capable **ASHA worker mobile PWA**, a **Clinical Portal** (Doctor, PHC Nurse, and District Admin workspaces), a shared **Spring Boot 3 backend**, and an experimental **FastAPI ML + RAG second-opinion service** around one MongoDB database (`sicklesathi`).

## Architecture
```text
┌──────────────────────┐    ┌──────────────────────┐    ┌──────────────────────┐
│ frontend-landing     │    │ frontend-asha (5173) │    │ frontend-doctor(5174)│
│ Entry Portal (5175)  │    │ React + Vite + PWA   │    │ Clinical Portal      │
└──────────────────────┘    │ Dexie offline queue  │    │ PHC / Doctor / Admin │
                            └──────────┬───────────┘    └──────────┬───────────┘
                                       │  REST /api (JWT Bearer)   │
                                       └────────────┬──────────────┘
                                                    ▼
                                       ┌──────────────────────────┐     2s / 6s timeout   ┌──────────────────────┐
                                       │ backend (8080)           ├──────────────────────►│ ml-service (8000)    │
                                       │ Spring Boot 3, Java 17   │  (second opinion/RAG) │ FastAPI + sklearn    │
                                       │ common / asha / doctor   │                       │ synthetic RF + RAG   │
                                       └────────────┬─────────────┘                       └──────────────────────┘
                                                    ▼
                                       ┌──────────────────────────┐
                                       │ MongoDB (sicklesathi)    │
                                       │ Atlas or local MongoDB   │
                                       └──────────────────────────┘
```

## Folder Layout
- `backend/` — Spring Boot 3, Java 17, Maven
  - `common/` — shared MongoDB models, repositories, JWT security, `RiskRuleEngine`, `RulesLoader`, `MlClientService`, `RagClientService`, `WeatherService`, `CounselingService`, `AuditService`
  - `asha/` — ASHA endpoints (`priority-list`, `patients`, `districts`, `today-summary`, `events`, `sync`, `tasks`, `referrals`, `counseling`, `households`, `pregnancy`, `weather`, `agent`), auth & seed service
  - `doctor/` — Doctor endpoints (`doctor/overview`, `doctor/analytics`, `doctor/referrals`, `doctor/patients`, `patients/{id}/handover`, `rules`), MongoDB aggregations
- `ml-service/` — FastAPI `GET /health`, `POST /predict`, `POST /rag/explain`, `POST /agent/ask`, `train.py`, `MODEL_CARD.md`, `rag/` (13 local guideline chunks + optional MongoDB Atlas Vector Search)
- `frontend-landing/` — Unified entry landing page (EN/MR/HI, port `5175`)
- `frontend-asha/` — Offline-first React PWA (EN/MR/HI, Dexie queue, Web Speech API STT + TTS read-aloud, Ask AI panel, port `5173`)
- `frontend-doctor/` — Clinical Portal (EN/MR/HI, Recharts, TanStack Query, printable Handover Summary, port `5174`)
- `shared/design-tokens.css` — Unified white & clinical red design tokens (`#FFFFFF`, `#C8102E`, `Plus Jakarta Sans`, `Inter`, `Noto Sans Devanagari`)
- `docs/` — `rules.json` (single source of truth), `API.md`, `DOCTOR.md`, `knowledge/`

## Environment Variables (`.env`)
Copy `.env.example` to `.env` (never commit `.env`):
- `MONGODB_URI`, `MONGODB_DATABASE` (`sicklesathi`)
- `JWT_SECRET` (32+ random chars), `JWT_EXPIRATION_MS`
- `DEMO_ASHA_PASSWORD`, `DEMO_NURSE_PASSWORD`, `DEMO_DOCTOR_PASSWORD`, `DEMO_ADMIN_PASSWORD`
- `ML_SERVICE_URL`, `ML_TIMEOUT_MS` (2000), `RAG_TIMEOUT_MS` (6000)
- `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `EMBEDDING_MODEL`, `RAG_SIMILARITY_THRESHOLD`
- `OPEN_METEO_BASE_URL`, `WEATHER_CACHE_TTL_MINUTES` (45), `WEATHER_TIMEOUT_MS` (3500)
- `ASHA_ALLOW_BROADER_SCOPE` (`true` for audited demo scope switching)
- `CORS_ALLOWED_ORIGINS`
- `SEED_ON_STARTUP` (`true` to load `docs/rules.json`, seed demo users, and create **150 synthetic patients** across 4 Vidarbha districts and 15 villages)
- Frontend: `VITE_API_BASE_URL`, `VITE_USE_MOCK=false` (in `frontend-doctor` for live API)

## Demo Accounts (Seeded From Env Only)
| Username | Role | Scope / Facility | Password Env Var |
| --- | --- | --- | --- |
| `asha1` | `ASHA` | Wardha / Wardha Rural PHC | `DEMO_ASHA_PASSWORD` |
| `nurse1` | `PHC_NURSE` | Wardha Rural PHC | `DEMO_NURSE_PASSWORD` |
| `doctor1` | `DOCTOR` | Wardha District Hospital | `DEMO_DOCTOR_PASSWORD` |
| `admin1` | `ADMIN` | District Office | `DEMO_ADMIN_PASSWORD` |

## Run Everything With Docker Compose
```bash
docker compose up --build
```
- Landing Page: `http://localhost:5175`
- ASHA Portal: `http://localhost:5173`
- Clinical Portal: `http://localhost:5174`
- Backend API: `http://localhost:8080/api`
- ML / RAG Service: `http://localhost:8000/health`

## Run Locally (Without Docker)
1. **ML / RAG Service:**
   ```bash
   cd ml-service && pip install -r requirements.txt
   pytest test_app.py
   uvicorn app:app --host 0.0.0.0 --port 8000
   ```
2. **Backend:**
   ```bash
   mvn -f backend/pom.xml clean test
   mvn -f backend/pom.xml spring-boot:run
   ```
3. **Frontends:**
   ```bash
   cd frontend-landing && npm install && npm run dev -- --port 5175
   cd frontend-asha && npm install && npm run dev -- --port 5173
   cd frontend-doctor && npm install && npm run dev -- --port 5174
   ```

## 5-Minute SCD Demo Script
1. **Landing (`http://localhost:5175`):** Show EN/मराठी/हिंदी toggle and 3 login entries (ASHA, Clinic Staff, Admin).
2. **ASHA Portal (`http://localhost:5173`, `asha1`):**
   - Review the **Daily Mission List** and **Refer Immediately** card (one plain-language paragraph with patient trigger dates/values, expandable RAG proof chips, Call 108/PHC, sentence-queued **Speak** controls).
   - Open **Ask AI Assistant** chat thread: user/assistant bubbles, inline deduplicated citation chips, disappearing suggestions, typing indicator.
   - Open **Add Event**: record/type a casual Marathi/Hindi/mixed voice note → **Clean & Review Voice Note** (raw | cleaned | editable SCD chips → Confirm). Save offline, inspect **More → Offline Queue & SMS**.
   - Open **More → Profile** (`/profile`): monthly summary, edit contact/language/email alerts, village/PHC change request (pending admin approval), password update.
   - Open **More → Alerts & Notifications** (`/notifications`).
3. **PHC Nurse (`http://localhost:5174`, `nurse1` → `/phc`):**
   - Acknowledge a red alert, inspect SCD low-stock inventory, test **Smart Routing** for `Hydroxyurea` or `Blood O-`, and check sync conflicts.
4. **Doctor (`http://localhost:5174`, `doctor1` → `/doctor` & `/handover`):**
   - Review pre-consult summary & tele-triage queue, test dual-consent **Carrier Compatibility**, save a **Doctor Visit** (`CLINIC_VISIT` / `TELECONSULT`) and verify **`"Added by Dr. <name>"`** appears in ASHA Visits/History/Schedule.
   - Open **Alert Log** (`/alert-log`), click **Run Monitor Scan Now**, expand a de-identified dry-run email preview, and acknowledge it.
5. **District Admin (`http://localhost:5174`, `admin1` → `/admin`):**
   - Review **Overview, Regions, Patients, ASHA Access, Alert Log**, register a synthetic patient to MongoDB (with duplicate check, consent capture, and Aadhaar rejection), export illustrative CSV, approve an ASHA incentive, and test **Device Revocation**.

## Clinical Safety & Limits
See [LIMITATIONS.md](LIMITATIONS.md) and the in-app **More → Safety & Limits** page.
