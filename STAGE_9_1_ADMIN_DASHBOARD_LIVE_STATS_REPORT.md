# Stage 9.1 Verification & Implementation Report: Admin Dashboard Live Statistics

## Executive Summary
Stage 9.1 successfully replaced all legacy hardcoded statistics on the House Boy Admin Dashboard (`apps/admin/src/features/dashboard/pages/DashboardPage.tsx`) with real-time, database-backed statistics retrieved through a dedicated, secure backend API endpoint (`GET /api/v1/admin/dashboard/stats`).

The MySQL database operates as the authoritative single source of truth. No mock numbers, hardcoded values, or fabricated metrics remain on the Admin Dashboard. Simulated demo payment transactions (`demo_simulation`) are strictly excluded from actual revenue aggregates at the database query level.

---

## 1. Root Cause of the Hardcoded Statistics
During Stage 4 (Frontend Foundation & Brand Kit Integration), `apps/admin/src/features/dashboard/pages/DashboardPage.tsx` was created as an initial UI shell demonstrating styling tokens, card layouts, and design components. Because the backend API and database schemas for customer profiles, worker verifications, bookings dispatch, and payments were slated for subsequent stages (Stages 8.1 - 8.6), the initial dashboard was left with static placeholder values (e.g. `1,248` customers, `86` workers, `3,420` bookings, `$128,450` revenue labeled "Demo Metric").

Stage 9.1 removes this technical debt completely, connecting the dashboard to live MySQL database records.

---

## 2. Files Created and Modified

### Backend (`apps/api`)
- `apps/api/src/modules/admin/admin-dashboard.service.ts` *(Created)*: Database aggregation service executing concurrent Prisma queries for customers, workers, bookings, and production revenue.
- `apps/api/src/modules/admin/admin-dashboard.controller.ts` *(Created)*: Express controller delegating to service and returning standardized API responses.
- `apps/api/src/modules/admin/admin-dashboard.routes.ts` *(Created)*: Express route guarded by `requireAuth` and `requireAdmin` middlewares.
- `apps/api/src/routes/index.ts` *(Modified)*: Registered `/admin/dashboard` sub-router on `/api/v1`.
- `apps/api/tests/unit/admin-dashboard-stats.test.ts` *(Created)*: Unit tests verifying accurate aggregation logic, zero counts on empty DB, and demo transaction exclusion.
- `apps/api/tests/integration/admin-dashboard-stats.test.ts` *(Created)*: Integration tests verifying role-based authorization (401 unauthenticated, 403 non-admin/customer/worker, 200 admin).

### Admin Frontend (`apps/admin`)
- `apps/admin/src/features/dashboard/api/dashboard.api.ts` *(Created)*: Typed API client calling `GET /admin/dashboard/stats` via `apiClient`.
- `apps/admin/src/features/dashboard/hooks/useAdminDashboardStats.ts` *(Created)*: React Query hook managing caching (`staleTime: 30s`), window refetch, and retry logic.
- `apps/admin/src/features/dashboard/pages/DashboardPage.tsx` *(Modified)*: Replaced all 4 static demo cards with 9 live database-backed cards, loading skeletons, error state with retry button, and refetch action.

---

## 3. API Endpoint and Response Structure

### Endpoint Details
- **Method**: `GET`
- **Path**: `/api/v1/admin/dashboard/stats`
- **Access**: Admin-only (`requireAuth` + `requireAdmin`)

### Response Structure (JSON)
```json
{
  "success": true,
  "message": "Admin dashboard statistics retrieved successfully",
  "data": {
    "customers": {
      "total": 42
    },
    "workers": {
      "total": 28,
      "pending": 5,
      "approved": 20,
      "rejected": 2,
      "suspended": 1
    },
    "bookings": {
      "total": 75,
      "pending": 8,
      "inProgress": 4,
      "completed": 50,
      "cancelled": 3
    },
    "revenue": {
      "actualRevenue": 15450.50,
      "currency": "INR",
      "isAvailable": true,
      "transactionCount": 25
    }
  }
}
```

---

## 4. Metric Explanations & Database Sources

| # | Dashboard Metric Card | Database Source / Query Details |
|---|---|---|
| 1 | **Total Customers** | `prisma.user.count({ where: { deletedAt: null, userRoles: { some: { role: 'customer' } } } })` |
| 2 | **Total Workers** | `prisma.workerProfile.groupBy({ by: ['verificationStatus'], _count: { _all: true } })` (Sum of all statuses) |
| 3 | **Pending Worker Approvals** | `WorkerVerificationStatus.pending` count from `worker_profiles` |
| 4 | **Total Bookings** | `prisma.booking.groupBy({ by: ['status'], _count: { _all: true } })` (Sum of all booking statuses) |
| 5 | **Pending Bookings** | `BookingStatus.pending` count from `bookings` |
| 6 | **In-Progress Bookings** | `BookingStatus.in_progress` count from `bookings` |
| 7 | **Completed Bookings** | `BookingStatus.completed` count from `bookings` |
| 8 | **Cancelled Bookings** | `BookingStatus.cancelled` count from `bookings` |
| 9 | **Actual Revenue** | `prisma.paymentTransaction.aggregate({ where: { status: 'captured', NOT: { paymentMethod: 'demo_simulation' } }, _sum: { amount: true }, _count: { _all: true } })` |

In addition, the Total Workers card displays a real-time status breakdown:
- Approved/Active: `stats.workers.approved`
- Pending: `stats.workers.pending`
- Inactive (Rejected + Suspended): `stats.workers.rejected + stats.workers.suspended`

---

## 5. Revenue Calculation & Demo Payment Exclusion
1. **Source of Truth**: `payment_transactions` joined with `payments`.
2. **Captured Transactions Only**: Only transactions with `TransactionStatus.captured` qualify as realized revenue.
3. **Demo Payment Exclusion**: `NOT: { paymentMethod: 'demo_simulation' }` strictly eliminates mock/simulated transactions generated in testing/demo mode from the financial revenue aggregate.
4. **Failure & Pending Exclusion**: Initiated, authorized, and failed transactions are excluded.
5. **Double-Counting Avoidance**: Aggregate operates directly over captured transactions using `_sum.amount`.
6. **Unavailable State Handling**: If revenue cannot be computed or database returns null sum, it reports zero (or null with `isAvailable: false` flag and explicit explanation).

---

## 6. Authentication and Authorization Details
- **Identity Derivation**: `requireAuth` validates the Firebase ID token in the `Authorization: Bearer <token>` header, then loads the active MySQL user account into `req.dbUser`.
- **Role Verification**: `requireAdmin` inspects `req.dbUser.userRoles` loaded from the database to confirm that the user has the `Role.admin` role.
- **Client Identity Rejection**: Client-supplied user/admin IDs are ignored; identity is resolved entirely from the authenticated session context.
- **Access Control Tests**:
  - Missing token: returns `401 Unauthorized` (`MISSING_BEARER_TOKEN`).
  - Customer token: returns `403 Forbidden` (`FORBIDDEN_ROLE`).
  - Worker token: returns `403 Forbidden` (`FORBIDDEN_ROLE`).
  - Admin token: returns `200 OK`.

---

## 7. Verification & Test Execution Results

### 1. API Unit Tests (`tests/unit/admin-dashboard-stats.test.ts`)
- `correctly aggregates customer, worker, booking, and revenue counts`: **PASS**
- `handles empty database safely with zero counts and zero revenue`: **PASS**
- `strictly excludes demo_simulation payments from actual revenue aggregate query`: **PASS**

### 2. API Integration Tests (`tests/integration/admin-dashboard-stats.test.ts`)
- `rejects unauthenticated requests with 401`: **PASS**
- `rejects non-admin customer requests with 403 Forbidden`: **PASS**
- `rejects non-admin worker requests with 403 Forbidden`: **PASS**
- `allows authorized admin to retrieve live statistics`: **PASS**

### 3. API Full Unit & Regression Suite
- 16 test suites: **16 passed, 16 total**
- 133 tests: **133 passed, 133 total**
- Includes demo payments, pricing, bookings lifecycle, worker availability, customer accounts, and notifications.

### 4. Admin Frontend Lint & Build Checks
- **TypeScript Typecheck**:
  - `pnpm --filter @house-boy/admin typecheck` -> **PASS (0 errors)**
  - `pnpm --filter @house-boy/api typecheck` -> **PASS (0 errors)**
- **ESLint**:
  - `pnpm --filter @house-boy/admin lint` -> **PASS (0 errors, 0 warnings)**
- **Vite Production Build**:
  - `pnpm --filter @house-boy/admin build` -> **PASS (Built in 6.11s, 0 errors)**

---

## 8. Confirmation of Schema & Scope Restrictions
- **Prisma Schema Intact**: No modifications made to `apps/api/prisma/schema.prisma`.
- **No Migrations**: No migrations created, applied, or altered.
- **No DB Push**: `prisma db push` was not executed.
- **No Sample Data Injected**: No mock rows inserted into MySQL.
- **Scope Confined**: Did not implement Reports, Settings, worker earnings, or Razorpay production secrets. Stage 9.1 is self-contained.
