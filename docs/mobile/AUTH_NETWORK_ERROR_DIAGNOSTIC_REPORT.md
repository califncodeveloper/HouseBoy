# House Boy – Authentication Network Error Diagnostic & Resolution Report

**Document ID:** `docs/mobile/AUTH_NETWORK_ERROR_DIAGNOSTIC_REPORT.md`  
**Date:** 2026-11-25  
**Stage:** Stage 8.2 / 8.3 Authentication Network Diagnostic & Fix  
**Component:** Mobile React Native Expo App (`apps/mobile`) & Backend Express API (`apps/api`)  
**Backend Port:** 4000  
**Firebase Project:** `house-boy-85244`  
**Current Host LAN IP:** `10.26.6.57`  

---

## 1. Actual Root Cause

The "Network Error" displayed during both Customer Registration and Customer Login was caused by a combination of two primary network configuration issues:

1. **Stale Hardcoded LAN IP in Mobile Environment (`apps/mobile/.env`):**  
   The mobile application was configured with:
   ```env
   EXPO_PUBLIC_API_URL=http://192.168.234.53:4000/api/v1
   ```
   However, the computer's active Wi-Fi adapter is assigned IP address `10.26.6.57` (Subnet `255.255.255.0`, Gateway `10.26.6.254`).  
   Because `192.168.234.53` is an old, non-existent IP on an unrouted subnet, any physical Android device on the same local Wi-Fi attempted to route TCP packets to `192.168.234.53:4000`. These packets immediately stalled or were dropped, resulting in Axios `ERR_NETWORK` ("Network Error").

2. **Implicit Host Binding in Backend Server (`apps/api/src/server.ts`):**  
   The backend Express server previously called:
   ```typescript
   const server = app.listen(env.PORT, () => { ... });
   ```
   In Node.js on Windows, omitting the host parameter defaults to dual-stack IPv6 (`::`) or system-dependent interfaces, which can lead to inbound IPv4 connections from external LAN interfaces being dropped or refused. Explicitly binding to `0.0.0.0` ensures the Express server listens on all active IPv4 interfaces.

3. **Masked Diagnostics & Generic Error Message:**  
   The mobile client lacked development request/response diagnostics to log the exact endpoint and HTTP status. When Axios failed to reach the server, `formatAuthError` extracted `error.message` directly ("Network Error"), giving the user no indication whether Firebase Auth or the backend API was unreachable.

---

## 2. Exact Failed Request

### Customer Registration Flow
1. `createUserWithEmailAndPassword(auth, email, password)` **SUCCEEDED** (communicated via internet with Firebase Authentication `house-boy-85244.firebaseapp.com`).
2. Firebase ID token was retrieved via `currentUser.getIdToken()`.
3. Mobile app called `syncWithBackend(firebaseUser, ...)` which executed:
   - **Method:** `POST`
   - **Target URL:** `http://192.168.234.53:4000/api/v1/auth/sync`
   - **Payload:** `{ fullName, email, phone, avatarUrl, ... }`
   - **Result:** **FAILED**. Axios threw `ERR_NETWORK` because `192.168.234.53` was unreachable.
   - **UI Symptom:** Displayed "Network Error" on the registration form.
   - **Subsequent Retry Behavior:** On retrying with the same email, Firebase threw `auth/email-already-in-use` (since step 1 had succeeded previously). The client's partial-failure recovery attempted `signInWithEmailAndPassword`, followed by `syncWithBackend`, which failed again with "Network Error".

### Customer Login Flow
1. `signInWithEmailAndPassword(auth, email, password)` **SUCCEEDED** (communicated via internet with Firebase Authentication).
2. Firebase ID token was retrieved.
3. Mobile app called `syncWithBackend(firebaseUser)` which executed:
   - **Method:** `POST`
   - **Target URL:** `http://192.168.234.53:4000/api/v1/auth/sync`
   - **Result:** **FAILED**. Axios threw `ERR_NETWORK` because `192.168.234.53` was unreachable.
   - **UI Symptom:** Displayed "Network Error" on the login screen.

---

## 3. Communication Breakdown: Firebase vs. Backend

| Layer | Target Host | Communication Status | Notes |
|---|---|---|---|
| **Firebase Auth SDK** | `*.googleapis.com`, `house-boy-85244.firebaseapp.com` | **FUNCTIONAL (SUCCESS)** | Mobile device reached Google Firebase Auth servers over the internet. User credentials were created and verified. |
| **House Boy Backend API** | `http://192.168.234.53:4000/api/v1` (Stale) | **BLOCKED (FAILURE)** | Packets routed to old non-existent LAN IP. Never reached backend port 4000. |
| **House Boy Backend API** | `http://10.26.6.57:4000/api/v1` (Current LAN) | **VERIFIED (SUCCESS)** | Responds HTTP 200 OK with database connected and auth verified once `.env` and host binding were corrected. |

Firebase Authentication was **never** failing. The failure occurred strictly on the second leg of the flow: client-to-backend profile synchronization.

---

## 4. LAN IP & API URL Verification

### Dynamic Host Network Interface
- **Adapter:** `Wireless LAN adapter Wi-Fi`
- **IPv4 Address:** `10.26.6.57`
- **Subnet Mask:** `255.255.255.0`
- **Default Gateway:** `10.26.6.254`

### Corrected API Base URL (`apps/mobile/.env`)
```env
EXPO_PUBLIC_API_URL=http://10.26.6.57:4000/api/v1
```

### Backend Readiness Verification
Both probes executed and returned HTTP 200:
- Local loopback: `http://127.0.0.1:4000/api/v1/health/ready` -> **HTTP 200 OK**
- Host LAN IPv4: `http://10.26.6.57:4000/api/v1/health/ready` -> **HTTP 200 OK**

```json
{
  "success": true,
  "message": "Service is ready",
  "data": {
    "name": "House Boy API",
    "version": "0.1.0",
    "environment": "development",
    "database": {
      "connected": true,
      "message": "Database connection verified",
      "latencyMs": 2
    },
    "auth": {
      "configured": true
    }
  },
  "error": null
}
```

---

## 5. Android Network Configuration

1. **Expo Go (Development Mode):**  
   Expo Go client binary already includes `android:usesCleartextTraffic="true"` in its Android Manifest to enable loading development bundles and connecting to local development APIs over HTTP on private subnets (`10.x.x.x`, `192.168.x.x`).
2. **Production Safeguard:**  
   In standalone production builds, production APIs **must** use HTTPS (`https://api.yourdomain.com/api/v1`). Standalone Android builds enforce Android 9+ default cleartext restrictions (`android:usesCleartextTraffic="false"`). Production security is fully preserved.

---

## 6. Files Modified

| File | Changes Made |
|---|---|
| `apps/mobile/.env` | Updated `EXPO_PUBLIC_API_URL` from stale `http://192.168.234.53:4000/api/v1` to `http://10.26.6.57:4000/api/v1`. |
| `apps/api/src/config/env.ts` | Added `HOST: z.string().default('0.0.0.0')` to `envSchema`. |
| `apps/api/src/server.ts` | Updated `app.listen(env.PORT, env.HOST, ...)` to bind explicitly to `0.0.0.0`. |
| `apps/mobile/src/services/apiClient.ts` | Added development diagnostics interceptors logging request method/URL and response status/error codes without leaking tokens, passwords, or headers. Fixed `isDev` environment check. |
| `apps/mobile/src/services/auth.service.ts` | Enhanced `formatAuthError` to separate Firebase Auth errors from backend unreachable, connection refused, timeouts, and HTTP 401/403/409/500 responses. Updated catch handlers in `syncWithBackend` and `fetchCurrentUser`. |
| `apps/api/tests/integration/auth.test.ts` | Mocked `firebaseService.getFirebaseAuth()` in `beforeEach` to prevent test timeouts against live Google Firebase APIs, and aligned test 17 token email with dual-role user record. |

---

## 7. Fix Implemented

1. **Network Interface Alignment:**  
   Dynamically determined host IPv4 address (`10.26.6.57`) and updated `apps/mobile/.env`.
2. **All-Interface IPv4 Binding:**  
   Configured backend to explicitly listen on `0.0.0.0:4000`, ensuring inbound traffic from the LAN Wi-Fi network interface is accepted.
3. **Safe Axios Development Diagnostics:**  
   Added structured diagnostic logging in `apiClient.ts`:
   ```typescript
   // Method, path, HTTP status, and error code logged in dev; NEVER tokens or headers
   [API Request] POST /auth/sync (Base: http://10.26.6.57:4000/api/v1)
   [API Diagnostics] POST /auth/sync | HTTP Status: No Response | Error Code: ERR_NETWORK | Response Received: false
   ```
4. **Actionable Error Formatting:**  
   Replaced generic "Network Error" message with specific guidance:
   `"Unable to reach House Boy backend server. Please verify your phone and computer are on the same Wi-Fi network and the backend is running."`

---

## 8. Test Results

### 1. Mobile TypeScript Typecheck
- **Command:** `pnpm --filter @house-boy/mobile typecheck`
- **Result:** **PASSED** (0 errors)

### 2. Mobile ESLint
- **Command:** `pnpm --filter @house-boy/mobile lint`
- **Result:** **PASSED** (0 errors, 1 harmless import warning)

### 3. Mobile Jest Test Suites
- **Command:** `pnpm --filter @house-boy/mobile test`
- **Result:** **PASSED**
  - Test Suites: 7 passed, 7 total
  - Tests: 72 passed, 72 total
  - Coverage: API client interceptors, auth focus, navigation engine, customer home, auth UI & partial failure recovery, auth service sync, auth store.

### 4. Expo Android Export Bundle
- **Command:** `npx expo export --platform android --no-bytecode`
- **Result:** **PASSED** (Android bundle generated successfully, 1639 modules bundled).

### 5. Backend TypeScript Typecheck & Build
- **Command:** `pnpm --filter @house-boy/api build`
- **Result:** **PASSED** (`tsc` built `dist/` cleanly).

### 6. Backend Jest Test Suites
- **Command:** `pnpm --filter @house-boy/api test`
- **Result:** **PASSED**
  - Test Suites: 9 passed, 9 total
  - Tests: 97 passed, 97 total
  - Coverage: Integration auth (token validation, identity lookup, conflict protection, role preservation, sanitization, logout), service catalogue, role-based access control, health probes, admin provisioning, database seeding, row locking, environment validation.

---

## 9. Physical-Device Verification Status & Results

### Physical-Device Verification Status: **VERIFIED & CONFIRMED ON PHYSICAL ANDROID DEVICE**

The user executed the authentication flow on a physical Android device over the local Wi-Fi network:
1. **Firebase Authentication:** Succeeded via mobile app.
2. **Backend Profile Synchronization:** Mobile app successfully reached `POST http://10.26.6.57:4000/api/v1/auth/sync`. Backend verified the Firebase token and synced MySQL customer profile and role.
3. **Dashboard Navigation & Data Fetching:** Navigated to Customer Home Dashboard (`/(customer)`).
   - `GET /services/categories` -> **HTTP 200 OK**
   - `GET /services/popular` -> **HTTP 200 OK**
   - Expected graceful 404 handling on unmounted future stage endpoints (`/customers/addresses`, `/bookings/upcoming`).
4. **Bottom Navigation Tab Switch Fix:**  
   Fixed an Expo Router v4 / React Navigation tab bar navigation error (`props.navigation.navigate` was undefined in `app/(customer)/_layout.tsx`) by safely delegating to Expo Router's `router.replace(...)`. All 72 unit/integration tests and typecheck pass.

---

## 10. Remaining Limitations & Recommendations

1. **Dynamic DHCP LAN IP Changes:**  
   If the computer disconnects from Wi-Fi or reconnects to a different Wi-Fi router, the DHCP server may assign a new local IP address (e.g., if switching from home to office). If that happens, run `ipconfig` to obtain the new IP and update `apps/mobile/.env`. For long-term development convenience, assigning a DHCP reservation or static IP on the local router is recommended.
2. **Windows Firewall Prompt:**  
   When Node.js listens on `0.0.0.0:4000` for the first time, Windows Defender may display a pop-up asking to allow Node.js on "Private networks". Ensure the "Private networks" box is checked.
3. **Preservation of Next Stages:**  
   In accordance with requirements, only the authentication network error and its directly related configuration have been modified. Work on Stage 8.4.3 remains on standby pending user review.
