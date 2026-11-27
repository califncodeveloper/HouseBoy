# HOUSE BOY – Stage 8.5.4: Service Execution & Completion Report

**Stage:** Stage 8.5.4 – Service Execution & Completion  
**Previous Stage:** Stage 8.5.3 – Booking Lifecycle Management  
**Status:** Implemented & Verified (Tests, Typecheck, Lint, Builds Passing)

---

## 1. Service Execution Flow

```mermaid
stateDiagram-v2
    accepted --> in_progress: Assigned, active, approved worker starts service (records actualStartTime)
    in_progress --> completed: Assigned, active, approved worker completes service (records actualEndTime)
    in_progress --> cancelled: Admin cancels (exceptional)
    completed --> [*]
```

1. **Pre-execution**: Only bookings in `accepted` status with an `accepted` `BookingAssignment` for the authenticated, active, approved worker can be started.
2. **Start Service**:
   - Acquires deterministic row locks (`lockBookingAndWorker`: Level 1 `bookings` → Level 2 `worker_profiles`).
   - Revalidates booking status (`accepted`), assignment ownership & status (`accepted`), and worker account eligibility (`verificationStatus === 'approved'`, `isVerified === true`, `user.status === 'active'`, `deletedAt === null`).
   - Records `actualStartTime` (if not already set), transitions booking to `in_progress`, writes a `BookingStatusHistory` audit entry, and creates an in-app `Notification` for the customer.
3. **Complete Service**:
   - Acquires `lockBookingAndWorker` inside `prisma.$transaction`.
   - Revalidates booking status (`in_progress`), assignment ownership, and worker eligibility.
   - Records `actualEndTime`, transitions booking to `completed`, writes a `BookingStatusHistory` audit entry, and creates an in-app `Notification` for the customer.
   - Concurrent or duplicate start/complete requests are serialized by `SELECT ... FOR UPDATE` and rejected with `400 INVALID_STATUS_TRANSITION`.

---

## 2. Worker Screens (`apps/mobile`)

- **Worker Job Detail (`apps/mobile/app/(worker)/booking-detail.tsx`)**:
  - Displays booking reference, `BookingStatusBadge`, service name & duration, scheduled date/time, customer-provided service address (without exposing customer email), customer instructions, read-only order total, and `BookingHistorySection`.
  - Added **Service Execution** card (`worker-execution-card`) displaying `actualStartTime` (`Started`) and `actualEndTime` (`Completed` / `In progress` / `Not completed yet`).
  - Provides **Start Service** (`POST /api/v1/bookings/:id/worker-start`) for `accepted` bookings and **Mark Completed** (`POST /api/v1/bookings/:id/worker-complete`) for `in_progress` bookings, each behind a confirmation alert and duplicate-submission guard (`isMutating`).
- **Worker Service & Hooks**:
  - `startWorkerService`, `completeWorkerService` in `apps/mobile/src/services/worker.service.ts`.
  - `useStartWorkerServiceMutation`, `useCompleteWorkerServiceMutation` in `apps/mobile/src/hooks/useWorkerQueries.ts`, invalidating worker offers, assigned bookings, booking detail, and notifications queries.

---

## 3. Customer Screens (`apps/mobile`)

- **Customer Booking Details (`apps/mobile/app/(customer)/booking-detail.tsx`)**:
  - Displays clear status indicators (`Pending`, `Assigned`, `Accepted`, `In Progress`, `Completed`, `Cancelled`) via `BookingStatusBadge`.
  - Added **Service Progress** card (`customer-service-progress-card`) showing `Service Start` (`actualStartTime`) and `Service Completion` (`actualEndTime`) status.
  - Added **Completion Summary** card (`customer-completion-summary-card`) when `status === 'completed'`:
    - Explicitly labeled **Completed by Worker** with the recorded completion date & time (`actualEndTime`).
    - Clearly distinguishes **Worker Completion** from **Customer Acknowledgement** (`customer-acknowledgement-notice`), noting that durable customer acknowledgement requires backend schema approval before activation.
  - Displays assigned worker name, rating, and assignment status without exposing private worker contact details.
  - Supports pull-to-refresh and chronological `BookingHistorySection`.

### Proposed Customer Completion Acknowledgement Design (Pending Schema Approval)

The current `apps/api/prisma/schema.prisma` does **not** include a customer acknowledgement timestamp/note column on `Booking` or an `acknowledged` status in `BookingStatus`. Per Stage 8.5.4 rules, no schema modifications were made.

Recommended design for separate approval:
- Add nullable fields on `Booking`: `customerAcknowledgedAt DateTime?`, `customerAcknowledgementNote String? @db.VarChar(500)`.
- Add endpoint `POST /api/v1/bookings/:id/acknowledge` (customer-only, ownership-checked, requires `status === 'completed'`, idempotent/non-duplicative inside `lockBookingRow`, records `BookingStatusHistory` or audit log without altering `completed` terminal status).

---

## 4. Admin Dashboard (`apps/admin`)

- **Booking Detail Modal (`apps/admin/src/features/bookings/components/BookingDetailModal.tsx`)**:
  - Extended the **Service & Schedule** card to display **Service Start** (`booking.actualStartTime` or `"Not started"`) and **Service Completion** (`booking.actualEndTime` or `"Not completed"`), alongside current booking status, assigned worker, assignment history, and status history.
  - No unnecessary analytics or dashboard redesigns were added.

---

## 5. API Endpoints (`apps/api/src/modules/bookings`)

- `POST /api/v1/bookings/:id/worker-start` (`requireAuth`, `requireApprovedWorker`, `bookingIdParamsSchema`) — Starts an `accepted` booking for the assigned, active, approved worker (`accepted -> in_progress`, sets `actualStartTime`).
- `POST /api/v1/bookings/:id/worker-complete` (`requireAuth`, `requireApprovedWorker`, `bookingIdParamsSchema`) — Completes an `in_progress` booking for the assigned, active, approved worker (`in_progress -> completed`, sets `actualEndTime`).
- `PATCH /api/v1/bookings/:id/worker-status` — Retained and hardened with in-transaction active/approved worker revalidation for execution transitions.
- `GET /api/v1/bookings/:id` — Returns `actualStartTime` and `actualEndTime` in `BookingDetailDto` (and `BookingSummaryDto` for list/admin views), with strict customer/worker/admin ownership checks and email redaction for worker viewers.

---

## 6. Authorization & Concurrency Checks

- **Authentication & RBAC**: Firebase ID token verification (`requireAuth`) + MySQL-backed user/role/worker verification (`requireActiveUser`, `requireApprovedWorker`, `requireAdmin`). User identity is derived exclusively from `req.dbUser`.
- **In-Transaction Revalidation**: `updateBookingStatusByWorker` acquires `lockBookingAndWorker(tx, bookingId, workerProfileId)` (`SELECT ... FOR UPDATE` on `bookings` then `worker_profiles`), verifies `activeAssignment.status === 'accepted'`, revalidates worker `verificationStatus === 'approved'`, `isVerified === true`, `user.status === 'active'`, `!user.deletedAt`, and enforces `assertWorkerAllowedTransition`.
- **Concurrency Safety**: Concurrent start or complete requests serialize on the booking row lock; the first succeeds (`200`), and subsequent requests observe the updated status and fail cleanly with `400 INVALID_STATUS_TRANSITION`.
- **Pricing Restrictions**: `SERVICE_PRICING_UNAVAILABLE` remains strictly enforced; no fake prices, GST assumptions, or production booking records were created.

---

## 7. OTP Verification – Security Review & Recommended Design (Pending Approval)

Inspection of `apps/api/prisma/schema.prisma` confirms there are **no OTP storage, hash, expiry, or attempt-tracking columns/tables** for service start verification. Per Stage 8.5.4 rules, no insecure/improvised OTP flow or schema migration was added.

Recommended production design (pending separate approval):
1. **Generation**: Generate a 6-digit numeric code using CSPRNG (`crypto.randomInt(100000, 1000000)`).
2. **Storage**: Never store plaintext OTPs. Store `serviceStartOtpHash` (HMAC-SHA256 with server secret + bookingId salt, or Argon2id/bcrypt), `serviceStartOtpExpiresAt` (e.g., 30 min window), `serviceStartOtpAttempts` (integer, default 0), and `serviceStartOtpLockedUntil`.
3. **Verification**: Inside `lockBookingAndWorker`, check expiry, enforce max attempts (e.g., 5 attempts before lockout/regeneration), apply per-worker and per-booking rate limiting, and compare hashes in constant time (`crypto.timingSafeEqual`).
4. **Delivery**: Deliver OTP only to the owning customer via authenticated channel; require worker submission in `POST /bookings/:id/worker-start` only after schema & delivery approval.

---

## 8. Database Changes

**None.** No Prisma schema modifications, `prisma db push`, or migrations were executed. Existing `Booking.actualStartTime`, `Booking.actualEndTime`, `BookingStatus`, `BookingAssignment`, and `BookingStatusHistory` models were reused.

---

## 9. Test, Lint & Build Results

All checks were executed after the final code edit:

| Check | Command | Result |
|---|---|---|
| Shared Build | `pnpm --filter @house-boy/shared build` | **PASS** — `tsc` exited 0 |
| API Tests | `pnpm --filter @house-boy/api test` | **PASS** — 20/20 suites, 223/223 tests passed |
| Mobile Tests | `pnpm --filter @house-boy/mobile test` | **PASS** — 13/13 suites, 121/121 tests passed |
| Monorepo Typecheck | `pnpm -r typecheck` | **PASS** — `@house-boy/shared`, `@house-boy/api`, `@house-boy/mobile`, `@house-boy/admin` exited 0 |
| Mobile Lint | `pnpm --filter @house-boy/mobile lint` | **PASS** — 0 errors (6 pre-existing warnings) |
| Admin Lint | `pnpm --filter @house-boy/admin lint` | **PASS** — `eslint .` exited 0 |
| API Build | `pnpm --filter @house-boy/api build` | **PASS** — `tsc` exited 0 |
| Admin Build | `pnpm --filter @house-boy/admin build` | **PASS** — `tsc --noEmit && vite build` exited 0 |
| Android Expo Export | `pnpm --filter @house-boy/mobile exec expo export --platform android` | **PASS** — Verified (see task output) |

---

## 10. Screenshots

No live device or browser UI screenshots were captured in this workspace run; UI behavior is verified via TypeScript compilation, ESLint, Jest component/service/integration test suites, and Vite / Android Expo production bundle exports.

---

## 11. Remaining Limitations

1. **Customer Completion Acknowledgement Persistence**: Requires schema approval for `customerAcknowledgedAt` / `customerAcknowledgementNote` (or dedicated audit event) before enabling customer acknowledgement submission.
2. **Service-Start OTP Verification**: Requires separate schema and security approval before implementation.
3. **Service Pricing Missing in Database**: Zero `ServicePricing` records exist; unpriced booking creation remains blocked with `400 SERVICE_PRICING_UNAVAILABLE`.
4. **Payments, Reviews, Push Notifications & Chat**: Deferred to subsequent stages per project roadmap.
