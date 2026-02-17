# Copilot / AI Agent Instructions for MediConnect 🩺

Purpose: Short, actionable notes for any AI coding agent to be immediately productive in this repository.

## Project Overview 🔧
- Full‑stack app split into two top-level services:
  - `backend/` — Django + Django REST Framework (SQLite by default, Simple JWT for auth). Key files: `mediconnect/settings.py`, `core/`, `patients/`.
  - `frontend/` — React + Vite single-page app. Key files: `src/api/api.js`, `src/contexts/AuthContext.jsx`, `src/pages` and `src/components`.
- Routes and shape are in `backend/core/views.py` + `backend/core/urls.py`. Frontend calls these via `VITE_API_BASE` (see `frontend/.env.example`).

## How to run locally (explicit commands) ▶️
- Backend (Windows):
  - python -m venv venv
  - venv\Scripts\activate
  - pip install -r requirements.txt
  - copy `backend/.env.example` → `.env` and edit if needed
  - python manage.py migrate
  - python manage.py createsuperuser (optional)
  - python manage.py runserver  # default: http://127.0.0.1:8000
- Frontend:
  - cd frontend
  - npm install
  - copy `frontend/.env.example` → `.env` (VITE_API_BASE) if needed
  - npm run dev  # default vite dev server, usually http://127.0.0.1:5173

## Authentication & Tokens 🔐
- Backend uses `rest_framework_simplejwt` to return:
  ```json
  { "access": "<jwt>", "refresh": "<jwt>", "user": { "id":..., "phone":..., "role": "patient|doctor|admin", "doctor_id": ... } }
  ```
- Frontend token handling lives in `frontend/src/contexts/AuthContext.jsx` and `frontend/src/api/api.js`:
  - `AuthContext` stores token under `localStorage.token` (key: `token`) and `user` under `user`
  - `Api.login()` additionally writes `access` and `refresh` keys to localStorage — note the duplication: `access` vs `token` is inconsistent. Prefer `token` (used by `http()` header logic).

## API patterns & common endpoints ⚙️
- Resource-style + nested endpoints (examples):
  - `GET /doctors/`, `GET /doctors/:id/` — `core.DoctorViewSet`
  - `GET/POST /patients/:patient_id/casesheets/` — create/list case sheets for a patient (`CaseSheetViewSet`)
  - `GET /casesheets/:id/` — full case sheet detail with nested complaints/prescriptions (`CaseSheetDetailSerializer`)
  - `POST /patients/:patient_id/chiefcomplaints/` — adds a complaint and attaches latest appointment reason if present
  - `GET /patients/:patient_id/prescriptions/` — patient-level prescription history
  - `GET /patients-timeline/` — timeline for all patients
- Frontend API client: `frontend/src/api/api.js` centralizes endpoints. Use it as canonical mapping of UI → backend.

## Important implementation details & gotchas ⚠️
- DB & environment
  - Default DB = SQLite (dev). See `mediconnect/settings.py` and `.env.example` for config. Production requires Postgres/HTTPS and tightened CORS.
- Auth / registration
  - `patients.RegisterView` will create a `Doctor` model entry when `role == "doctor"` and hardcodes `speciality` to `"Homoeopath"` — be careful when changing signup flows.
  - Login response includes `role` and `doctor_id` (used by the frontend to gate doctor vs patient UX).
- Code patterns
  - Many queryset optimizations use `prefetch_related` in `core.views` (e.g., timeline endpoints). Preserve these when adding endpoints to avoid N+1 queries.
- Known inconsistencies (fixes to prioritize):
  - Duplicate functions in `frontend/src/api/api.js` (e.g., duplicate `getPatientTimeline` / `getPrescriptionHistory`).
  - Token key inconsistency between `Api` (`access`/`refresh`) and `http()` which expects `localStorage.token`. Aim to standardize on `token` or update `http()`.

## Tests & debugging 🐞
- Django tests: `python manage.py test` (minimal test coverage exists in `backend/core/tests.py`).
- Frontend has no test harness configured (no jest/vitest). Use the Vite dev server and browser to reproduce UI issues.

## When you edit APIs or serializers ✏️
- Update serializers in `backend/core/serializers.py` and tests that exercise endpoints in `backend/core/tests.py`.
- If a view changes queryshape, ensure frontend code (calls in `frontend/src/api/api.js` and consuming components in `src/pages/*`) are updated to match response format.
- Preserve prefetch/prefetch_related optimizations for timeline and nested reads.

## Files to check first for context (jump-to list) 📁
- Backend: `backend/mediconnect/settings.py`, `backend/core/views.py`, `backend/core/urls.py`, `backend/patients/views.py`
- Frontend: `frontend/src/api/api.js`, `frontend/src/contexts/AuthContext.jsx`, `frontend/src/pages/*`, `frontend/src/components/*`

## PR guidance for AI edits ✅
- Small, incremental PRs with focused tests for backend behavior.
- When touching auth flow, include example request/response and update relevant frontend calls.

---
If any of the above sections are unclear or you'd like additional examples (e.g., a sample full login flow or a canonical API response shape for case sheets), tell me which part to expand and I will iterate. 🙌
