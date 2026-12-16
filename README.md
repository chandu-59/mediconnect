# MediConnect 

MediConnect is a minimal full‑stack template for a clinic: manage **Patients, Doctors, Availability, Appointments**, and contact doctors via **WhatsApp**.

- Backend: **Django + Django REST Framework** (SQLite in dev)
- Frontend: **React + Vite**

## Quick Start

### 1) Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate  |  macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py createsuperuser  # optional
python manage.py runserver  # runs at http://127.0.0.1:8000
```

### 2) Frontend
```bash
cd ../frontend
npm install
cp .env.example .env
npm run dev  # usually http://127.0.0.1:5173
```

Open the app in the browser. The frontend expects the API at `http://127.0.0.1:8000` by default.

## Medi-Kit

Patients can request a kit from a doctor with whom they have a non-cancelled appointment. The selected doctor sees the request in Medi-Kit, enters medication details, and marks the kit as provided. Patients can then request renewal from the same doctor. The tracker shows the latest request, fulfillment date, and medication details; fulfilling a renewal replaces the previous medication details.

Run `python manage.py migrate` in `backend` before using this feature.

## Notes
- WhatsApp linking uses `https://wa.me/<digits>?text=...`.
- For production, use Postgres, HTTPS, authentication, and stricter CORS.
- Copy `backend/.env.example` and `frontend/.env.example` before running locally.
- The backend requires Django 5.1 and the pinned Django REST Framework packages.
- API authentication uses JWT access and refresh tokens. The frontend refreshes expired access tokens automatically.