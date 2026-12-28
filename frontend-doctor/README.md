# SickleSathi — Doctor Portal (`frontend-doctor/`)

Care continuity and decision-support portal for PHC Medical Officers and District Doctors (`DOCTOR` role).

> **Safety notice:** Demo uses synthetic data. This tool supports decisions; it does not diagnose or prescribe.  
> **Rules notice:** Illustrative weights. Clinical review required.

## Prerequisites
- Node.js 18+ and npm

## Setup & Run (Mock Mode — default)
1. Install dependencies:
   ```bash
   cd frontend-doctor
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
   Ensure `.env` has:
   ```env
   VITE_API_BASE_URL=http://localhost:8080/api
   VITE_USE_MOCK=true
   ```
3. Start the dev server (runs on port `5174` so it does not clash with `frontend-asha` on `5173`):
   ```bash
   npm run dev
   ```
4. Sign in with demo credentials:
   - **Username:** `doctor1`
   - **Password:** any non-empty value in mock mode
   - Entering `asha1` demonstrates the `DOCTOR` role access check.

## Switching to the Live Backend API
Set `VITE_USE_MOCK=false` in `.env` and point `VITE_API_BASE_URL` to your running Spring Boot backend (e.g. `http://localhost:8080/api`).

Endpoints consumed:
- `POST /api/auth/login`
- `GET /api/doctor/overview`
- `GET /api/doctor/analytics`
- `GET /api/doctor/referrals`
- `GET /api/doctor/patients`
- `GET /api/patients/{id}/handover`
- `GET /api/rules`
- `PUT /api/rules`

## Dashboard Sections
1. **District Overview** — KPI summary cards, cascading district/PHC/village filters, highest-risk patient table with triggered reasons and consent-gated genotype display.
2. **Reports & Analytics** — Recharts risk-by-village stacked bar chart, 12-week overdue follow-ups line chart, referral completion rate, missed-dose reasons (`forgot` vs `stockout` supply-gap indicator), pregnant SCD list, and CSV export.
3. **Rules Management** — Editable scoring weights and red-flag override list, mandatory illustrative weights banner, live patient risk-change impact preview, confirmation dialog incrementing rule version & writing to `audit_logs`, and change history table.
4. **Referral Monitoring** — 4-step status stepper (`REFERRED`, `REACHED`, `ADMITTED`, `DISCHARGED`), escalated referral highlights, status/escalation/location filters, and `tel:` Contact PHC action.
5. **Patient Handover Summary** — Searchable patient list and print-optimized A4 one-page summary (profile, consent-gated genotype, pregnancy status, 90-day event timeline, risk reasons, missed doses, pending tasks, referral history, household screening status). No drug doses or treatment advice are displayed.

## Languages (i18n)
English (`en`), Marathi (`mr`), and Hindi (`hi`) translations are included in `src/i18n/locales/`. Switch anytime from the top bar toggle.

## Type-check & Production Build
```bash
npm run lint
npm run build
```

## Screenshots
Save demo screenshots inside [`screenshots/`](./screenshots/):
- `01-login.png`
- `02-overview.png`
- `03-analytics.png`
- `04-rules-impact-preview.png`
- `05-referrals.png`
- `06-handover-print.png`
