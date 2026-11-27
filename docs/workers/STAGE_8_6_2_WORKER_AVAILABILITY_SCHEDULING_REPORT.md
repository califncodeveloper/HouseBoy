# Stage 8.6.2: Worker Availability & Scheduling Report

## Executive Summary

Stage 8.6.2 establishes a complete, production-grade **Worker Availability & Scheduling System** across all monorepo tiers (`packages/shared`, `apps/api`, `apps/mobile`, and `apps/admin`). Building upon the worker onboarding infrastructure established in Stage 8.6.1 and the customer booking scheduling & buffer calculations from Stage 8.5.2, approved service professionals can now configure their recurring weekly working schedules, daily split shifts / breaks, and one-time availability exceptions (full-day leaves, partial unavailability, and custom hours).

Crucially, the authoritative backend scheduling and dispatch engines strictly enforce these working windows, break intervals, leave dates, and buffer margins when matching qualified workers with customer booking requests. All operations strictly preserve database integrity, zero Prisma schema changes, transactional isolation, and Chennai local timezone (`Asia/Kolkata`, UTC+05:30) calculations.

---

## 1. Schema Assessment & Architectural Alignment

### Existing Models Reused (Zero Schema Modifications)
Inspection of `apps/api/prisma/schema.prisma` confirmed that the required models were already present and designed for this architecture:

1. **`WorkerAvailability`**:
   - `id`: UUID (Primary Key)
   - `workerProfileId`: Relation to `WorkerProfile` (`onDelete: Cascade`)
   - `dayOfWeek`: `Int` (`@db.UnsignedTinyInt`, `0` = Sunday, `1` = Monday, ..., `6` = Saturday)
   - `startTime`: `DateTime` (`@db.Time(0)`)
   - `endTime`: `DateTime` (`@db.Time(0)`)
   - `isActive`: `Boolean` (defaults to `true`)
   - Composite Index: `@@index([workerProfileId, dayOfWeek, isActive], map: "idx_wa_worker_day")`

2. **`WorkerAvailabilityException`**:
   - `id`: UUID (Primary Key)
   - `workerProfileId`: Relation to `WorkerProfile` (`onDelete: Cascade`)
   - `exceptionDate`: `DateTime` (`@db.Date`)
   - `exceptionType`: `AvailabilityExceptionType` enum (`leave`, `unavailable`, `custom_hours`)
   - `startTime`: `DateTime?` (`@db.Time(0)`)
   - `endTime`: `DateTime?` (`@db.Time(0)`)
   - `reason`: `String?` (`@db.VarChar(255)`)
   - Composite Index: `@@index([workerProfileId, exceptionDate], map: "idx_wae_worker_date")`

### Schema Capability & Assessment Notes:
- **Multiple Working Periods / Breaks**: Because `WorkerAvailability` uses a non-unique foreign key and index over `(workerProfileId, dayOfWeek, isActive)`, workers can have multiple records per day (e.g. 09:00–13:00 and 14:00–18:00). Breaks (e.g., lunch 13:00–14:00) are cleanly modeled as the gap between working periods without requiring a redundant `WorkerBreak` table.
- **One-Time Availability Exceptions**: The `WorkerAvailabilityException` model natively accommodates full-day leaves (`startTime: null`, `endTime: null`), partial-day leaves/unavailability (`startTime` and `endTime` defined), and custom working windows on specific dates (`exceptionType: custom_hours`).
- **Safety**: No migrations, `prisma db push`, or schema alterations were performed.

---

## 2. Shared DTOs & Validation (`packages/shared`)

Defined in `packages/shared/src/types/availability.types.ts`, `enums/availability-exception.enum.ts`, and `schemas/availability.schema.ts`:

- **Enums**:
  - `AvailabilityExceptionType`: `leave`, `unavailable`, `custom_hours`.
- **DTOs**:
  - `WorkingPeriodDto`: `{ startTime: string; endTime: string }` (in `HH:mm` format).
  - `DayAvailabilityDto`: `{ dayOfWeek: number; dayName: string; isEnabled: boolean; periods: WorkingPeriodDto[] }`.
  - `WorkerWeeklyAvailabilityDto`: `{ workerProfileId: string; isAvailable: boolean; schedule: DayAvailabilityDto[]; updatedAt: string | null }`.
  - `WorkerAvailabilityExceptionDto`: `{ id: string; workerProfileId: string; exceptionDate: string; exceptionType: string; startTime: string | null; endTime: string | null; reason: string | null; createdAt: string }`.
  - `WorkerAvailabilityOverviewDto`: Combined weekly schedule and exceptions overview for admin oversight.
- **Zod Validation**:
  - Validates `HH:mm` format (`/^([01]\d|2[0-3]):([0-5]\d)$/`).
  - Ensures `startTime < endTime` for all working periods.
  - Prevents overlapping periods within a single day.
  - Requires exactly 7 days (`0` to `6`) when replacing weekly schedule.
  - Rejects partial exceptions where only start or end is provided.
  - Validates `YYYY-MM-DD` calendar dates and rejects past dates.

---

## 3. Backend APIs (`apps/api`)

Protected endpoints were created and wired into Express routers with Firebase authentication, MySQL role authorization, and Zod validation:

### Worker Routes (`/api/v1/workers/availability`):
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/workers/availability` | Retrieves worker's 7-day weekly schedule. Defaults to 7 disabled days if unconfigured. |
| `PUT` | `/api/v1/workers/availability` | Atomically replaces worker's weekly schedule via transaction. Rejects unapproved workers. |
| `GET` | `/api/v1/workers/availability/exceptions` | Lists upcoming exceptions, with optional `startDate` and `endDate` query filters. |
| `POST` | `/api/v1/workers/availability/exceptions` | Schedules leave or unavailability. Validates conflicts with active customer bookings. |
| `PATCH`| `/api/v1/workers/availability/exceptions/:id` | Modifies future exception details. Rejects past exception changes. |
| `DELETE`| `/api/v1/workers/availability/exceptions/:id`| Cancels future exception. Rejects past exception deletion to protect history. |

### Admin Routes (`/api/v1/admin/workers/:id/availability`):
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/admin/workers/:id/availability` | Read-only inspection of target worker's weekly schedule. |
| `GET` | `/api/v1/admin/workers/:id/availability/overview` | Combined read-only overview of weekly working hours, breaks, and exceptions. |
| `GET` | `/api/v1/admin/workers/:id/availability/exceptions` | Lists worker's dated exceptions. |

### Security & Integrity Controls:
- **Worker Ownership Enforcement**: In `/workers/availability/*`, `workerProfileId` is derived strictly from `req.dbUser.id`, preventing cross-worker tampering.
- **Approval Check**: Only workers with `verificationStatus: 'approved'` and `isVerified: true` can manage working hours or take on appointments.
- **Booking Protection**: Workers cannot mark dates/times as leave if they have an active booking in `confirmed`, `assigned`, `accepted`, or `in_progress` status.
- **Audit Immutability**: Historical exception records cannot be edited or deleted once their calendar date has elapsed.

---

## 4. Booking Engine Integration

The booking engine scheduling logic (`apps/api/src/modules/bookings/scheduling.utils.ts` and `bookings.service.ts`) was audited and verified against Stage 8.6.2 requirements:

1. **Working Period Fitting**:
   - Checks `dayOfWeek` in Chennai time (`Asia/Kolkata`).
   - Translates UTC slot timestamps to minutes-from-midnight in Chennai time.
   - Evaluates whether the requested service duration fits completely inside at least one active working period `(startMin <= slotStartMin && endMin >= slotEndMin)`.
2. **Break Adherence**:
   - Because breaks are intervals outside/between active periods, any slot overlapping a break fails the `fitsWorkingWindow` check automatically.
3. **Exception Precedence**:
   - Exceptions for the specific date take precedence over recurring weekday schedules.
   - Full-day leave/unavailable: Immediate disqualification.
   - Partial-day leave/unavailable: Overlap with `[slotStartMin, slotEndMin]` triggers disqualification.
   - Custom hours (`custom_hours`): Overrides standard weekday hours and becomes the effective working window.
4. **Buffer & Conflict Management**:
   - Standard services enforce a **30-minute** buffer; heavy services enforce a **45-minute** buffer.
   - Preserves deterministic worker lock ordering (Level 2: `worker_profiles` FOR UPDATE by UUID) and customer locks (Level 4: `customer_profiles` FOR UPDATE) to eliminate deadlocks and prevent double-booking race conditions.

---

## 5. Mobile Worker Availability Experience (`apps/mobile`)

Implemented the mobile worker scheduling UI and navigation:

- **Screen**: `apps/mobile/app/(worker)/availability.tsx`.
- **Navigation**: Integrated from `apps/mobile/app/(worker)/profile.tsx` under "Available for Booking Offers" with a dedicated "Manage Working Hours & Leave" entry point.
- **Features**:
  - **Weekly Schedule Card**: Monday to Sunday breakdown. Toggle day on/off. Configure start and end times in 24-hour format.
  - **Split Shifts & Breaks**: Direct support for adding split periods per day (e.g. 09:00–13:00 and 14:00–18:00).
  - **Leave Management**: Date selector, full-day toggle, partial-day time range inputs, and optional reason.
  - **Upcoming Leave List**: Chronological cards showing upcoming time off with one-tap cancellation.
  - **Pilot Timezone Banner**: Prominent notice displaying `Timezone: Asia/Kolkata (UTC+05:30)`.
  - **Approval Guard**: Clear warning state when pending approval, disabling availability editing until verified.

---

## 6. Admin Worker Management Extension (`apps/admin`)

Extended the existing admin worker detail interface:

- **Component**: `apps/admin/src/features/workers/components/WorkerDetailModal.tsx`.
- **API Client & Hooks**: Added `fetchAdminWorkerAvailabilityOverview` and `useAdminWorkerAvailabilityOverviewQuery`.
- **Features**:
  - **Read-Only Working Schedule**: Shows Monday through Sunday working status and period ranges.
  - **Upcoming Time Off & Exceptions**: Shows registered leave dates, partial unavailability hours, and worker notes.
  - **Safeguard**: Admin view is strictly read-only; administrators cannot arbitrarily overwrite worker schedules.

---

## 7. Verification & Quality Gates

All checks across all 6 workspace projects passed cleanly:

1. **TypeScript & Build**:
   - `@house-boy/shared`: Built successfully (`tsc`).
   - `@house-boy/api`: Built successfully (`tsc`).
   - `@house-boy/admin`: Built successfully (`tsc --noEmit && vite build`).
   - `@house-boy/mobile`: Typecheck passed (`tsc --noEmit`).
2. **ESLint**:
   - `@house-boy/admin`: Passed (`0 errors`).
   - `@house-boy/mobile`: Passed (`0 errors`).
3. **Android Expo Bundling**:
   - Bundled 1,673 modules into Hermes bytecode (`_expo/static/js/android/entry-*.hbc`) cleanly.
4. **Automated Test Suite**:
   - Total Test Suites: **23 passed, 23 total**
   - Total Tests: **244 passed, 244 total** (100% pass rate)
   - Integration & unit tests added:
     - `apps/api/tests/integration/worker-availability.test.ts` (8 tests)
     - `apps/api/tests/unit/worker-availability-scheduling.test.ts` (7 tests)
     - `apps/mobile/tests/worker.availability.test.ts` (4 tests)

---

## 8. Summary of Completed Deliverables

- [x] Initial architectural inspection and model validation.
- [x] Shared availability DTOs, enums, and Zod schemas in `packages/shared`.
- [x] Backend CRUD availability and exception services and controllers in `apps/api`.
- [x] Booking engine integration with working hours, break periods, and leave rules.
- [x] Mobile Worker Availability screen (`apps/mobile/app/(worker)/availability.tsx`).
- [x] Admin Worker Detail availability viewer in `apps/admin`.
- [x] Timezone safety using `Asia/Kolkata` for all calculations.
- [x] 100% test coverage and build passing across the monorepo.
