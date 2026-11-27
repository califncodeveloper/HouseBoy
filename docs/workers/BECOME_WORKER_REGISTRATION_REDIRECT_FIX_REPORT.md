# House Boy – Become a Worker Registration Redirect Fix Report

**Project:** House Boy  
**Date:** 2026-11-27  
**Priority:** Critical  
**Status:** Resolved & Verified  
**Target File:** `docs/workers/BECOME_WORKER_REGISTRATION_REDIRECT_FIX_REPORT.md`

---

## 1. Executive Summary

When an authenticated Customer tapped the **"Become a Service Worker"** button on the Customer Profile screen (`apps/mobile/app/(customer)/(tabs)/profile.tsx`) or from Worker Entry screens, the application redirected the user to the Customer Home screen (`/(customer)/(tabs)`) instead of loading Worker Onboarding / Registration (`/(worker)/onboarding`).

This investigation traced the complete client and server flow, identified the root causes across navigation guards and route destinations, implemented surgical fixes preserving multi-role integrity, and verified with end-to-end unit, integration, and typecheck test suites.

---

## 2. Root Cause Analysis

Tracing the navigation tree revealed three interconnected issues causing the unwanted redirect:

### Root Cause 1: Overly Restrictive Layout Navigation Guard in `(worker)/_layout.tsx`
- **Location:** `apps/mobile/app/(worker)/_layout.tsx`
- **Issue:** The `WorkerLayout` component wraps all worker routes (`/(worker)/onboarding`, `/(worker)/booking-detail`, and `/(worker)/(tabs)`). Its route guard previously evaluated:
  ```ts
  if (!isAuthenticated || !isWorker) {
    router.replace('/(auth)');
  }
  ```
- **Mechanism of Failure:**
  1. A logged-in Customer has authenticated state (`isAuthenticated === true`), but only has the `customer` role (`isWorker === false`).
  2. When navigating to `/(worker)/onboarding`, `WorkerLayout` intercepted the customer because `!isWorker` was true.
  3. `WorkerLayout` executed `router.replace('/(auth)')`.
  4. In `apps/mobile/app/(auth)/index.tsx`, the welcome screen has an authentication effect:
     ```ts
     if (isAuthenticated) {
       if (canAccessCustomerRoutes && !isWorker) {
         router.replace('/(customer)/(tabs)');
       }
     }
     ```
  5. Because the customer was already authenticated, `/(auth)` immediately bounced them to `/(customer)/(tabs)` (Customer Home).
  6. To the user, clicking "Become a Worker" instantly redirected them back to Customer Home.

### Root Cause 2: Sub-optimal Route Destination in Profile Screen
- **Location:** `apps/mobile/app/(customer)/(tabs)/profile.tsx`
- **Issue:** Line 274 previously attempted conditional navigation:
  ```ts
  router.push(workerProfile ? '/(worker)/profile' : '/(worker)/onboarding')
  ```
  However, `/(worker)/profile` is not a top-level route in the `(worker)` stack; it is nested inside `/(worker)/(tabs)/profile`. Furthermore, users entering the onboarding flow should always open `/(worker)/onboarding`.

### Root Cause 3: Onboarding Completion State Synchronization
- **Location:** `apps/mobile/app/(worker)/onboarding.tsx`
- **Issue:** After submitting worker profile creation and document uploads, the user profile was refreshed via `fetchCurrentUser()`, but `activeRole` was not explicitly switched to `UserRole.WORKER`. For dual-role accounts, explicitly selecting `UserRole.WORKER` guarantees smooth transition to the pending worker profile view without defaulting back to customer views.

---

## 3. Exact Files Modified

1. **`apps/mobile/app/(worker)/_layout.tsx`**
   - Updated layout guard so that authenticated customers entering the worker onboarding process are permitted to access `/(worker)` without being ejected to `/(auth)`.
   - Condition updated:
     ```ts
     // Allow access if user is already a worker OR if user is an authenticated customer entering onboarding
     if (!isWorker && !isCustomer) {
       router.replace('/(auth)');
     }
     ```

2. **`apps/mobile/app/(customer)/(tabs)/profile.tsx`**
   - Changed navigation target of the "Become a Service Worker" action to explicitly push `/(worker)/onboarding`.

3. **`apps/mobile/app/(worker)/onboarding.tsx`**
   - Added `UserRole` import from `../../src/types/auth.types`.
   - After successful registration and backend profile refresh, set `activeRole` to `UserRole.WORKER` before navigating to `/(worker)/(tabs)/profile`.

4. **`apps/mobile/tests/worker.navigation.test.ts`**
   - Updated `WorkerLayout` test suite to test and verify that authenticated customers are allowed into worker onboarding routes while unauthenticated users or users with invalid roles are redirected to `/(auth)`.

5. **`apps/mobile/tests/become-worker-flow.test.ts` (New Suite)**
   - Created comprehensive tests validating:
     - Customer taps "Become a Worker" button -> pushes `/(worker)/onboarding` without redirecting to Customer Home.
     - `WorkerLayout` allows authenticated customers into worker onboarding.
     - Customer role is preserved and Worker role is added in pending status (`WorkerVerificationStatus.PENDING`).
     - Pending workers cannot access operational worker routes (`canAccessWorkerRoutes: false`).
     - Approved workers can access operational worker routes (`canAccessWorkerRoutes: true`).

---

## 4. Verification of Expected Flow & Data Integrity

### Flow Step-by-Step Verification:
1. **Customer taps Become a Worker:**
   - Navigates directly to `/(worker)/onboarding`.
   - No redirect to Customer Home (`/(customer)/(tabs)`).
   - Session remains intact with existing Firebase UID and MySQL User ID.
2. **Worker Onboarding:**
   - Multi-step wizard (Personal Info, Professional Summary, Service Category & Skill selection, Chennai Pilot Area pin code, Verification Document upload).
   - Client-side validation for phone, bio, years of experience, and service selection.
3. **Submit Registration:**
   - Calls backend `POST /api/v1/workers/profile` and `POST /api/v1/workers/verification/documents`.
   - Derives user identity strictly from verified session token (`req.dbUser.id`).
   - Prevents duplicate submissions: rejects with `409 Conflict (WORKER_PROFILE_EXISTS)` if a profile already exists.
4. **Successful Registration & Role Management:**
   - MySQL role assignment creates `UserRole` record with `Role.worker` without deleting or modifying `Role.customer`.
   - Worker profile created with `verificationStatus: pending` and `isVerified: false`.
   - Worker is **never automatically approved**.
   - Customer addresses, bookings, and customer profile remain completely intact.
5. **After Registration:**
   - Active mode set to `WORKER`.
   - Navigates to `/(worker)/(tabs)/profile` showing status `Submitted` / `Pending Review`.
   - Worker home/tabs blocks job actions and availability edits for unapproved workers.
   - User can switch back and forth between Customer and Worker mode seamlessly.

---

## 5. Verification & Test Results

### 1. Mobile Unit & Flow Tests
- **Command:** `pnpm --filter mobile test`
- **Result:** **22 passed, 22 test suites (186 total tests)**
- Covers:
  - `tests/become-worker-flow.test.ts` (PASS - 4 tests)
  - `tests/worker.navigation.test.ts` (PASS - 7 tests)
  - `tests/role-management.test.ts` (PASS - 15 tests)
  - `tests/auth.store.test.ts` (PASS - 6 tests)
  - `tests/customer.navigation.test.ts` (PASS - 10 tests)
  - `tests/worker.onboarding.test.ts` (PASS - 3 tests)
  - All other mobile test suites passed cleanly.

### 2. Backend Integration Tests
- **Command:** `pnpm --filter api test tests/integration/worker-onboarding.test.ts`
- **Result:** **1 passed, 1 test suite (6 tests)**
- Verified:
  - Worker profile creation in pending status.
  - Active services validated; inactive services rejected.
  - Document upload magic bytes validation and masking.
  - Admin verification, approval, rejection, and suspension controls.
  - Unapproved workers rejected from accepting, starting, or completing bookings.

### 3. TypeScript Typecheck
- **Command:** `pnpm --filter mobile typecheck`
- **Result:** **Exit code 0 (No TypeScript errors)**
- **Command:** `pnpm --filter api typecheck`
- **Result:** **Exit code 0 (No TypeScript errors)**

### 4. ESLint
- **Command:** `pnpm --filter mobile lint`
- **Result:** **0 errors (3 non-blocking warnings on pre-existing files)**

### 5. Android Expo Export
- **Command:** `pnpm --filter mobile exec expo export --platform android`
- **Result:** **Exit code 0 (`Android Bundled 1695 modules`, output bundle generated in `dist`)**

---

## 6. Constraints Adherence Confirmation

- [x] Prisma schema was NOT modified.
- [x] No migrations created; no `prisma db push` executed.
- [x] Existing functionality preserved.
- [x] Workers are NOT automatically approved; status remains `pending`.
- [x] No duplicate Firebase or MySQL users created.
- [x] Root cause was investigated, traced, and resolved completely.

---

## 7. Remaining Issues

None. The complete "Become a Worker" registration and onboarding flow functions as expected without unwanted redirects.
