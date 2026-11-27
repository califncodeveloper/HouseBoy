# HOUSE BOY – Stage 8.5: Customer Booking Module Implementation Report

**Stage:** Stage 8.5 – Customer Booking Module  
**Previous Stage:** Stage 8.4.4 – Service Catalogue Data Verification  
**Status:** Implemented & Verified (Tests, Typecheck, Lint, Builds Passing)

---

## 1. Architecture Audit

An initial audit of the monorepo (`apps/api`, `apps/mobile`, `apps/admin`, `packages/shared`) revealed:

- **Database (`apps/api/prisma/schema.prisma`)**: The 21-entity MySQL schema already defined `Booking`, `BookingAssignment` (including the `active_booking_id` virtual generated column constraint), `BookingStatusHistory`, `CustomerAddress`, `Service`, `ServicePricing`, `WorkerProfile`, `WorkerService`, `WorkerAvailability`, `WorkerAvailabilityException`, and `Notification`, along with `BookingStatus`, `AssignmentStatus`, and `PricingModel` enums.
- **Backend (`apps/api`)**:
  - `auth` and `services` modules were implemented with Firebase ID token authentication, MySQL role/profile hydration (`requireAuth`, `requireActiveUser`, `requireRole`, `requireAdmin`, `requireApprovedWorker`), Zod request validation, standardized `ApiResponse` envelopes, and deterministic MySQL row-locking helpers (`apps/api/src/common/utils/locking.ts`).
  - `bookings`, `customers`, `notifications`, `payments`, and `workers` modules were foundation placeholders (`Router()` only).
  - No payment gateway integration (`payments` module) or FCM push delivery was implemented.
- **Mobile (`apps/mobile`)**:
  - `apps/mobile/app/(customer)/services.tsx` and `index.tsx` consumed live catalogue APIs (`useServicesQuery`, `useServiceDetailQuery`, `useServiceCategoriesQuery`).
  - `apps/mobile/app/(customer)/bookings.tsx` and `addresses.tsx` were Stage 8.3 placeholders.
  - `apps/mobile/src/services/catalog.service.ts` already targeted `GET /bookings/upcoming` and `GET /customers/addresses`.
- **Admin (`apps/admin`)**:
  - `apps/admin/src/features/bookings/pages/BookingsPage.tsx` was a Stage 4 placeholder; no live booking APIs existed for it yet.

---

## 2. Database Changes

**No Prisma schema modifications or migrations were required.**  
All required booking, address snapshot, pricing snapshot, worker assignment, status history, and notification structures were already present in `apps/api/prisma/schema.prisma`:

- `bookings` (`booking_reference` unique index, `idx_bookings_customer_history`, `idx_bookings_schedule_conflict`, `idx_bookings_admin_search`, `idx_bookings_service`).
- `booking_assignments` (`uq_ba_active_booking` virtual generated column preventing multiple active assignments per booking).
- `booking_status_histories` (immutable audit trail of status transitions).
- `customer_addresses` (soft-deletable customer address book with `is_default`).
- `notifications` (in-app notification persistence).

All multi-step booking mutations execute inside `prisma.$transaction` with deterministic `SELECT ... FOR UPDATE` row locking (`customer_profiles`, `bookings`, `worker_profiles`).

---

## 3. Shared Contracts (`packages/shared`)

- Added `packages/shared/src/schemas/booking.schema.ts`:
  - `createBookingSchema` (`.strict()` — rejects client-injected `totalAmount`, `status`, `customerProfileId`, etc.)
  - `getAvailableSlotsQuerySchema`, `getBookingsQuerySchema`, `bookingIdParamsSchema`, `cancelBookingSchema`, `updateBookingStatusSchema`, `assignWorkerSchema`
- Added `packages/shared/src/schemas/address.schema.ts`:
  - `createCustomerAddressSchema`, `updateCustomerAddressSchema`, `addressIdParamsSchema`
- Extended `packages/shared/src/types/booking.types.ts` with `CustomerAddressDto`, `TimeSlotDto`, `AvailableSlotsResponseDto`, `BookingSummaryDto`, `BookingDetailDto`, `BookingAddressSnapshotDto`, `BookingPricingSnapshotDto`, `BookingAssignedWorkerDto`, `BookingStatusHistoryDto`.

---

## 4. API Endpoints Implemented (`apps/api`)

### Customer Addresses (`/api/v1/customers`)
- `GET /api/v1/customers/addresses` – List authenticated customer's active addresses.
- `POST /api/v1/customers/addresses` – Create a new address (transactionally manages `isDefault`).
- `PATCH /api/v1/customers/addresses/:id` – Update an owned address.
- `DELETE /api/v1/customers/addresses/:id` – Soft-delete an owned address.

### Customer Bookings (`/api/v1/bookings`)
- `GET /api/v1/bookings/available-slots?serviceId=...&date=YYYY-MM-DD` – Returns hourly slots (`08:00`–`19:00`), marks past/lead-time (<60 min) slots unavailable, and marks slots conflicting with the customer's existing non-cancelled bookings unavailable.
- `GET /api/v1/bookings/upcoming` – Returns up to 5 upcoming bookings for the home dashboard.
- `POST /api/v1/bookings` – Transactionally creates a booking:
  - Locks `customer_profiles` row to serialize concurrent requests.
  - Verifies active `Service` & `ServiceCategory`.
  - Verifies active `ServicePricing` (`Rate pending` services are rejected with `400 SERVICE_PRICING_UNAVAILABLE`).
  - Derives authoritative pricing for `fixed`, `hourly` (enforcing `minimumDurationMinutes`), and `unit_based` models plus tax.
  - Verifies `CustomerAddress` ownership and copies an immutable address snapshot.
  - Rejects past dates/times and overlapping active bookings (`409 BOOKING_TIME_CONFLICT`).
  - Creates initial `BookingStatusHistory` (`pending`) and in-app `Notification`.
- `GET /api/v1/bookings` – Paginated booking history with `filter` (`upcoming`, `completed`, `cancelled`, `all`) and `status`.
- `GET /api/v1/bookings/:id` – Booking detail (enforces customer ownership, assigned worker, or admin).
- `PATCH /api/v1/bookings/:id/cancel` – Transactionally cancels eligible bookings, cancels active worker assignments, records `BookingStatusHistory`, and notifies customer and assigned worker.

### Admin & Worker Integration (`/api/v1/bookings`)
- `GET /api/v1/bookings/admin` (`requireAdmin`) – Paginated list of all bookings.
- `PATCH /api/v1/bookings/:id/status` (`requireAdmin`) – Enforces valid lifecycle transitions.
- `POST /api/v1/bookings/:id/assign` (`requireAdmin`) – Locks booking and worker (`lockBookingAndWorker`), verifies approved/verified/available worker offering the service, checks worker schedule conflicts, creates `BookingAssignment`, transitions booking to `assigned`, and notifies both worker and customer.
- `GET /api/v1/bookings/worker/assigned` (`requireApprovedWorker`) – Lists only bookings assigned to the authenticated worker.
- `PATCH /api/v1/bookings/:id/worker-status` (`requireApprovedWorker`) – Restricts worker transitions to `assigned -> accepted -> in_progress -> completed`.

### Notifications (`/api/v1/notifications`)
- `notifications.service.ts` persists durable in-app `Notification` records on booking creation, confirmation, worker assignment, status changes, and cancellation.
- `GET /api/v1/notifications` and `PATCH /api/v1/notifications/:id/read` expose in-app notifications to authenticated users.

---

## 5. Booking Lifecycle

Using the existing `BookingStatus` enum (`pending`, `confirmed`, `assigned`, `accepted`, `in_progress`, `completed`, `cancelled`):

- `pending` → `confirmed` | `assigned` | `cancelled`
- `confirmed` → `assigned` | `cancelled`
- `assigned` → `accepted` | `confirmed` | `cancelled`
- `accepted` → `in_progress` | `cancelled`
- `in_progress` → `completed` | `cancelled`
- `completed`, `cancelled` → terminal (all further transitions rejected with `400 INVALID_STATUS_TRANSITION`)
- Customer cancellation permitted only for: `pending`, `confirmed`, `assigned`, `accepted`.

---

## 6. Mobile Customer Application (`apps/mobile`)

- **Service Selection (`apps/mobile/app/(customer)/services.tsx`)**: Added **Book This Service** CTA for priced services; displays **Rate Pending** banner and blocks booking when `currentPricing === null`.
- **Address Selection & Management (`apps/mobile/app/(customer)/addresses.tsx`)**: Replaced placeholder with live saved address list, **+ Add** address creation form, and **Set as Default** action.
- **Booking Creation & Confirmation (`apps/mobile/app/(customer)/book.tsx`)**: Multi-step scheduling flow with quantity selector (`hourly`/`unit_based`), saved address selector, 14-day date picker, live backend time-slot selector, optional instructions, and review/confirmation screen with price breakdown.
- **Booking Details (`apps/mobile/app/(customer)/booking-detail.tsx`)**: Displays booking reference, status badge, schedule, address snapshot, assigned worker, pricing breakdown, instructions, and **Cancel Booking** flow (shown only when `canCancel` is true).
- **Booking History (`apps/mobile/app/(customer)/bookings.tsx`)**: Replaced placeholder with Upcoming / Completed / Cancelled tabs, loading skeletons, empty states, error retry, and pull-to-refresh.
- **Home Shortcut (`apps/mobile/app/(customer)/index.tsx`)**: Wired `UpcomingBookingsSection` items to navigate to `/(customer)/booking-detail`.

---

## 7. Security & Reliability Controls

- All booking & address endpoints require Firebase authentication + active MySQL user (`requireAuth`, `requireActiveUser`, role middleware).
- Client-supplied prices, customer IDs, and statuses are stripped/rejected by `.strict()` Zod schemas and derived exclusively on the server.
- Cross-customer booking access and cancellation are rejected with `403 BOOKING_ACCESS_DENIED`.
- Concurrent duplicate/overlapping bookings are serialized via `SELECT ... FOR UPDATE` on `customer_profiles` inside `prisma.$transaction`.
- Inactive services (`404 SERVICE_NOT_FOUND`), unpriced services (`400 SERVICE_PRICING_UNAVAILABLE`), and non-owned addresses (`404 ADDRESS_NOT_FOUND`) are rejected.

---

## 8. Test, Build & Lint Verification Results

All checks were executed after the final edit:

| Check | Command | Result |
|---|---|---|
| API Tests | `pnpm --filter @house-boy/api test` | **PASS** — 12/12 suites, 123/123 tests passed (including new `bookings-lifecycle.test.ts` and `bookings.test.ts`; run outside sandbox for Windows `supertest` local socket binding) |
| Mobile Tests | `pnpm --filter @house-boy/mobile test` | **PASS** — 8/8 suites, 80/80 tests passed (including new `booking.workflow.test.ts`) |
| Monorepo Typecheck | `pnpm -r typecheck` | **PASS** — `@house-boy/shared`, `@house-boy/admin`, `@house-boy/mobile`, `@house-boy/api` all exited 0 |
| Mobile Lint | `pnpm --filter @house-boy/mobile lint` | **PASS** — 0 errors (3 pre-existing/minor warnings) |
| Shared Build | `pnpm --filter @house-boy/shared build` | **PASS** — `tsc` exited 0 |
| API Build | `pnpm --filter @house-boy/api build` | **PASS** — `tsc` exited 0 |

---

## 9. Deployment Status & Live Verification

- **Deployment Status**: Not deployed to a remote environment in this stage (local workspace implementation & verification).
- **Live Local Backend & MySQL Verification**: Executed against a live Express server (`createApp()`) connected to the real MySQL `house_boy_db` instance (with in-process Firebase token verification stubbed for ephemeral test users and all temporary records cleaned up afterward, restoring `{"activeServices":0,"activePricing":0,"bookings":0}`):
  - **Rate Pending Rejection**: `POST /api/v1/bookings` on an unpriced service returned `400 SERVICE_PRICING_UNAVAILABLE`.
  - **Concurrent Booking Race & Locking**: Two simultaneous `POST /api/v1/bookings` requests for the same customer and slot serialized via MySQL `SELECT ... FOR UPDATE` on `customer_profiles`: 1 succeeded (`201`, `totalAmount: 1180`) and 1 failed (`409 BOOKING_TIME_CONFLICT`).
  - **Cross-Customer Isolation**: `GET /api/v1/bookings/:id` by another customer returned `403 BOOKING_ACCESS_DENIED`.
  - **Full Lifecycle**: Verified `pending -> confirmed` (admin) `-> assigned` (admin) `-> accepted -> in_progress -> completed` (worker), and confirmed terminal cancellation rejection (`400 INVALID_STATUS_TRANSITION`).
  - **Cancellation & In-App Notifications**: Verified customer cancellation (`PATCH /api/v1/bookings/:id/cancel` → `200`, `cancelled`) and `GET /api/v1/notifications` persisted 8 MySQL notification records across the lifecycle.

---

## 10. Remaining Dependencies & Limitations

1. **Payment Integration Pending**: `apps/api/src/modules/payments/index.ts` remains a placeholder. Bookings are created with `paymentIntegrationPending: true` and no payment gateway charge is attempted during booking creation.
2. **Push Notifications (FCM) Pending**: In-app notifications are persisted to MySQL (`notifications` table), while Firebase Cloud Messaging push delivery to `user_devices` remains to be wired.
3. **Admin & Worker UI Screens**: Backend admin/worker booking APIs are implemented and tested; `apps/admin/src/features/bookings/pages/BookingsPage.tsx` and `apps/mobile/app/(worker)/index.tsx` UI wiring can consume these endpoints in their respective stages.
4. **Approved Catalogue Seeding**: No fake production services, customers, workers, or bookings were seeded, preserving governance rules.
