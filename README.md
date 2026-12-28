# SickleSathi — Integrated Care Continuity & Decision-Support System

> **Synthetic data only. Risk rules are illustrative and require clinical validation. The ML model is experimental and does not affect risk levels or red flags.**

SickleSathi combines an offline-capable **ASHA worker portal**, a **Doctor monitoring & rules management portal**, a shared **Spring Boot 3 backend**, and an experimental **FastAPI ML second-opinion service** around one MongoDB database (`sicklesathi`).

## Architecture
```text
┌──────────────────────┐    ┌──────────────────────┐
│ frontend-asha (5173) │    │ frontend-doctor(5174)│
│ React + Vite + PWA   │    │ React + Vite + TS    │
│ Dexie offline queue  │    │ Live API / Analytics │
└──────────┬───────────┘    └──────────┬───────────┘
           │  REST /api (JWT Bearer)   │
           └────────────┬──────────────┘
                        ▼
           ┌──────────────────────────┐     2s timeout      ┌──────────────────────┐
           │ backend (8080)           ├────────────────────►│ ml-service (8000)    │
           │ Spring Boot 3, Java 17   │  (second opinion)   │ FastAPI + sklearn    │
           │ common / asha / doctor   │                     │ synthetic RF model   │
           └────────────┬─────────────┘                     └──────────────────────┘
                        ▼
           ┌──────────────────────────┐
           │ MongoDB (sicklesathi)    │
           │ Atlas or local MongoDB   │
           └──────────────────────────┘
```

## Folder Layout
- `backend/` — Spring Boot 3, Java 17, Maven
  - `src/main/java/com/sicklesathi/common/` — shared MongoDB models, repositories, JWT security, `RiskRuleEngine`, `RulesLoader`, `MlClientService`, `CounselingService`, `AuditService`
  - `src/main/java/com/sicklesathi/asha/` — ASHA endpoints (`priority-list`, `patients`, `events`, `sync`, `tasks`, `referrals`, `counseling`, `households`, `pregnancy`), auth & seed service
  - `src/main/java/com/sicklesathi/doctor/` — Doctor endpoints (`doctor/overview`, `doctor/analytics`, `doctor/referrals`, `doctor/patients`, `patients/{id}/handover`, `rules`), MongoDB aggregations
  - `models/` — original notebook, synthetic dataset, and baseline pickle from `model` branch
- `ml-service/` — FastAPI `GET /health` & `POST /predict`, `train.py`, `MODEL_CARD.md`, `models/feature_columns.json`
- `frontend-landing/` — Unified entry landing page (React + Vite + Tailwind + i18next EN/MR/HI, port `5175`)
- `frontend-asha/` — React + Vite + TypeScript + Tailwind + i18next (EN/MR/HI) + PWA + Dexie + Web Speech API voice notes (port `5173`)
- `frontend-doctor/` — React + Vite + TypeScript + Tailwind + i18next (EN/MR/HI) + Recharts + TanStack Query + printable Handover Summary (port `5174`)
- `shared/design-tokens.css` — Unified white & red design tokens (`#FFFFFF`, `#C8102E`, `Plus Jakarta Sans`, `Inter`, `Noto Sans Devanagari`)
- `docs/` — `rules.json` (single source of truth), `API.md`, `DOCTOR.md`, `README.md`

## Environment Variables (`.env`)
Copy `.env.example` to `.env` (never commit `.env`):
- `MONGODB_URI` — MongoDB Atlas URI or `mongodb://localhost:27017/sicklesathi`
- `MONGODB_DATABASE` — `sicklesathi`
- `JWT_SECRET` — strong random string (32+ chars)
- `DEMO_ASHA_PASSWORD` — password for seeded demo account `asha1` (`ASHA`)
- `DEMO_DOCTOR_PASSWORD` — password for seeded demo account `doctor1` (`DOCTOR`)
- `DEMO_ADMIN_PASSWORD` — password for seeded demo account `admin1` (`ADMIN`)
- `ML_SERVICE_URL` — `http://localhost:8000` (or `http://ml-service:8000` in Docker)
- `CORS_ALLOWED_ORIGINS` — `http://localhost:5173,http://localhost:5174,http://localhost:4173,http://localhost:3000`
- `SEED_ON_STARTUP` — `true` to load `docs/rules.json`, seed demo users, and create 40 synthetic patients
- Frontend (`frontend-asha/.env` and `frontend-doctor/.env`):
  - `VITE_API_BASE_URL=http://localhost:8080/api`
  - `VITE_USE_MOCK=false` (in `frontend-doctor` for live API integration)

## Demo Accounts (Seeded From Env Only)
| Username | Role | Village / PHC | Password Env Var |
| --- | --- | --- | --- |
| `asha1` | `ASHA` | Wardha / Seloo PHC | `DEMO_ASHA_PASSWORD` |
| `doctor1` | `DOCTOR` | Wardha District Hospital | `DEMO_DOCTOR_PASSWORD` |
| `admin1` | `ADMIN` | District Office | `DEMO_ADMIN_PASSWORD` |

## Run Everything With Docker Compose
```bash
docker compose up --build
```
- Landing Page: `http://localhost:5175`
- ASHA Portal: `http://localhost:5173`
- Doctor Portal: `http://localhost:5174`
- Backend API: `http://localhost:8080/api`
- ML Service: `http://localhost:8000/health`

## Run Locally (Without Docker)
1. **ML Service:**
   ```bash
   cd ml-service && pip install -r requirements.txt
   uvicorn app:app --host 0.0.0.0 --port 8000
   ```
2. **Backend:**
   ```bash
   # Load variables from .env into your shell first
   mvn -f backend/pom.xml clean test
   mvn -f backend/pom.xml spring-boot:run
   ```
3. **ASHA Portal:**
   ```bash
   cd frontend-asha && npm install && npm run dev -- --port 5173
   ```
4. **Doctor Portal:**
   ```bash
   cd frontend-doctor && npm install
   # Ensure VITE_USE_MOCK=false and VITE_API_BASE_URL=http://localhost:8080/api in frontend-doctor/.env
   npm run dev -- --port 5174
   ```

## Limits & Clinical Safety Statement
Synthetic data only. Risk rules are illustrative and require clinical validation. The ML model is experimental and does not affect risk levels or red flags.

- Red flags always override scores and ML predictions with `"Refer Immediately"` (including offline on the ASHA app).
- No diagnosis, medicine doses, or treatment advice anywhere in the UI or API.
- Genetic results and counseling outputs require explicit consent flags.
- Real patient data must never be placed in `ml-service/data/` without ethics approval.
