# SickleSathi — ASHA Portal, Shared Backend Core & ML Service

> **Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe.**  
> **Illustrative weights. Clinical review required.**

SickleSathi is a care continuity and decision-support system for sickle cell disease built around a shared contract between the ASHA worker portal and the Doctor portal.

## Repository Layout (Shared Contract)
- `backend/` — Spring Boot 3, Java 17, Maven (`com.sicklesathi.common` & `com.sicklesathi.asha`)
- `ml-service/` — Python FastAPI experimental second-opinion service + `train.py` + `MODEL_CARD.md`
- `frontend-asha/` — React + Vite + TypeScript + Tailwind + i18next (EN/MR/HI) + PWA + Dexie offline queue
- `docs/` — Single source of truth (`rules.json`, `API.md`, `README.md`)

## Prerequisites
- Java 17+ and Maven 3.9+
- Python 3.11+
- Node.js 20+
- MongoDB Atlas URI (or local MongoDB)

## Quick Start (Environment Setup)
1. Copy `.env.example` to `.env` and fill in your secrets:
   - `MONGODB_URI` (MongoDB Atlas connection string, database `sicklesathi`)
   - `JWT_SECRET` (32+ random characters)
   - `DEMO_ASHA_PASSWORD`, `DEMO_DOCTOR_PASSWORD`, `DEMO_ADMIN_PASSWORD`
   - `ML_SERVICE_URL=http://localhost:8000`
2. Ensure `ml-service/models/model.joblib` and `ml-service/models/feature_columns.json` exist (if not copied from `backend/models/sicklesathi_model.pkl`, copy it or run `python ml-service/train.py`).

## Run With Docker Compose
```bash
docker compose up --build
```
- ASHA Portal: `http://localhost:5173`
- Backend API: `http://localhost:8080/api`
- ML Service: `http://localhost:8000/health`

## Run Locally (Step by Step)

### 1. ML Service (`ml-service/`)
```bash
cd ml-service
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```
To retrain from CSVs in `ml-service/data/`:
```bash
python train.py
```

### 2. Backend (`backend/`)
```bash
# Export environment variables from .env first
mvn -f backend/pom.xml spring-boot:run
```
Run unit tests:
```bash
mvn -f backend/pom.xml test
```
When `SEED_ON_STARTUP=true` and demo password env vars are set, the backend automatically loads `docs/rules.json`, seeds demo users (`asha1`, `doctor1`, `admin1`), and generates 40 synthetic patients across Wardha, Nagpur (rural), Gadchiroli, and Chandrapur.

### 3. ASHA Frontend (`frontend-asha/`)
```bash
cd frontend-asha
npm install
npm run dev
```
Production build:
```bash
npm run build
```

## Key Safety Rules
- Red flags always run **first**, bypass scoring and ML, work **offline** on the ASHA device, and display `"Refer Immediately"` with **Call 108** and **Call PHC** buttons.
- The ML prediction is an experimental second opinion only (`2s` timeout from Spring Boot; skipped silently if unavailable). It never modifies rule scores, risk levels, red flags, or tasks.
- Genetic results and counseling outputs require explicit consent flags.
- Real patient data must **never** be added to `ml-service/data/` without ethics approval.
