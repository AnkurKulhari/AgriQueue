# AgriQueue

Smart procurement and queue management system for farmers and mandi operators, built for **Smart India Hackathon 2026 (SIH26032)**.

> **Problem Statement:** Farmers experience long waiting times at procurement centres due to poor scheduling, limited information, and uncertainty regarding procurement and payment status.

AgriQueue replaces manual standing queues with online slot booking, sequential digital tokens, live queue polling, crop tracking, procurement outcome updates, and payment status transparency across a **5-table PostgreSQL schema**.

## Features

* **Separate portals:** Distinct farmer and admin sign-in flows backed by mobile number + password login and JWT auth.
* **Slot booking & digital tokens:** Farmers book open slots at procurement centres and receive sequential per-slot token numbers starting at `1`.
* **Live queue tracking:** Farmer views poll `GET /bookings/{booking_id}/queue` every 5 seconds while the tab is visible and pause automatically when hidden or unmounted.
* **Slot management by market:** Admins can organize and manage slots across procurement centres, call the next eligible token (blocked before a slot starts), and handle missed arrivals.
* **Multiple crops & selling history:** Supports recording crop details per booking and lets farmers review past sales along with the market where they sold.
* **Procurement & payment status:** Admins accept or reject called bookings and manually mark accepted bookings as paid, triggering in-app notifications without any external payment gateway or SMS provider.
* **Concurrency safety:** PostgreSQL row-level locking protects concurrent booking, slot edits, and call-next operations from race conditions.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, Node.js 22 |
| **Backend** | Python 3.11+, FastAPI, `psycopg`, JWT authentication |
| **Database** | Supabase PostgreSQL (5 tables, Row Level Security blocking direct client access) |
| **Real-time updates** | 5-second HTTP polling (no WebSockets or Redis) |
| **Notifications** | In-app database notifications (no SMS/push services) |

## Project Structure

```text
AgriQueue/
├── backend/
│   ├── main.py              # FastAPI app and routes
│   ├── models.py            # Database models
│   ├── schemas.py           # Request/response schemas
│   ├── sql/
│   │   ├── schema.sql       # Initial 5-table schema + RLS
│   │   ├── upgrade.sql      # Upgrade script for existing databases
│   │   └── seed.sql         # Demo data (do not run in production)
│   ├── tests/
│   │   └── test_api.py      # PostgreSQL-backed API & concurrency tests
│   └── README.md            # Detailed backend & API docs
├── frontend/
│   ├── app/                 # Next.js App Router pages, UI components, fonts
│   ├── public/              # SVG assets
│   ├── AGENTS.md            # Frontend agent guidelines
│   └── README.md            # Detailed frontend docs
├── AGENTS.md                # Root project guidelines
└── README.md
```

## Quick Start

### 1. Clone the repository

```bash
git clone [https://github.com/AnkurKulhari/AgriQueue.git](https://github.com/AnkurKulhari/AgriQueue.git)
cd AgriQueue
```

### 2. Prepare the database (PostgreSQL / Supabase)

1. For a **fresh database**, run `backend/sql/schema.sql` once in the SQL Editor.
2. For an **already-initialized database**, run `backend/sql/upgrade.sql`.
3. For **demo/testing only**, run `backend/sql/seed.sql` (rerunning it adds slots for today and tomorrow in India time). **Never run `seed.sql` on a production database** because the demo accounts share a public password.

### 3. Run the backend (from repo root)

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
openssl rand -hex 32
```

Update `backend/.env` with:
* `JWT_SECRET` — generated hex string above.
* `DATABASE_URL` — PostgreSQL connection string using the `postgresql+psycopg://` scheme. For Supabase, use the direct or session pooler connection string (table owner) with `?sslmode=require`.

Start FastAPI:

```bash
uvicorn backend.main:app --reload
```

API runs at `http://127.0.0.1:8000` (interactive docs at `/docs`). See [backend/README.md](backend/README.md) for full details.

### 4. Run the frontend (new terminal)

```bash
cd frontend
npm ci
cp .env.local.example .env.local
npm run dev
```

* `frontend/.env.local.example` defaults to `API_URL=http://127.0.0.1:8000` (no trailing slash).
* Next.js proxies `/api` requests server-side, so only FastAPI needs database and JWT secrets.
* Sessions are stored in browser `sessionStorage`, so you can stay logged in as a farmer and an admin simultaneously in separate tabs.

Open `http://localhost:3000`. See [frontend/README.md](frontend/README.md) for more details.

## Demo Credentials

Demo accounts created by `seed.sql` share the password `MandiDemo#26`:

| Role | Mobile Number | Password |
| :--- | :--- | :--- |
| **Admin** | `9000000000` | `MandiDemo#26` |
| **Farmer 1** | `9000000001` | `MandiDemo#26` |
| **Farmer 2** | `9000000002` | `MandiDemo#26` |

## Testing & Verification

**Backend tests** (run as non-root with `initdb` and `pg_ctl` on `PATH`; creates and cleans up a temporary PostgreSQL cluster):

```bash
python -m pytest backend/tests -q
```

**Frontend checks** (inside `frontend/`):

```bash
npm run lint
npm run build
```

## Notes

* Keep `.env` and `.env.local` untracked—never commit database URLs or `JWT_SECRET`.
* `AGENTS.md` and `frontend/AGENTS.md` capture the project scope and engineering constraints used during development.
