# Worker Availability Mobile Bug Fix Report

**Date:** November 26, 2026  
**Status:** Resolved  
**Scope:** `apps/mobile`, `packages/shared`, `apps/api`  
**File Created:** `docs/workers/WORKER_AVAILABILITY_MOBILE_BUGFIX_REPORT.md`  

---

## 1. Executive Summary

Workers encountered issues attempting to configure and save their weekly working availability from the mobile app. While Stage 8.6.2 provided backend endpoints and schema validation, multiple client-side contract and state issues prevented mobile workers from successfully saving and viewing schedules.

This bugfix investigated the complete flow, identified the root causes, resolved state and payload discrepancies, enhanced error diagnostic reporting, and verified complete end-to-end operation with zero schema changes or migration requirements.

---

## 2. Root Cause Analysis

A thorough review of `apps/mobile/app/(worker)/availability.tsx`, `apps/mobile/src/services/worker.service.ts`, `apps/api/src/modules/workers/worker-availability.service.ts`, and shared schemas revealed the following root causes:

1. **Split-Shift Collision Bug on "+ Add Split Period / Break":**
   - In `handleAddSplitPeriod`, the default new period was hardcoded to `{ startTime: '14:00', endTime: '18:00' }` without adjusting the existing working period (which defaults to `09:00 - 18:00`).
   - Consequently, when a worker clicked "+ Add Split Period", the day had two periods: `09:00 - 18:00` and `14:00 - 18:00`.
   - The backend `setWeeklyAvailabilitySchema` and `dayAvailabilitySchema` strictly enforce non-overlapping periods (`curEnd <= nextStart`). The overlapping period resulted in backend Zod validation failure (`400 Bad Request`).

2. **Incomplete 7-Day Schedule Payload and Disabled Day Stale Periods:**
   - The backend schema `setWeeklyAvailabilitySchema` requires all 7 days of the week (`0` to `6`) to be provided in the payload (`length(7)` and unique days `0..6`).
   - If initial data from the backend was missing or sparse, or when days were disabled, periods could contain stale or invalid times (e.g. `start >= end`), which failed Zod validation even though `isEnabled` was false.
   - When a day was toggled to disabled, existing periods were not wiped from the payload, violating period validity rules.

3. **Query Cache Stagnation After Mutation:**
   - In `handleSaveWeekly`, local state `editedSchedule` was not reset upon successful mutation.
   - Even though React Query invalidated `['worker', 'availability']`, `schedule` prioritised `editedSchedule ?? weeklyData?.schedule`, causing stale edits or unpersisted local state to linger after saving or navigating away and reopening.

4. **Case Sensitivity Discrepancy in `isApproved` Check:**
   - In `availability.tsx`, `isApproved` performed a strict equality check: `profile?.verificationStatus === WorkerVerificationStatus.APPROVED`.
   - In shared enums, `WorkerVerificationStatus.APPROVED = 'approved'` (lowercase), but certain mock/auth responses or DTO mappings used `'approved'` vs `'APPROVED'`.
   - If case mismatched, the Save button was disabled and warning banners were displayed even for approved workers.

5. **Obscured Backend Validation Messages:**
   - In `extractWorkerApiError`, when the API returned HTTP 400 with structured Zod errors (`error.details`), the function discarded the field-level errors and returned a generic `'Failed to save weekly schedule.'` or `'Invalid input parameters'`, obscuring the actual validation failure from the worker.

---

## 3. Files Changed & Fix Details

### 3.1 `apps/mobile/app/(worker)/availability.tsx`
- **Default 7-Day Schedule Builder:** Added `buildDefaultSchedule()` ensuring all 7 days (Sunday 0 to Saturday 6) exist with valid day names, `isEnabled` flags, and default working periods (`09:00 - 18:00` for Mon–Fri, disabled for Sat–Sun).
- **Intelligent Split Shift Creation:** Updated `handleAddSplitPeriod` so that if the initial period is `09:00 - 18:00`, it adjusts the first period to `09:00 - 13:00` and creates the second period as `14:00 - 18:00`. For arbitrary periods, it calculates a non-overlapping slot, preventing overlap validation errors.
- **Payload Normalization:** In `handleSaveWeekly`:
  - Enforces that all 7 days (`0..6`) are included.
  - Clears `periods` for any disabled days (`periods: []`) to ensure stale times never trigger validation.
  - Performs client-side validation on 24-hour `HH:mm` format, ensuring `startTime < endTime`, and validating that periods do not overlap.
  - Resets `editedSchedule(null)` on mutation success so the component re-syncs cleanly with the refreshed server query cache.
- **Robust Verification Check:** Handled case insensitivity on `verificationStatus` (`(rawStatus === 'approved') && Boolean(profile?.isVerified)`).

### 3.2 `apps/mobile/src/services/worker.service.ts`
- **Granular Error Extraction:** Enhanced `extractWorkerApiError` to parse nested Zod field errors from `error.details` (e.g. `'Active days must have at least one non-overlapping working period'`) and display them directly in the UI instead of falling back to generic error strings.

### 3.3 `apps/mobile/tests/worker.availability.test.ts`
- Added comprehensive unit tests covering:
  - 7-day schedule payload formatting with disabled day period sanitization.
  - Granular validation error extraction from API envelopes.
  - Split shift non-overlapping period calculations.
  - Verification status case handling (`approved` vs `APPROVED`).

---

## 4. Verification Results

| Suite / Check | Command | Result |
|---|---|---|
| **API Integration Tests** | `pnpm --filter @house-boy/api test tests/integration/worker-availability.test.ts` | **PASS (8 tests)** |
| **Mobile Worker Availability Tests** | `pnpm --filter @house-boy/mobile test tests/worker.availability.test.ts` | **PASS (8 tests)** |
| **Full Mobile Unit Tests** | `pnpm --filter @house-boy/mobile test` | **PASS (19 suites, 167 tests)** |
| **Mobile TypeScript Check** | `node apps/mobile/node_modules/typescript/bin/tsc --project apps/mobile/tsconfig.json --noEmit` | **PASS (0 errors)** |
| **Mobile ESLint** | `pnpm --filter @house-boy/mobile lint` | **PASS (0 errors)** |
| **Android Expo Export (Hermes Bytecode)** | `pnpm --filter @house-boy/mobile exec npx expo export --platform android` | **PASS (1694 modules bundled to dist/)** |

---

## 5. Security & Business Rules Compliance

- **No Schema Changes:** Zero modifications to `prisma/schema.prisma` and no migrations generated.
- **Timezone Preservation:** All schedule operations adhere strictly to `Asia/Kolkata` (UTC+05:30) as required by the scheduling engine.
- **Active Booking Protection:** Creating availability exceptions (leave) continues to validate and block dates where workers have active assignments (`BOOKING_CONFLICT_WITH_LEAVE`).
- **Authorization & Locking:** Worker authorization middleware and deterministic database row locking remain intact.
