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
For an existing installation without crop tracking, run [upgrade.sql](sql/upgrade.sql) once instead. Existing bookings keep their tokens and have no recorded crops.
For demo only, run [seed.sql](sql/seed.sql) afterward. Rerun seed to add
today and tomorrow in India time. The demo accounts share a public password.
Never run the seed on a production database.

```sh
uvicorn backend.main:app --reload
```

Open [API docs](http://localhost:8000/docs). POST /auth/login takes JSON
with phone, password and role (`farmer` or `admin`). Demo admin uses 9000000000. Farmers use 9000000001
and 9000000002. Password is `MandiDemo#26`. Paste access_token into Authorize.

POST /bookings requires slot_id and crops, an array of 1–20 distinct crop names.
Slots accept bookings until ends_at while remaining > 0. Tokens start at 1
per slot. Poll GET /bookings/{booking_id}/queue every 5 seconds while visible.
Clear timer on hide or unmount. Position 1 means next in line. Position becomes
null once called. Admin can accept or reject called bookings and manually mark
accepted bookings paid. Only call tokens from slot start until just before slot end.
Farmers can POST /bookings/{booking_id}/cancel while waiting to release a place.
Token numbers are never reused. Booking or queue reads expire uncalled tokens
after closing. Admins can then mark absent called farmers as missed.
Selling history includes accepted bookings regardless of payment status.

## Tests

Run `python -m pytest backend/tests -q` as non-root with initdb and pg_ctl on PATH.
Tests create temporary PostgreSQL cluster using private Unix socket and remove it afterward.
