# HOUSE BOY – Stage 8.7: Zero-Cost Deployment & Integration Readiness Report

**Project:** House Boy (`house-boy`, Firebase project `house-boy-85244`)  
**Previous Stage:** Stage 8.6 – Admin & Worker Booking Management UI  
**Live Admin Hosting URL:** https://house-boy-85244.web.app  
**Status:** Admin SPA Built, Deployed to Firebase Hosting (Spark Free Tier), and HTTP-Verified; Live Backend API Deployment Pending

---

## 1. Existing Architecture & Repository Audit

- **Repository Identity:** `e:\HouseBoy` is the **House Boy** home-services booking platform monorepo (`package.json`: `"name": "house-boy"`), not EDU YOU.
- **Admin Frontend (`apps/admin`, `@house-boy/admin`):**
  - **Framework:** Vite `6.2.0` + React `19.3.0` + React Router `7.2.0` (`BrowserRouter`) + Tailwind CSS + TanStack Query + Zustand + Axios + Firebase Web SDK `13.4.0`.
  - **Build Output:** `apps/admin/dist/` via `tsc --noEmit && vite build`.
  - **Server-Side Dependencies:** None. Pure client-side SPA.
  - **Routes (`apps/admin/src/app/router/AppRouter.tsx`):** `/login` (public), `/`, `/dashboard`, `/customers`, `/workers`, `/services`, `/bookings`, `/payments`, `/reports`, `/settings` (protected by `AdminLayout`), and `*` fallback.
- **Backend (`apps/api`, `@house-boy/api`):**
  - **Stack:** Node.js + Express + Prisma ORM (`@prisma/client` 6.4.1) + MySQL 8.0 + Firebase Admin SDK `13.1.0`.
  - **Current Environment:** Local-only (`VITE_API_URL=http://localhost:4000/api/v1` in `apps/admin/.env`; `EXPO_PUBLIC_API_URL=http://10.26.6.57:4000/api/v1` in `apps/mobile/.env`). No Cloudflare Worker backend exists in this repository.
- **Pre-existing Deployment Files:** `firebase.json`, `.firebaserc`, `wrangler.toml`, and `apps/admin/Dockerfile` did not exist prior to Stage 8.7.

---

## 2. Static Hosting Compatibility Assessment

- **Compatible with Firebase Hosting (Spark Free Tier):** **Yes.**
  - `@house-boy/admin` compiles to static HTML, JS, CSS, and brand assets in `apps/admin/dist/`.
  - Requires a catch-all SPA rewrite (`"**" -> "/index.html"`) so deep links (e.g., `/bookings`, `/login`) and browser refreshes resolve cleanly.
  - No service-account credentials or private keys are used in `apps/admin`; only public Firebase Web SDK configuration (`VITE_FIREBASE_*`) is bundled.
- **Cloudflare Workers Alternative:** Not required for the Admin frontend because static Firebase Hosting is fully compatible.

---

## 3. Configuration Changes Implemented

1. **Firebase Project & Hosting Configuration:**
   - Created `.firebaserc` targeting `house-boy-85244`.
   - Created `firebase.json` serving `apps/admin/dist` for site `house-boy-85244` with SPA rewrite `** -> /index.html`, immutable caching on `/assets/**`, and `no-cache, no-store, must-revalidate` on `/index.html`.
2. **Production API URL Safeguard (`apps/admin/src/lib/axios.ts` & `apps/admin/.env.production`):**
   - Updated `apps/admin/src/lib/axios.ts` so `http://localhost:4000/api/v1` is only used as a fallback in `import.meta.env.DEV` (`''` in production when `VITE_API_URL` is unset).
   - Created `apps/admin/.env.production` with `VITE_API_URL=` (empty) so `vite build` does not embed `http://localhost:4000/api/v1` from `apps/admin/.env` into production JS bundles.
3. **Zero-Cost Constraints Preserved:**
   - Google Cloud billing was **not** enabled.
   - Firebase remains on the **Spark** free tier (`firebase deploy --only hosting` only).
   - No Cloud Run, paid hosting, or paid database services were introduced.

---

## 4. Build, Verification & Regression Results

### Admin Build & Bundle Audit
- `pnpm --filter @house-boy/admin run build` (`tsc --noEmit && vite build`): **Passed** (`57` files generated in `apps/admin/dist/`).
- Bundle scan on `apps/admin/dist/assets/*` for `localhost:4000`, `PRIVATE KEY`, and `firebase-adminsdk`: **0 matches**.

### Typecheck, Lint & API Tests
- `pnpm --filter @house-boy/admin run lint` (`eslint .`): **Passed**.
- `pnpm -r run typecheck`:
  - `packages/shared`: **Passed**
  - `apps/admin`: **Passed**
  - `apps/api`: **Passed**
  - `apps/mobile`: **Failed (pre-existing)** on `app/(worker)/index.tsx(132,13)` and `(221,25)` (`"/(worker)/booking-detail"` not in generated Expo Router `typedRoutes` union).
- `pnpm --filter @house-boy/api run test` (with local loopback socket binding enabled): **Passed** (`13/13` test suites, `131/131` tests passing).

### Deployment & Live HTTP Verification
- `firebase use house-boy-85244` && `firebase deploy --only hosting`: **Succeeded** (`57` files uploaded to `https://house-boy-85244.web.app`).
- Live HTTP checks against `https://house-boy-85244.web.app`:
  - `GET /` -> **HTTP 200** (`1397` bytes)
  - `GET /login` -> **HTTP 200** (`1397` bytes)
  - `GET /bookings` -> **HTTP 200** (`1397` bytes, confirming SPA rewrite)
  - `GET /brand/house-boy-horizontal.svg` -> **HTTP 200** (`368734` bytes)

---

## 5. Verification Status Matrix

| Area | Status | Notes |
| :--- | :--- | :--- |
| Firebase Hosting & SPA Config | **Implemented & Deployed** | `firebase.json`, `.firebaserc`, `apps/admin/.env.production` |
| Localhost Leak Prevention | **Built & Verified** | 0 occurrences of `localhost:4000` in `apps/admin/dist/assets/*` |
| Admin Static Production Build | **Built** | `tsc --noEmit && vite build` passed |
| Firebase Hosting Deployment | **Deployed** | Live at `https://house-boy-85244.web.app` (Spark free tier) |
| Live HTTP & Deep-Link Rewrite | **Live Verified** | `/`, `/login`, `/bookings`, and static brand SVG return HTTP 200 |
| API Regression Suite | **Locally Tested** | 13/13 suites (131/131 tests) passed |
| Browser Console / UI Inspection | **Not Verified** | Chrome remote debugging (`DevToolsActivePort`) was unavailable |
| Authenticated End-to-End Live Flow | **Blocked / Not Verified** | `@house-boy/api` + MySQL 8.0 has no deployed public HTTPS backend URL yet |

---

## 6. Free-Tier Constraints, Known Limitations & Remaining Blockers

1. **Public HTTPS Backend API Not Deployed (Primary Blocker):**
   - `@house-boy/api` is a Node.js + Express + Prisma + MySQL 8.0 service currently configured only for local development (`localhost:4000` / LAN `10.26.6.57:4000`).
   - Until `@house-boy/api` and MySQL are hosted on a public HTTPS endpoint and `VITE_API_URL` (plus `CORS_ORIGINS` including `https://house-boy-85244.web.app`) is configured, live login on `https://house-boy-85244.web.app` can authenticate with Firebase Auth, but `GET /api/v1/auth/me` and Admin dashboard API calls cannot reach a live backend.
2. **Browser DevTools Inspection:**
   - Automated Chrome DevTools verification could not attach because Chrome remote debugging was not enabled on the host machine.
3. **Mobile `typedRoutes` Typecheck:**
   - Pre-existing type error in `apps/mobile/app/(worker)/index.tsx` lines 132 and 221 (`"/(worker)/booking-detail"`).
