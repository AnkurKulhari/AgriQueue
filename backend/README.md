# AgriQueue API

Run from repository root with Python 3.11+ and PostgreSQL.

```sh
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
openssl rand -hex 32
```

Set JWT_SECRET to generated value. Set DATABASE_URL to PostgreSQL connection URL with
`postgresql+psycopg://` scheme. For Supabase use direct or session connection with
`?sslmode=require`. Use table owner for backend connection. Row level security
blocks direct client access. Keep DB credentials and JWT secret server-side.

Run [schema.sql](sql/schema.sql) once in empty database via SQL editor.
For demo only, run [seed.sql](sql/seed.sql) afterward. Rerun seed to add
today and tomorrow in India time. The demo accounts share a public password.
Never run the seed on a production database.

```sh
uvicorn backend.main:app --reload
```

Open [API docs](http://localhost:8000/docs). POST /auth/login takes JSON
with phone and password. Demo admin uses 9000000000. Farmers use 9000000001
and 9000000002. Password is `MandiDemo#26`. Paste access_token into Authorize.

Slots accept bookings until ends_at while remaining > 0. Tokens start at 1
per slot. Poll GET /bookings/{booking_id}/queue every 5 seconds while visible.
Clear timer on hide or unmount. Position 1 means next in line. Position becomes
null once called. Admin can accept or reject called bookings and manually mark
accepted bookings paid.

## Tests

Run `python -m pytest backend/tests -q` as non-root with initdb and pg_ctl on PATH.
Tests create temporary PostgreSQL cluster using private Unix socket and remove it afterward.
