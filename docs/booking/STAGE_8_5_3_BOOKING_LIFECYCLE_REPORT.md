# HOUSE BOY – Stage 8.5.3: Booking Lifecycle Management Report

**Stage:** Stage 8.5.3 – Booking Lifecycle Management  
**Previous Stage:** Stage 8.5.2 – Customer Booking Scheduling & Availability Engine  
**Status:** Implemented & Verified (Tests, Typecheck, Lint, Builds, Android Expo Export Passing)

---

## 1. Booking Lifecycle Diagram

```mermaid
stateDiagram-v2
    [*] --> pending: Customer creates booking (priced service only)
    pending --> confirmed: Admin confirms booking
    pending --> assigned: Admin / server-side match creates offer
    pending --> cancelled: Customer / Admin cancels

    confirmed --> assigned: Admin / server-side match creates offer
    confirmed --> cancelled: Customer / Admin cancels

    assigned --> accepted: Approved worker accepts non-expired offer
    assigned --> pending: Worker rejects offer / Offer expires (timed_out)
    assigned --> confirmed: Admin reverts assignment
    assigned --> cancelled: Customer / Admin cancels

    accepted --> in_progress: Approved worker / Admin starts job
    accepted --> cancelled: Customer / Admin cancels

    in_progress --> completed: Approved worker / Admin completes job
    in_progress --> cancelled: Admin cancels

    completed --> [*]
    cancelled --> [*]
```

---

## 2. Status Transition Table

| From Status | To Status | Authorized Actor(s) | Side Effects & Audit Trail |
|---|---|---|---|
| `null` | `pending` | Customer (`POST /bookings`) | Creates `Booking`, `BookingStatusHistory`, `Notification`. |
| `pending` | `confirmed` | Admin (`PATCH /bookings/:id/status`) | Records `BookingStatusHistory` & customer `Notification`. |
| `pending` / `confirmed` | `assigned` | Admin (`POST /bookings/:id/assign`) | Cancels any prior active assignment, creates `BookingAssignment` (`offered` with `expiresAt`), records `BookingStatusHistory`, notifies worker & customer. |
| `assigned` | `accepted` | Assigned Approved Worker (`POST /bookings/:id/worker-accept` or `PATCH /bookings/:id/worker-status`) | Validates non-expired offer, worker skill, and buffer-aware schedule conflict inside transaction; updates `BookingAssignment` to `accepted` (`respondedAt`), records `BookingStatusHistory`, notifies customer. |
| `assigned` | `pending` | Assigned Approved Worker (`POST /bookings/:id/worker-reject`) or Offer Expiry | On rejection: updates `BookingAssignment` to `rejected` with `rejectionReason`. On expiry (`expiresAt <= now`): marks `BookingAssignment` as `timed_out`, reverts `Booking` to `pending`, records `BookingStatusHistory`, returns `400 OFFER_EXPIRED`. |
| `assigned` | `confirmed` | Admin (`PATCH /bookings/:id/status`) | Reverts booking to `confirmed` and records `BookingStatusHistory`. |
| `accepted` | `in_progress` | Assigned Approved Worker / Admin | Sets `actualStartTime`, records `BookingStatusHistory`, notifies customer. |
| `in_progress` | `completed` | Assigned Approved Worker / Admin | Sets `actualEndTime`, records `BookingStatusHistory`, notifies customer. |
| `pending`, `confirmed`, `assigned`, `accepted` | `cancelled` | Owning Customer (`PATCH /bookings/:id/cancel`) or Admin | Sets `cancelledBy`, `cancelledAt`, `cancellationReason`; cancels active `BookingAssignment` rows; records `BookingStatusHistory`; notifies customer & worker. |
| `in_progress` | `cancelled` | Admin only (`PATCH /bookings/:id/status`) | Sets `cancelledBy`, `cancelledAt`, `cancellationReason`; records `BookingStatusHistory`. |
| `completed`, `cancelled` | *(any)* | *(none — terminal)* | Rejected with `400 INVALID_STATUS_TRANSITION`. |

---

## 3. Customer & Worker Mobile Screens (`apps/mobile`)

### Customer Screens & Components
- **Customer Bookings Screen** (`apps/mobile/app/(customer)/(tabs)/bookings.tsx`):
  - Preserves the 4 bottom navigation tabs (`Home`, `Bookings`, `Help`, `Profile`).
  - Provides `Upcoming`, `Completed`, and `Cancelled` filter tabs, pull-to-refresh, loading skeletons, empty states, and error retry.
  - Uses `BookingStatusBadge` for consistent status display.
- **Booking Details Screen** (`apps/mobile/app/(customer)/booking-detail.tsx`):
  - Displays booking reference, `BookingStatusBadge`, scheduled date/time, immutable address snapshot, assigned worker details (when assigned), pricing breakdown, instructions, cancellation reason, and `BookingHistorySection` timeline.
  - Shows **Cancel Booking** flow only when `booking.canCancel` is `true`.
- **Reusable Components**:
  - `apps/mobile/src/components/BookingStatusBadge.tsx`
  - `apps/mobile/src/components/BookingHistorySection.tsx`

### Worker Screens & Role-Based Navigation
- **Worker Dashboard** (`apps/mobile/app/(worker)/index.tsx`):
  - Enforces `isWorkerApproved` gating; unapproved/pending workers see their verification card and cannot query jobs.
  - Displays live counts (`Upcoming`, `Assigned`, `Accepted`, `In Progress`, `Completed`), status filter tabs, pull-to-refresh, offer expiry timestamp on `assigned` cards, and in-app notifications drawer.
- **Worker Booking Detail** (`apps/mobile/app/(worker)/booking-detail.tsx`):
  - Shows job summary, customer & address snapshot (without exposing sensitive customer email), instructions, `BookingHistorySection`, and read-only order total.
  - For `assigned` offers: supports **Accept Booking** (`POST /bookings/:id/worker-accept`) and **Reject Offer** with required reason (`POST /bookings/:id/worker-reject`).
  - For `accepted` / `in_progress` jobs: supports **Start Job** (`in_progress`) and **Mark Completed** (`completed`).

---

## 4. Admin Dashboard Integration (`apps/admin`)

- **Bookings Management Page** (`apps/admin/src/features/bookings/pages/BookingsPage.tsx`):
  - Live overview cards, status/service/date/search filters, paginated booking table, and refresh.
- **Booking Detail Modal** (`apps/admin/src/features/bookings/components/BookingDetailModal.tsx`):
  - Displays customer & service references, address snapshot, current worker assignment (with offer expiry), **Assignment History** section (`booking.assignmentHistory`), **Status History** timeline (`booking.statusHistory`), and authorized admin lifecycle actions.
- **Assign Worker Modal** (`apps/admin/src/features/bookings/components/AssignWorkerModal.tsx`):
  - Lists approved, verified, available workers offering the booking's service with schedule conflict indicators.

---

## 5. API Endpoints (`apps/api/src/modules/bookings`)

### Customer Endpoints
- `GET /api/v1/bookings/upcoming` — List upcoming bookings for dashboard.
- `GET /api/v1/bookings` — Paginated booking history (`filter=upcoming|completed|cancelled|all`).
- `GET /api/v1/bookings/:id` — Get booking details (ownership-checked).
- `GET /api/v1/bookings/:id/status-history` — Get chronological `BookingStatusHistory` (ownership-checked).
- `PATCH /api/v1/bookings/:id/cancel` — Cancel eligible booking transactionally.

### Worker Endpoints (`requireAuth` + `requireApprovedWorker`)
- `GET /api/v1/bookings/worker/offers` — List active, non-expired `offered` assignments.
- `GET /api/v1/bookings/worker/assigned` — List assigned, accepted, in-progress, and completed jobs.
- `POST /api/v1/bookings/:id/worker-accept` — Accept an active, non-expired offer (with skill & buffer-aware conflict revalidation).
- `POST /api/v1/bookings/:id/worker-reject` — Reject an offer with a required reason (`rejectOfferSchema`), returning booking to `pending`.
- `PATCH /api/v1/bookings/:id/worker-status` — Update authorized service execution status (`accepted -> in_progress -> completed`).

### Admin Endpoints (`requireAuth` + `requireAdmin`)
- `GET /api/v1/bookings/admin/overview` — Aggregated status counts.
- `GET /api/v1/bookings/admin` — Searchable, filterable, paginated booking list.
- `GET /api/v1/bookings/admin/eligible-workers` — Approved, skilled workers with conflict flags.
- `GET /api/v1/bookings/:id/assignments` — Full `BookingAssignment` history for a booking.
- `POST /api/v1/bookings/:id/assign` — Assign specific `workerProfileId` or omit for server-side matching.
- `PATCH /api/v1/bookings/:id/status` — Admin lifecycle status transitions.

---

## 6. Assignment Logic & Authorization Checks

- **Server-Side Matching & Deterministic Locking**:
  - When `workerProfileId` is omitted in `POST /bookings/:id/assign`, `assignWorkerToBooking` locks the booking row (Level 1), then calls `lockQualifiedWorkersForService` (Level 2, ordered by `wp.id ASC`), and selects the first available, approved, verified worker with an active `WorkerService` mapping and zero availability/schedule conflicts (respecting service duration and 30/45-min buffer).
  - When `workerProfileId` is specified, `lockBookingAndWorker(tx, bookingId, workerProfileId)` enforces Level 1 → Level 2 lock order, then checks `hasWorkerBufferConflict` against `accepted` and non-expired `offered` assignments.
  - Prior active assignments on the booking are cancelled before creating the new `offered` assignment with `expiresAt`.
- **Authorization**:
  - All endpoints require Firebase ID token verification (`requireAuth`) and active MySQL user (`requireActiveUser`).
  - Customer and worker identities are derived exclusively from `req.dbUser.customerProfile.id` and `req.dbUser.workerProfile.id`.
  - Workers must pass `requireApprovedWorker` (`verificationStatus === 'approved'`, `isVerified === true`).
  - `getBookingById` and `getBookingStatusHistory` reject cross-customer and cross-worker access with `403 BOOKING_ACCESS_DENIED`, and hide `customer.email` from worker views.

---

## 7. Database Changes

**No Prisma schema modifications or migrations were made.**  
The existing MySQL schema (`Booking`, `BookingAssignment` with `active_booking_id` uniqueness constraint, `BookingStatusHistory`, `WorkerService`, `WorkerAvailability`, `WorkerAvailabilityException`, and `Notification`) already supports all Stage 8.5.3 requirements.

---

## 8. Concurrency & Lifecycle Tests

Added `apps/api/tests/integration/booking-lifecycle.test.ts` and extended `apps/mobile/tests/worker.booking.test.ts`, covering:
- Cross-customer and cross-worker isolation (`403 BOOKING_ACCESS_DENIED`).
- Sensitive customer email hiding on worker booking detail.
- Unapproved worker rejection (`403`) on `/worker/offers` and `/worker-accept`.
- Expired offer handling (`OFFER_EXPIRED`, `BookingAssignment -> timed_out`, `Booking -> pending`, `BookingStatusHistory` audit record).
- Worker schedule conflict rejection (`409 WORKER_SCHEDULE_CONFLICT`) respecting service buffer.
- Worker offer rejection with reason (`POST /worker-reject` → `rejected` + `pending`).
- Concurrent offer acceptance (`Promise.all` serialized via `lockBookingAndWorker` preventing duplicate acceptance).
- Missing pricing restriction (`400 SERVICE_PRICING_UNAVAILABLE`).
- Admin-only assignment history (`GET /bookings/:id/assignments`).

---

## 9. Complete Test, Lint & Build Results

All checks were executed after the final edit:

| Check | Command | Result |
|---|---|---|
| Shared Build | `pnpm --filter @house-boy/shared build` | **PASS** — `tsc` exited 0 |
| API Tests | `pnpm --filter @house-boy/api test` | **PASS** — 19/19 suites, 214/214 tests passed |
| Mobile Tests | `pnpm --filter @house-boy/mobile test` | **PASS** — 12/12 suites, 118/118 tests passed |
| Monorepo Typecheck | `pnpm -r typecheck` | **PASS** — `@house-boy/shared`, `@house-boy/api`, `@house-boy/mobile`, `@house-boy/admin` exited 0 |
| Mobile Lint | `pnpm --filter @house-boy/mobile lint` | **PASS** — 0 errors (6 minor warnings) |
| Admin Lint | `pnpm --filter @house-boy/admin lint` | **PASS** — `eslint .` exited 0 |
| API Build | `pnpm --filter @house-boy/api build` | **PASS** — `tsc` exited 0 |
| Admin Production Build | `pnpm --filter @house-boy/admin build` | **PASS** — `tsc --noEmit && vite build` exited 0 |
| Android Expo Export | `pnpm --filter @house-boy/mobile exec expo export --platform android` | **PASS** — Exported Android Hermes bundle (`dist/_expo/static/js/android/entry-0a71046b3dd2680c8c3384f257449245.hbc`, 4.6MB) |

---

## 10. Screenshots

No live device or browser UI screenshots were captured in this workspace run; UI behavior is verified via TypeScript compilation, ESLint, Jest unit/service suites, and Android Expo / Vite production bundle exports.

---

## 11. Remaining Limitations

1. **Service Pricing Missing in Database**: There are currently zero `ServicePricing` records in MySQL; booking creation for unpriced services remains strictly blocked with `400 SERVICE_PRICING_UNAVAILABLE` until pricing and GST policies are approved and seeded.
2. **OTP Verification Deferred**: No OTP storage or verification columns exist in `apps/api/prisma/schema.prisma`. Start/completion OTP verification was not invented and will require explicit schema approval before implementation.
3. **Payment Gateway (Razorpay) Deferred**: Payment integration remains unimplemented (`paymentIntegrationPending: true`).
4. **FCM Push Delivery Deferred**: In-app notifications are persisted in MySQL; push notification delivery and chat remain outside this stage.
