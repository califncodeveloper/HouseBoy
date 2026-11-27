# House Boy – Worker Role Management & Mobile App Audit Report

**Date**: 2026-11-26  
**Document Version**: 1.0.0  
**Project**: House Boy (Home Care Services Platform)  
**Task Focus**: Customer/Worker Role Conversion Fix, Navigation Repair & Complete Worker Mobile Audit  

---

## 1. Executive Summary

This audit and repair operation investigated the Customer/Worker role conversion problem, repaired the underlying authentication synchronization and mobile routing architectures, established seamless dual-role switching between Customer Mode and Worker Mode, fixed the worker availability scheduling engine, and performed a comprehensive screen-by-screen audit across the entire worker mobile experience (`apps/mobile/app/(worker)/`).

All fixes strictly adhere to the project's data safety rules:
- **Zero Prisma schema modifications**.
- **No `prisma db push` or migrations executed**.
- **Zero data loss, user deletions, or role overwrites**.
- **Authoritative MySQL role enforcement retained**.

All test suites pass completely across backend integration tests (312/312 tests passing) and mobile test suites (175/175 tests passing), with clean builds across shared packages, backend API, admin web console, and mobile linting.

---

## 2. Root Cause of Customer UI Redirection & Role Assignment

### Root Cause 1: Backend `/auth/sync` Enforced Customer Role on Existing Worker Accounts
In `apps/api/src/modules/auth/auth.service.ts`:
- When a user authenticated with Firebase and initiated `/api/v1/auth/sync`, the code executed:
  ```typescript
  const hasCustomerRole = existingUserByUid.userRoles.some((r) => r.role === Role.customer);
  if (!hasCustomerRole) {
    await tx.userRole.create({ data: { userId: existingUserByUid.id, role: Role.customer } });
  }
  ```
- **The Issue**: Every time an existing pure worker account called `/auth/sync` (such as upon sign-in or session token refresh), the backend silently created a `Role.customer` record for that worker in MySQL. Consequently, the worker was converted into a multi-role user against their intent.

### Root Cause 2: Root Routing Fallback Biased Toward Customer
In `apps/mobile/app/index.tsx`:
```typescript
if (roles.includes(UserRole.CUSTOMER)) {
  router.replace('/(customer)/(tabs)');
} else if (roles.includes(UserRole.WORKER)) {
  router.replace('/(worker)');
}
```
- Because Root Cause 1 forced `Role.customer` into MySQL, `roles.includes(UserRole.CUSTOMER)` was always evaluated as `true`.
- The root index screen immediately directed the worker into `/(customer)/(tabs)`. Even if the user navigated to Worker screens, any app reload or cold start redirected them back to the Customer UI.

### Root Cause 3: Mobile Auth Store Active Role Selection Defaulted to Customer
In `apps/mobile/src/store/auth.store.ts`:
```typescript
if (state.activeRole && roles.includes(state.activeRole)) {
  newActiveRole = state.activeRole;
} else if (isCustomer) {
  newActiveRole = UserRole.CUSTOMER;
} else if (isWorker) {
  newActiveRole = UserRole.WORKER;
}
```
- If `activeRole` was not previously set or was rehydrated without a persisted choice, it always prioritized `UserRole.CUSTOMER`, completely ignoring the user's current work context.

### Root Cause 4: Missing Layout Guard in Worker Navigation Stack
In `apps/mobile/app/(worker)/_layout.tsx`:
- The layout was a plain `<Stack screenOptions={{ headerShown: false }} />` without route protection guards, whereas `(customer)/_layout.tsx` strictly checked authentication and customer role.

---

## 3. Implemented Corrections

### A. Backend Role Assignment & Auth Synchronization (`auth.service.ts`)
- Modified `/api/v1/auth/sync` to only grant `Role.customer` when a newly registered user has **zero** existing roles.
- If an existing user has a `worker` or `admin` role, `/auth/sync` strictly preserves all existing roles in MySQL and does **not** force-add the customer role.
- Customer-to-Worker onboarding via `POST /api/v1/workers/profile` (`workers.service.ts`) adds `Role.worker` alongside `Role.customer`, preserving existing addresses, customer profile, past bookings, and payments under the same Firebase UID and MySQL User ID.

### B. Mobile Store Active Role & Persistence (`auth.store.ts`)
- Integrated `@react-native-async-storage/async-storage` with the key `@houseboy:active_role`.
- `setActiveRole` safely persists the user's selected mode across app restarts while strictly allowing only roles authorized by the backend profile.
- `clearSession` cleans up the persisted active role on logout.
- Default fallback now checks whether the user has only a worker role, directing them strictly to `UserRole.WORKER`.

### C. Root Navigation Guard Repair (`app/index.tsx` & `(worker)/_layout.tsx`)
- In `app/index.tsx`:
  - If `activeRole === UserRole.WORKER && roles.includes(UserRole.WORKER)`, navigates to `/(worker)`.
  - If `activeRole === UserRole.CUSTOMER && roles.includes(UserRole.CUSTOMER)`, navigates to `/(customer)/(tabs)`.
  - If user is pure worker (`!roles.includes(UserRole.CUSTOMER)`), routes directly to `/(worker)`.
  - If user is pure customer (`!roles.includes(UserRole.WORKER)`), routes directly to `/(customer)/(tabs)`.
- In `app/(worker)/_layout.tsx`:
  - Added an authentication and worker role verification guard. Unauthenticated users or non-workers are redirected to `/(auth)`.

### D. Dual-Role Switching UI
- **Customer Profile Screen** (`apps/mobile/app/(customer)/(tabs)/profile.tsx`):
  - Added a dedicated "Switch to Worker Mode" action card for users holding both `customer` and `worker` roles.
  - Users without worker roles see the existing "Become a Service Worker" onboarding shortcut.
- **Worker Profile Screen** (`apps/mobile/app/(worker)/profile.tsx`):
  - Added an "Account Actions" section with a "Switch to Customer Mode" button for dual-role users.
  - Added a "Sign Out" button with confirmation.
- Mode switching preserves authentication state, updates `activeRole`, persists to AsyncStorage, and seamlessly switches navigation stacks without re-authenticating or altering database roles.

---

## 4. Worker Availability Bug Investigation & Audit

### Availability Engine Architecture:
1. **Backend Endpoints**:
   - `GET /api/v1/workers/availability`: Retrieves 7-day schedule (dow 0..6).
   - `PUT /api/v1/workers/availability`: Atomically replaces weekly schedule for the worker.
   - `POST /api/v1/workers/availability/exceptions`: Adds leave or custom hours.
   - `DELETE /api/v1/workers/availability/exceptions/:id`: Cancels an exception.
2. **Identified Issue & Fix**:
   - In `apps/mobile/app/(worker)/availability.tsx`:
     - The verification status check was strictly expecting uppercase `WorkerVerificationStatus.APPROVED`. If the backend DTO returned lowercase `'approved'`, the UI disabled the save action.
     - Added case-insensitive normalization:
       ```typescript
       const rawStatus = (profile?.verificationStatus as string | undefined)?.toLowerCase();
       const isApproved = (rawStatus === 'approved' || profile?.verificationStatus === WorkerVerificationStatus.APPROVED) && Boolean(profile?.isVerified);
       ```
     - Ensured all 7 days (0..6) are serialized into the payload and disabled days send empty periods to satisfy backend validation schema.
     - Added comprehensive error extraction displaying server validation errors directly in `HBAlert`.

---

## 5. Worker Screen-by-Screen Audit

| Screen Route | File | Key Capabilities Verified | Status |
|---|---|---|---|
| **Worker Dashboard** | `app/(worker)/index.tsx` | Availability status banner, today's schedule, upcoming jobs count, active offers count, notification drawer, profile link | ✅ Verified & Connected |
| **Booking Offers** | `app/(worker)/offers.tsx` | Active offers list, countdown timer, accept job confirmation, rejection modal with mandatory reason, expired offer handling | ✅ Verified & Connected |
| **My Jobs** | `app/(worker)/jobs.tsx` | Tabbed filter (Upcoming, In Progress, Completed, Cancelled), pagination, pull-to-refresh, navigation to detail | ✅ Verified & Connected |
| **Job Details** | `app/(worker)/booking-detail.tsx` | Booking reference, customer info, address snapshot, scheduled slot, "Start Service", "Mark Completed", status history | ✅ Verified & Connected |
| **Availability** | `app/(worker)/availability.tsx` | 7-day schedule, split shift periods, time validation, full-day & partial leave creation, leave cancellation | ✅ Verified & Connected |
| **Worker Profile** | `app/(worker)/profile.tsx` | Personal/professional details, skills selector, verification status badge, admin feedback reason, document upload, mode switcher, sign out | ✅ Verified & Connected |
| **Worker Onboarding** | `app/(worker)/onboarding.tsx` | 5-step registration wizard (personal, trade experience, services, coverage area, document upload with magic byte check) | ✅ Verified & Connected |
| **Worker Earnings** | Integrated component `EarningsSummaryCard.tsx` | Displays honest unavailable state with policy explanation (no fabricated payout numbers) | ✅ Verified & Compliant |

---

## 6. Files Modified

| File | Nature of Changes |
|---|---|
| `apps/api/src/modules/auth/auth.service.ts` | Fixed `/auth/sync` to preserve existing roles without force-assigning `Role.customer` to pure workers. |
| `apps/mobile/src/store/auth.store.ts` | Added `AsyncStorage` persistence for `activeRole`, fixed fallback precedence, and updated `clearSession`. |
| `apps/mobile/app/index.tsx` | Repaired root navigation router to respect `activeRole` and route workers to `/(worker)`. |
| `apps/mobile/app/(worker)/_layout.tsx` | Added protected route guard ensuring only authenticated workers access worker screens. |
| `apps/mobile/app/(customer)/(tabs)/profile.tsx` | Added dual-role "Switch to Worker Mode" action card and role switcher styling. |
| `apps/mobile/app/(worker)/profile.tsx` | Added dual-role "Switch to Customer Mode" action and "Sign Out" button. |
| `apps/mobile/app/(worker)/availability.tsx` | Fixed verification status case sensitivity and schedule payload synchronization. |
| `apps/mobile/tests/role-management.test.ts` | Created new regression test suite covering all 15 customer/worker role requirements. |

---

## 7. Database Safety Confirmation

- **Prisma Schema**: Unchanged.
- **Database Migrations**: No migrations created or applied.
- **Schema Push**: `prisma db push` was NOT executed.
- **Data Integrity**: Existing users, customer profiles, addresses, bookings, and payments are strictly preserved.
- **MySQL Authoritative Roles**: Role records in `user_roles` remain the single source of truth.

---

## 8. Test Results Summary

### Mobile Test Suite (`apps/mobile`)
- **Total Test Suites**: 20 passed, 20 total.
- **Total Tests**: 175 passed, 0 failed.
- **Coverage**: Includes new `role-management.test.ts` covering login, role preservation, pending/approved/suspended states, dual-role switching, escalation denial, and session clearing.

### Backend Test Suite (`apps/api`)
- **Total Test Suites**: 28 passed, 28 total.
- **Total Tests**: 312 passed, 0 failed.
- **Coverage**: Covers auth synchronization, RBAC middleware, worker onboarding, availability scheduling, and booking lifecycle execution.

### Monorepo Builds & Linting
- Shared package build (`@house-boy/shared`): Passed (`tsc`).
- Admin console build (`@house-boy/admin`): Passed (`vite build`).
- API backend build (`@house-boy/api`): Passed (`tsc`).
- Mobile lint (`@house-boy/mobile`): 0 errors.
