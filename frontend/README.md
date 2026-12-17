# AgriQueue frontend

Start FastAPI using [backend setup](../backend/README.md). From this directory with Node.js 22, run

```sh
npm ci
cp .env.local.example .env.local
npm run dev
```

Open [localhost:3000](http://localhost:3000). Both roles sign in with mobile number and password. Registration creates farmer accounts. See backend setup for demo credentials.

Set API_URL to FastAPI origin without trailing slash before starting development or building for production. Next.js proxies /api requests. Only FastAPI needs database and JWT secrets. Sessions use browser sessionStorage.

Run `npm run lint` and `npm run build`, then `npm start` for production.
