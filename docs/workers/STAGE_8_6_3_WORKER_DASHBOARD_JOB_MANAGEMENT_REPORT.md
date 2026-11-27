# House Boy – Stage 8.6.3: Worker Dashboard & Job Management Report

## Executive Summary

Stage 8.6.3 has been successfully implemented across **`packages/shared`**, **`apps/api`**, **`apps/mobile`**, and verified in **`apps/admin`**. 

This stage equips service workers with a professional, centralized dashboard and job management workspace to manage incoming offers, view today's schedule, track accepted/upcoming jobs, execute active bookings, review job history, and monitor verified availability.

All implementations strictly adhere to the project's zero-breakage architecture:
- **Zero Prisma schema alterations** and **no migrations / `db push`**.
- **No fabricated metrics or placeholder earnings**: Reliable worker commission models and payout infrastructure do not exist yet; the UI explicitly displays `"Earnings not available yet"` alongside clear business explanations.
- **Zero modification of core booking lifecycle transitions**: Reused Stage 8.5.3 assignment offer flows and Stage 8.5.4 service execution operations (`/worker-start`, `/worker-complete`) with strict deterministic row-locking (`SELECT ... FOR UPDATE`).
- **Complete customer privacy protection**: Customer email addresses and unnecessary PII remain strictly redacted from all worker payloads.

---

## 1. System Architecture & Endpoints

### 1.1 Backend Endpoints (`apps/api`)

The worker module was enhanced with dedicated, secure, and performant endpoints under `/api/v1/workers`:

| Method | Endpoint | Description | Authorization / Rules |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/workers/dashboard` | Dashboard summary (profile, authoritative availability status, real summary counts, earnings notice) | Worker role (`req.dbUser.id`), approved & active check |
| `GET` | `/api/v1/workers/dashboard/today` | List of today's accepted/in-progress jobs ordered by scheduled time | Worker ownership, scheduled today, maps address summary |
| `GET` | `/api/v1/workers/dashboard/upcoming` | Next accepted/upcoming bookings (with optional `limit`) | Worker ownership, future schedule, maps address summary |
| `GET` | `/api/v1/workers/offers` | Active pending offers assigned to authenticated worker | Only `assignmentStatus = 'offered'` & booking `ASSIGNED`, includes server `expiresAt` |
| `GET` | `/api/v1/workers/jobs` | Filtered list of worker's jobs (`upcoming`, `in_progress`, `completed`, `cancelled`) | Worker ownership, cursor/page pagination, status filtering |
| `GET` | `/api/v1/workers/jobs/history` | Completed and cancelled jobs history | Worker ownership, sorted by completion/scheduled date descending |

Existing Stage 8.5.3 and 8.5.4 endpoints reused directly without duplication:
- `POST /api/v1/bookings/:id/worker-accept` (Offer acceptance with row-locking and conflict re-validation)
- `POST /api/v1/bookings/:id/worker-reject` (Offer rejection with optional reason)
- `POST /api/v1/bookings/:id/worker-start` (Service execution start)
- `POST /api/v1/bookings/:id/worker-complete` (Service execution completion)

### 1.2 Authoritative Worker Availability Derivation

Worker availability status is calculated strictly server-side by `WorkerDashboardService.deriveAvailabilityStatus`:
1. **`suspended`**: If `user.status === 'suspended'`, the worker cannot receive or accept offers.
2. **`not_approved`**: If `verificationStatus !== 'approved'` or `!isVerified`, worker is not eligible for job actions.
3. **`currently_working`**: Checked against database bookings: if the worker has a booking currently `in_progress` or an `accepted` booking within its active scheduled window.
4. **`unavailable` (Exception)**: Checked against `WorkerAvailabilityException`: active full-day leave or partial unavailability spanning the current timestamp.
5. **`available` / `on_break` / `unavailable` (Weekly Schedule)**: Derived from recurring `WorkerAvailability` time slots for the current day of the week. Workers outside scheduled hours are marked `unavailable`, while workers between shift periods are marked `on_break`.

---

## 2. Mobile User Experience (`apps/mobile`)

### 2.1 Worker Dashboard Home (`app/(worker)/index.tsx`)
- **Header**: Shows worker profile photo, worker full name, verification badge (`Approved`, `Pending`, etc.), notification bell entry with unread count, and quick shortcut to profile.
- **Availability Status Banner (`WorkerAvailabilityBanner`)**: Real-time server-authoritative banner indicating current availability (`Available`, `Currently Working`, `On Break`, `Unavailable`, `Not Approved`, `Suspended`) with quick link to schedule management.
- **Dashboard Summary Cards (`DashboardSummaryCard`)**: Real database counts for:
  - *New Offers* (taps to `/offers`)
  - *Upcoming Jobs* (taps to `/jobs?filter=upcoming`)
  - *Jobs In Progress* (taps to `/jobs?filter=in_progress`)
  - *Completed Jobs* (taps to `/jobs?filter=completed`)
- **Today's Schedule**: Displays cards for jobs scheduled today, scheduled time range, service title, category, address summary, and status badge.
- **Upcoming Jobs**: Section showing upcoming bookings with pull-to-refresh and empty state.
- **Earnings Section (`EarningsSummaryCard`)**: Clearly states *"Earnings not available yet"* and provides context regarding payout and commission settlement readiness.

### 2.2 Dedicated Offers Screen (`app/(worker)/offers.tsx`)
- Displays all booking offers assigned to the worker.
- **Live Countdown Timer (`WorkerOfferCard`)**: Calculated from server-authoritative `expiresAt` timestamp. When expired, the accept action is automatically disabled and marked as expired.
- **Accept Flow**: Invokes existing `acceptWorkerOffer(id)` mutation with full row-locking, conflict checking, and query cache invalidation.
- **Reject Flow**: Opens rejection reason modal, invoking `rejectWorkerOffer(id, reason)` mutation.

### 2.3 Dedicated My Jobs & History Screen (`app/(worker)/jobs.tsx`)
- **Tab Filters**: Clean segmented control between `Upcoming`, `In Progress`, `Completed`, and `Cancelled`.
- **Job Cards (`WorkerJobCard`)**: Displays booking reference (`#HB-...`), category, date, scheduled time window, customer address summary, and actual execution times (`Started: ...`, `Completed: ...`).
- **Pagination**: Supports pull-to-refresh and infinite scroll / pagination loading.

### 2.4 Worker Job Detail Screen (`app/(worker)/booking-detail.tsx`)
- Enhanced with `categoryName` and `serviceDescription`.
- Reuses Stage 8.5.4 service execution triggers (`Start Service`, `Mark Completed`).
- Displays customer instructions while keeping private customer data (email) safely hidden.

### 2.5 Reusable Navigation (`WorkerBottomNavigation`)
- Consistent 4-tab bottom navigation bar across all worker views:
  - **Dashboard** (`/(worker)`)
  - **Offers** (`/(worker)/offers`) with live numerical badge count
  - **My Jobs** (`/(worker)/jobs`)
  - **Profile** (`/(worker)/profile`)

---

## 3. Earnings & Payout Assessment

### Current State
1. **Prisma Schema Analysis**:
   - The `Payment` model records `customerProfileId`, `totalAmount`, `paidAmount`, `refundedAmount`, and payment gateway references.
   - There are **no tables or columns** for worker commission rates, platform fee deductions, worker payout ledgers, or bank accounts.
2. **Business Rule Enforcement**:
   - Customer payment total amount belongs to the platform invoice, not the worker payout.
   - Fabricating earnings by displaying booking prices or arbitrary percentages would violate financial compliance.
3. **Stage 8.6.3 Implementation**:
   - The dashboard displays `EarningsSummaryCard` stating *"Earnings not available yet"*.
   - Clear helper documentation outlines the missing business rules (worker commission schedules, payment gateway settlement hooks, payout accounts).

---

## 4. Admin Dashboard Integration (`apps/admin`)

Inspected `apps/admin/src/features/bookings/components/BookingDetailModal.tsx` and worker booking management modules. 
- Administrators can view assigned workers, assignment status history, service start times (`actualStartTime`), completion times (`actualEndTime`), and booking lifecycle events.
- No schema or endpoint changes were necessary in the admin module, maintaining full operational compatibility.

---

## 5. Verification & Test Results

### 5.1 Test Results Summary

| Test Suite | Tests | Result | Details |
| :--- | :--- | :--- | :--- |
| **`apps/mobile` Tests** | **143 passed** (16 suites) | **PASSED** | Added `tests/worker.dashboard.test.ts` testing all 6 worker components and 5 API client functions. All existing customer and worker suites passing. |
| **`apps/api` Tests** | **253 passed** (24 suites) | **PASSED** | Added `tests/integration/worker-dashboard.test.ts` verifying dashboard summary, today's schedule, upcoming jobs, offer listing, job filtering, unapproved/suspended worker rejection, and data privacy. |
| **Monorepo Typecheck** | All 4 workspaces | **PASSED** | `tsc --noEmit` clean across `shared`, `api`, `admin`, and `mobile`. |
| **Lint Checks** | Mobile & Admin | **PASSED** | 0 errors across both applications. |

---

## 6. Artifact & File References

- **Shared Types**: [`packages/shared/src/types/worker.types.ts`](file:///e:/HouseBoy/packages/shared/src/types/worker.types.ts) & [`packages/shared/src/types/booking.types.ts`](file:///e:/HouseBoy/packages/shared/src/types/booking.types.ts)
- **API Services & Controllers**:
  - [`apps/api/src/modules/workers/worker-dashboard.service.ts`](file:///e:/HouseBoy/apps/api/src/modules/workers/worker-dashboard.service.ts)
  - [`apps/api/src/modules/workers/worker-dashboard.controller.ts`](file:///e:/HouseBoy/apps/api/src/modules/workers/worker-dashboard.controller.ts)
  - [`apps/api/src/modules/bookings/bookings.service.ts`](file:///e:/HouseBoy/apps/api/src/modules/bookings/bookings.service.ts)
- **Mobile Screens & Components**:
  - [`apps/mobile/app/(worker)/index.tsx`](file:///e:/HouseBoy/apps/mobile/app/(worker)/index.tsx)
  - [`apps/mobile/app/(worker)/offers.tsx`](file:///e:/HouseBoy/apps/mobile/app/(worker)/offers.tsx)
  - [`apps/mobile/app/(worker)/jobs.tsx`](file:///e:/HouseBoy/apps/mobile/app/(worker)/jobs.tsx)
  - [`apps/mobile/app/(worker)/booking-detail.tsx`](file:///e:/HouseBoy/apps/mobile/app/(worker)/booking-detail.tsx)
  - [`apps/mobile/src/components/WorkerBottomNavigation.tsx`](file:///e:/HouseBoy/apps/mobile/src/components/WorkerBottomNavigation.tsx)
  - [`apps/mobile/src/components/WorkerAvailabilityBanner.tsx`](file:///e:/HouseBoy/apps/mobile/src/components/WorkerAvailabilityBanner.tsx)
  - [`apps/mobile/src/components/WorkerOfferCard.tsx`](file:///e:/HouseBoy/apps/mobile/src/components/WorkerOfferCard.tsx)
  - [`apps/mobile/src/components/WorkerJobCard.tsx`](file:///e:/HouseBoy/apps/mobile/src/components/WorkerJobCard.tsx)
  - [`apps/mobile/src/components/EarningsSummaryCard.tsx`](file:///e:/HouseBoy/apps/mobile/src/components/EarningsSummaryCard.tsx)
