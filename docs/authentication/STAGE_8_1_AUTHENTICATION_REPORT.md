# House Boy — Stage 8.1: Backend Authentication & Authorization Architecture Report

## 1. Executive Summary

This report documents the design, implementation, and verification of the backend authentication and authorization foundation for **House Boy** (Stage 8.1), executed in accordance with:
- **Node.js 22 (LTS)**
- **Express.js 4.21**
- **TypeScript 5.8 / 6.0**
- **Firebase Authentication & Firebase Admin SDK 13.1**
- **Prisma ORM 6.4 (MySQL 8.0 Engine)**

The deployed schema and migration history remain strictly unchanged. All identity, role, and verification models (`User`, `UserRole`, `CustomerProfile`, `WorkerProfile`, `WorkerVerificationStatus`, `Role`, `UserStatus`) are leveraged as the definitive single source of truth in MySQL, while Firebase Authentication is used exclusively as a decentralized identity and token issuer.

---

## 2. Authentication Architecture

### 2.1 Decoupled Identity Model

```
+----------------------------------------------------------------------------------+
|                            AUTHENTICATION FLOW                                   |
+----------------------------------------------------------------------------------+
|                                                                                  |
|  [Client: Mobile / Web]                                                          |
|         |                                                                        |
|         | 1. Authenticate with Firebase Auth (Google / Phone / Email)            |
|         v                                                                        |
|  [Firebase Authentication]                                                       |
|         |                                                                        |
|         | 2. Issue short-lived cryptographically signed ID Token (JWT)           |
|         v                                                                        |
|  [Client: Mobile / Web]                                                          |
|         |                                                                        |
|         | 3. Send API Request with Header: Authorization: Bearer <id-token>      |
|         v                                                                        |
|  [Express Middleware: authenticate / requireAuth]                                 |
|         |                                                                        |
|         | 4. Verify ID Token signature, expiry & issuer via Firebase Admin SDK   |
|         | 5. Extract verified UID & decoded token claims                         |
|         v                                                                        |
|  [MySQL 8.0 via Prisma ORM]                                                      |
|         |                                                                        |
|         | 6. Query `users` by unique `firebase_uid` with roles & profiles         |
|         | 7. Validate account status: Reject suspended / inactive accounts        |
|         v                                                                        |
|  [Protected Controller Handler]                                                   |
|         |                                                                        |
|         | 8. Receive authoritative, trusted req.dbUser and req.user context      |
+----------------------------------------------------------------------------------+
```

### 2.2 Architectural Tenets
1. **Zero Client Trust:** Role information, account status, and verification state provided in request headers or body are strictly ignored and validated against Zod schemas that forbid client-side privilege overrides.
2. **Database as Single Source of Truth:** MySQL stores user status (`active`, `inactive`, `suspended`, `pending`), assigned roles (`customer`, `worker`, `admin`), and worker verification status (`pending`, `approved`, `rejected`, `suspended`).
3. **Multi-Role Capability:** A physical user may hold both `customer` and `worker` roles simultaneously in `user_roles`. Self-registration only ever grants the `customer` role. Admin roles can only be granted via the secure, offline `provision-admin.ts` CLI tool.
4. **Stateless Bearer Tokens:** No unnecessary local session/token tables are stored in the database. Firebase ID tokens remain valid until expiration; refresh tokens are revocable server-side on Firebase during logout.

---

## 3. Implemented Middleware Foundation

All middleware functions are implemented in [`apps/api/src/common/middleware/auth.middleware.ts`](file:///e:/HouseBoy/apps/api/src/common/middleware/auth.middleware.ts):

| Middleware | Purpose | Key Validations & Responses |
| :--- | :--- | :--- |
| `authenticate` | Verifies Bearer token from `Authorization` header | - Rejects missing header (`401 MISSING_BEARER_TOKEN`)<br>- Rejects empty token (`401 EMPTY_TOKEN`)<br>- Rejects expired / invalid token (`401 UNAUTHORIZED`)<br>- Rejects when Firebase unconfigured (`401 AUTH_SERVICE_UNCONFIGURED`)<br>- Attaches `req.user = DecodedIdToken` |
| `requireAuth` | Composes `authenticate` and loads the MySQL user record | - Resolves user by `firebaseUid` from MySQL (`401 USER_NOT_FOUND` if missing)<br>- Rejects suspended account (`403 ACCOUNT_SUSPENDED`)<br>- Rejects inactive account (`403 ACCOUNT_INACTIVE`)<br>- Attaches `req.dbUser = UserWithRelations` |
| `requireActiveUser` | Enforces active account lifecycle | - Rejects non-active status (`403 ACCOUNT_NOT_ACTIVE`) |
| `requireRole(...roles)` | Role-based authorization boundary | - Checks if `req.dbUser.userRoles` contains at least one of the specified roles (`customer`, `worker`, `admin`)<br>- Returns `403 FORBIDDEN_ROLE` on mismatch |
| `requireApprovedWorker` | Worker execution boundary | - Requires active account (`403 ACCOUNT_NOT_ACTIVE`)<br>- Requires `worker` role in `user_roles` (`403 WORKER_ROLE_REQUIRED`)<br>- Requires `workerProfile` entity (`403 WORKER_PROFILE_NOT_FOUND`)<br>- Requires `verificationStatus === 'approved'` and `isVerified === true` (`403 WORKER_VERIFICATION_PENDING / REJECTED / SUSPENDED / WORKER_NOT_APPROVED`) |
| `requireAdmin` | Platform management boundary | - Requires active account (`403 ACCOUNT_NOT_ACTIVE`)<br>- Requires database-backed `admin` role in `user_roles` (`403 ADMIN_ROLE_REQUIRED`) |

---

## 4. API Endpoints Specification

### 4.1 POST `/api/v1/auth/sync`

- **Purpose:** Synchronize an authenticated Firebase identity with MySQL user record.
- **Middleware:** `authenticate`, `validateRequest({ body: syncAuthSchema })`
- **Request Headers:** `Authorization: Bearer <firebase-id-token>`
- **Request Body (Optional / Partial):**
  ```json
  {
    "fullName": "Jane Doe",
    "email": "jane.doe@example.com",
    "phone": "+919876543210",
    "avatarUrl": "https://example.com/avatar.jpg",
    "preferredLanguage": "en",
    "emergencyContactName": "John Doe",
    "emergencyContactPhone": "+919876543211",
    "specialInstructions": "Call before arrival"
  }
  ```
- **Security & Integrity Safeguards:**
  - Extracts Firebase UID strictly from verified token (`req.user.uid`).
  - Rejects client attempts to specify `role: "admin"` with `400 VALIDATION_ERROR`.
  - Rejects client attempts to override `firebaseUid` or `status` with `400 VALIDATION_ERROR`.
  - For new accounts: assigns only `Role.customer` and creates initial `CustomerProfile`.
  - For existing accounts: updates profile attributes while preserving existing roles (`worker`, `admin`) and preserving existing `status`.
  - Checks for email conflict (`409 IDENTITY_CONFLICT`) if email is registered to another identity.
  - Checks for phone conflict (`409 PHONE_ALREADY_EXISTS`) if phone is registered to another identity.
  - Executes multi-table creation/updates inside an atomic `prisma.$transaction`.
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "User identity synchronized successfully",
    "data": {
      "id": "e45f94d2-3c88-4f01-a1e4-3d92419ec401",
      "firebaseUid": "fb-sample-uid-123",
      "fullName": "Jane Doe",
      "email": "jane.doe@example.com",
      "phone": "+919876543210",
      "avatarUrl": "https://example.com/avatar.jpg",
      "status": "active",
      "emailVerified": true,
      "phoneVerified": true,
      "roles": ["customer"],
      "customerProfile": {
        "id": "7b09c2e1-a012-45e6-b819-2f58e1c3905b",
        "preferredLanguage": "en",
        "emergencyContactName": "John Doe",
        "emergencyContactPhone": "+919876543211",
        "specialInstructions": "Call before arrival"
      },
      "workerProfile": null,
      "createdAt": "2026-11-24T03:50:00.000Z",
      "updatedAt": "2026-11-24T03:50:00.000Z"
    },
    "error": null
  }
  ```

### 4.2 GET `/api/v1/auth/me`

- **Purpose:** Return sanitized profile and role state of the current authenticated user.
- **Middleware:** `requireAuth`
- **Request Headers:** `Authorization: Bearer <firebase-id-token>`
- **Response `200 OK`:**
  - Returns safe presentation fields.
  - Excludes internal passwords, tokens, deleted flags, and KYC verification documents (`WorkerVerificationDocument` file URLs and document numbers are never exposed).
- **Error Responses:**
  - `401 Unauthorized`: Token invalid, expired, or user not yet synchronized (`USER_NOT_FOUND`).
  - `403 Forbidden`: Account is inactive (`ACCOUNT_INACTIVE`) or suspended (`ACCOUNT_SUSPENDED`).

### 4.3 POST `/api/v1/auth/logout`

- **Purpose:** Handle user logout and revoke Firebase refresh tokens server-side.
- **Middleware:** `authenticate`
- **Behavior:**
  - Calls `admin.auth().revokeRefreshTokens(uid)` when Firebase is configured.
  - Returns explicit notification that client application must clear its locally cached ID token.
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Logged out successfully. Authentication tokens must be discarded on the client side.",
    "data": {
      "tokensRevoked": true,
      "message": "Client application must clear the locally stored ID token. Firebase ID tokens remain valid until expiration."
    },
    "error": null
  }
  ```

---

## 5. Role and Permission Matrix

| Operation / Capability | Customer | Worker (Pending) | Worker (Approved) | Admin |
| :--- | :---: | :---: | :---: | :---: |
| Authenticate with Firebase & Sync (`/auth/sync`) | Yes | Yes | Yes | Yes |
| Retrieve Profile (`/auth/me`) | Yes | Yes | Yes | Yes |
| Access Customer Endpoints (`/customer/*`) | Yes | If dual-role | If dual-role | No* |
| Access Public Worker Endpoints | No | Yes | Yes | No* |
| Access Approved-Worker Endpoints (`requireApprovedWorker`) | No | **No (403)** | **Yes** | No* |
| Access Admin Endpoints (`requireAdmin`) | **No (403)** | **No (403)** | **No (403)** | **Yes** |
| Self-Assign Admin Privileges | **Blocked (400)** | **Blocked (400)** | **Blocked (400)** | **Blocked (400)** |

*\*Note: Unless the admin user has also been provisioned with the respective `customer` or `worker` role in `user_roles`.*

---

## 6. Worker Approval Rules

Worker activation and verification are implemented as strictly separate concepts:
1. **User Account Status (`users.status`):** Must be `active`. If the user is `suspended` or `inactive`, all access is blocked at the gateway level.
2. **Worker Role (`user_roles`):** User must hold `Role.worker`.
3. **Worker Profile (`worker_profiles`):** Profile row must exist.
4. **Verification Status (`worker_profiles.verification_status`):**
   - `pending`: Rejected with `403 WORKER_VERIFICATION_PENDING`.
   - `rejected`: Rejected with `403 WORKER_VERIFICATION_REJECTED`.
   - `suspended`: Rejected with `403 WORKER_VERIFICATION_SUSPENDED`.
   - `approved`: Allowed **only if** both `verificationStatus === 'approved'` **AND** `isVerified === true`.

---

## 7. Admin Provisioning Safeguards

Admin privileges are strictly guarded against elevation attacks:
1. **No Public Endpoint:** There is no API route that accepts admin creation or assignment.
2. **Validation Block:** The `/api/v1/auth/sync` Zod schema explicitly rejects `{ "role": "admin" }` with `400 VALIDATION_ERROR`.
3. **CLI Verification (`provision-admin.ts`):**
   - Requires explicit `--confirm` flag.
   - Requires valid Firebase UID.
   - Verifies UID exists in Firebase Authentication.
   - Creates or updates `user_roles` with `role: Role.admin`.
   - Preserves existing customer or worker roles without destructive mutation.

---

## 8. Verification & Test Suite Execution

### 8.1 Automated Test Suites (Jest & Supertest)

The test suite was executed against all units and integration paths:

| Test Suite File | Tests | Status | Scope |
| :--- | :---: | :---: | :--- |
| `tests/integration/auth.test.ts` | 17 | **PASS** | Token validation, sync, /me, conflict resolution, security sanitization, logout |
| `tests/integration/roles-auth.test.ts` | 12 | **PASS** | Customer limits, worker approval states, admin barriers, dual-role access |
| `tests/integration/health.test.ts` | 3 | **PASS** | Health and readiness probes with dependency checks |
| `tests/integration/error.test.ts` | 3 | **PASS** | Standardized 404, malformed JSON, and AppError serialization |
| `tests/unit/locking.test.ts` | 12 | **PASS** | Concurrency control, worker resource locks, business constraint checks |
| `tests/unit/provision-admin.test.ts` | 7 | **PASS** | Admin CLI provisioning safeguards and idempotency |
| `tests/unit/seed.test.ts` | 16 | **PASS** | Database seeders and catalog protections |
| `tests/unit/env.test.ts` | 3 | **PASS** | Environment variable validation |
| **Total** | **73** | **100% PASS** | **8 Suites, 73 Tests Passed** |

### 8.2 Build & Validation Results
- **Prisma Schema Validation:** `prisma validate` passed cleanly.
- **API Typecheck:** `tsc --noEmit` passed with 0 errors.
- **API Build:** `tsc` compiled to `./dist` with 0 errors.
- **Swagger Documentation:** Updated in `apps/api/src/docs/swagger.ts` covering `/auth/sync`, `/auth/me`, and `/auth/logout`.

---

## 9. Remaining Integration Requirements

1. **Client Mobile & Web Integration:** Integrate Firebase SDK token acquisition into mobile and admin frontends, attaching `Authorization: Bearer <id-token>` to all protected API calls.
2. **Worker Onboarding Workflow (Stage 8.2):** Implement document upload endpoints (`POST /api/v1/workers/documents`) using Firebase Storage signed URLs for KYC verification.
3. **Admin Verification Panel:** Connect the admin console to review worker verification documents and transition `WorkerVerificationStatus` from `pending` to `approved`.
