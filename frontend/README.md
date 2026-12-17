# AgriQueue frontend

Start FastAPI using [backend setup](../backend/README.md). From this directory with Node.js 22, run

```sh
npm ci
cp .env.local.example .env.local
npm run dev
```

Open [AgriQueue](http://localhost:3000), [farmer sign-in](http://localhost:3000/farmer) or [admin sign-in](http://localhost:3000/admin). Both roles sign in with mobile number and password. Registration creates farmer accounts. See backend setup for demo credentials.

Set API_URL to FastAPI origin without trailing slash before starting development or building for production. Next.js proxies /api requests. Only FastAPI needs database and JWT secrets. Sessions use browser sessionStorage.

Run `npm run lint` and `npm run build`, then `npm start` for production.

Design adapted from [Real-time Slot Booking System by AKASH](https://www.figma.com/community/file/1676325780564727443/real-time-slot-booking-system) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). AgriQueue separates farmer and admin workflows, uses live procurement records and replaces demo metrics with booking and capacity data. Local Outfit and DM Serif Display fonts include their licenses in app/fonts.
