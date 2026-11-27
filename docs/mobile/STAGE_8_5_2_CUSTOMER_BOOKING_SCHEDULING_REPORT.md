# House Boy — Stage 8.5.2: Customer Booking Scheduling Report

**Date:** November 26, 2026  
**Stage:** 8.5.2 — Customer Booking Scheduling  
**Status:** Completed (Ready for Review)  
**Target Repository:** `E:\HouseBoy`  

---

## 1. Overview

Stage 8.5.2 implements the end-to-end **Customer Booking Scheduling** flow across `@house-boy/shared`, the Express/Prisma backend (`apps/api`), and the React Native Expo mobile app (`apps/mobile`), strictly honoring all business, security, timezone, and pricing safety rules:

- **Chennai Local Timezone (`Asia/Kolkata`, UTC+05:30):** All date selection, lead-time enforcement, worker availability windows, exceptions, and booking slot timestamps are computed in `Asia/Kolkata`.
- **Server-Authoritative Availability & Conflict Engine:** Available dates and time slots are computed on the backend from real `WorkerProfile`, `WorkerService`, `WorkerAvailability`, `WorkerAvailabilityException`, `Booking`, and `BookingAssignment` records—never invented on the client.
- **Zero Fabricated Pricing / Zero Unpriced Confirmation:** The database currently has `0` `ServicePricing` records. Customers can explore scheduling, pick an address, date, and time slot, and review all booking details, while confirmation remains blocked with a clear explanation that approved pricing and online prepaid payment are required before confirmation.

---

## 2. Screens & Components Implemented

### Mobile Screens
1. **Service Details (`apps/mobile/src/components/ServiceDetailsScreen.tsx`)**
   - Displays service scope, category, estimated/minimum duration, and pricing state.
   - When pricing is pending approval, displays the `Pricing Pending Approval` banner while allowing the customer to tap **Explore Scheduling & Slots** to check availability and review booking details.
2. **Booking Scheduling & Review Screen (`apps/mobile/app/(customer)/book.tsx`)**
   - Multi-step customer journey (`configure` → `review`):
     1. Service summary (duration, buffer, quantity for hourly/unit-based services).
     2. Address selection (default address first, add/manage address navigation).
     3. Date selection in `Asia/Kolkata` with past/unavailable dates disabled.
     4. Time slot selection with unavailable states and suggested alternative dates/slots.
     5. Optional special instructions.
     6. Server-validated **Booking Review** screen (`POST /api/v1/bookings/validate-schedule`) showing service, category, address, date/time (IST), duration/buffer, and pricing status.
     7. Confirmation button gated by `reviewData.canConfirm` (blocked when pricing is pending or online prepaid payment is not yet integrated).
3. **Address Form Return Flow (`apps/mobile/app/(customer)/address-form.tsx`)**
   - Supports returning directly to `/(customer)/book` with the newly created `selectedAddressId` when launched from booking scheduling.

### Reusable Mobile Components (`apps/mobile/src/components/`)
- `BookingServiceSummary.tsx` — Service name, category, duration, buffer, and approved/pending pricing badge.
- `BookingAddressSelector.tsx` — Sorts default address first, reuses `AddressSelector`, and navigates to add a new address.
- `BookingDatePicker.tsx` — Horizontal Chennai (`Asia/Kolkata`) date picker with loading, error/retry, selected date banner, and disabled unavailable/past dates.
- `BookingTimeSlotSelector.tsx` — Server-driven time slot grid with selected/unavailable states and suggested alternative dates/slots.
- `BookingSummary.tsx` — Booking Review card displaying service, category, address, date/time (IST), duration, buffer, and pricing/confirmation gate.
- `BookingAvailabilityState.tsx` — Shared status banner for `loading`, `unavailable`, `error`, `pricing_pending`, and `ready` states with retry and suggestion chips.

---

## 3. Backend APIs Implemented

All customer scheduling endpoints are mounted under `/api/v1/bookings` with `[requireAuth, requireActiveUser, requireRole(Role.customer)]` and strict Zod validation:

| Method & Path | Purpose |
|---|---|
| `GET /api/v1/bookings/available-dates` | Returns next 1–30 days in `Asia/Kolkata` with per-date availability counts, service metadata, buffer minutes, and pricing availability (`pricingAvailable`, `pricing: null` if unpriced). |
| `GET /api/v1/bookings/available-slots` | Returns time slots (`08:00`–`19:00` IST) evaluated against lead time, customer conflicts, qualified active/approved workers, worker schedules, exceptions, and assignment buffers. |
| `POST /api/v1/bookings/validate-schedule` | Server-authoritative validation of service, address ownership, schedule, worker availability, and pricing; returns `BookingReviewDataDto` with `canConfirm` and `confirmationBlockedReason`. |
| `GET /api/v1/bookings/review` | Query-based equivalent returning `BookingReviewDataDto` for booking review data. |
| `POST /api/v1/bookings` | Transactional booking creation with `SELECT ... FOR UPDATE` on `customer_profiles`, strict `SERVICE_PRICING_UNAVAILABLE` guard, address ownership verification, and worker availability verification. |

---

## 4. Availability Calculation Logic (`apps/api/src/modules/bookings/scheduling.utils.ts`)

1. **Timezone:** All dates and slots are interpreted in `Asia/Kolkata` (`UTC+05:30`), with `MIN_LEAD_TIME_MINUTES = 60` and `MAX_ADVANCE_DAYS = 30`.
2. **Service Buffer:**
   - `45 minutes` for heavy services (`full-home-deep-cleaning`, `single-room-accent-wall-painting`, `single-room-accent-wall`).
   - `30 minutes` for all standard services.
3. **Worker Qualification & Status Filter:**
   - `verificationStatus === 'approved'`, `isVerified === true`, `isAvailable === true`
   - `user.status === 'active'` and `user.deletedAt === null`
   - Active `WorkerService` mapping (`isActive === true`) for the requested `serviceId`.
4. **Schedule & Exceptions:**
   - Evaluates `WorkerAvailability` for the Chennai `dayOfWeek` (`0..6`).
   - Applies `WorkerAvailabilityException`: full-day `leave`/`unavailable` blocks the day; partial `leave`/`unavailable` blocks overlapping slots; `custom_hours` overrides regular working windows for that date.
5. **Conflict & Buffer Formula:**
   - Checks active `BookingAssignment` (`offered` with `expiresAt > now`, or `accepted`) on non-cancelled bookings:
     `existingStart < requestedEnd + buffer && existingEnd + buffer > requestedStart`
6. **Privacy:** Worker IDs, names, phones, and emails are never returned by customer availability endpoints.

---

## 5. Files Created and Modified

### Shared (`packages/shared`)
- Modified: `packages/shared/src/schemas/booking.schema.ts`
- Modified: `packages/shared/src/types/booking.types.ts`

### Backend (`apps/api`)
- Modified: `apps/api/src/common/utils/locking.ts` (added `lockQualifiedWorkersForService` and `lockCustomerProfileRow`)
- Created: `apps/api/src/modules/bookings/scheduling.utils.ts`
- Modified: `apps/api/src/modules/bookings/bookings.service.ts`
- Modified: `apps/api/src/modules/bookings/bookings.controller.ts`
- Modified: `apps/api/src/modules/bookings/index.ts`
- Created: `apps/api/tests/integration/booking-scheduling.test.ts`

### Mobile (`apps/mobile`)
- Created: `apps/mobile/src/components/BookingServiceSummary.tsx`
- Created: `apps/mobile/src/components/BookingAddressSelector.tsx`
- Created: `apps/mobile/src/components/BookingDatePicker.tsx`
- Created: `apps/mobile/src/components/BookingTimeSlotSelector.tsx`
- Created: `apps/mobile/src/components/BookingSummary.tsx`
- Created: `apps/mobile/src/components/BookingAvailabilityState.tsx`
- Modified: `apps/mobile/src/components/index.ts`
- Modified: `apps/mobile/src/components/ServiceDetailsScreen.tsx`
- Modified: `apps/mobile/src/components/CustomerBottomNavigation.tsx`
- Modified: `apps/mobile/src/types/customer.types.ts`
- Modified: `apps/mobile/src/services/booking.service.ts`
- Modified: `apps/mobile/src/hooks/useCustomerQueries.ts`
- Modified: `apps/mobile/app/index.tsx`
- Modified: `apps/mobile/app/(auth)/index.tsx`
- Modified: `apps/mobile/app/(auth)/login.tsx`
- Modified: `apps/mobile/app/(auth)/register.tsx`
- Modified: `apps/mobile/app/(customer)/(tabs)/index.tsx`
- Modified: `apps/mobile/app/(customer)/addresses.tsx`
- Modified: `apps/mobile/app/(customer)/book.tsx`
- Modified: `apps/mobile/app/(customer)/booking-detail.tsx`
- Modified: `apps/mobile/app/(customer)/services.tsx`
- Modified: `apps/mobile/app/(customer)/services/[id].tsx`
- Modified: `apps/mobile/app/(customer)/address-form.tsx`
- Modified: `apps/mobile/tests/customer.navigation.test.ts`
- Created: `apps/mobile/tests/booking.scheduling.test.ts`

### Documentation
- Created: `docs/mobile/STAGE_8_5_2_CUSTOMER_BOOKING_SCHEDULING_REPORT.md`

---

## 6. Database Changes

- **None.** All functionality uses the existing Prisma schema (`Service`, `ServicePricing`, `CustomerAddress`, `WorkerProfile`, `WorkerService`, `WorkerAvailability`, `WorkerAvailabilityException`, `Booking`, `BookingAssignment`).
- No `prisma db push`, no migrations, and no fake pricing, worker, booking, or payment records were created.

---

## 7. Security, Typed Routes & Concurrency Audit

- **Authenticated Identity & Ownership:** Customer identity (`req.dbUser` / `customerProfileId`) is derived strictly on the backend. Address ownership (`customerProfileId` + `deletedAt: null`) is verified on `/validate-schedule`, `/available-slots`, and `POST /bookings`.
- **Worker Concurrency & Deadlock Prevention:**
  - `createBooking` resolves the active `service` first and executes inside `prisma.$transaction`.
  - **Level 2 Lock (`worker_profiles`):** `lockQualifiedWorkersForService(tx, service.id)` acquires `SELECT wp.id FROM worker_profiles wp INNER JOIN worker_services ws ... ORDER BY wp.id ASC FOR UPDATE` on all qualified, active, approved workers for that service.
  - **Level 4 Lock (`customer_profiles`):** `lockCustomerProfileRow(tx, customerProfileId)` acquires `SELECT id FROM customer_profiles WHERE id = ? FOR UPDATE` AFTER Level 2, strictly preserving the Global Lock Order Hierarchy (`Level 1: bookings -> Level 2: worker_profiles -> Level 3: payments -> Level 4: customer_profiles`) to eliminate deadlocks.
  - **Post-Lock Revalidation:** Customer booking overlap and worker availability (schedule, exceptions, and existing assignment conflicts + 30/45-minute buffer) are revalidated inside the transaction after acquiring `FOR UPDATE` locks, preventing concurrent requests from double-booking the last available worker (`409 NO_WORKER_AVAILABLE`).
- **Expo Router Typed Routes Fix:**
  - Updated all customer tab navigation literals to use the actual registered routes in `.expo/types/router.d.ts`: `/(customer)/(tabs)`, `/(customer)/(tabs)/bookings`, `/(customer)/(tabs)/help`, and `/(customer)/(tabs)/profile` across auth redirects, customer screens, `CustomerBottomNavigation.tsx`, and `tests/customer.navigation.test.ts`, without broad `any` casts or disabling strict TypeScript checks.
- **Privacy:** Worker private information is never exposed on availability or scheduling endpoints.

---

## 8. Test & Build Results

| Check | Command | Result |
|---|---|---|
| Shared Build | `pnpm --filter @house-boy/shared build` | Passed |
| Backend Typecheck | `pnpm --filter @house-boy/api typecheck` | Passed |
| Backend Build | `pnpm --filter @house-boy/api build` | Passed |
| Backend Tests | `pnpm --filter @house-boy/api test` | Passed (18 suites, 205 tests) |
| Mobile Typecheck | `pnpm --filter @house-boy/mobile typecheck` | Passed (0 errors) |
| Mobile ESLint | `pnpm --filter @house-boy/mobile lint` | Passed (0 errors, 4 pre-existing warnings) |
| Mobile Tests | `pnpm --filter @house-boy/mobile test` | Passed (12 suites, 117 tests) |
| Admin Typecheck & Build | `pnpm --filter @house-boy/admin build` | Passed |
| Android Expo Export | `pnpm --filter @house-boy/mobile exec expo export --platform android` | Passed |

---

## 9. Screenshots

- Visual device/emulator screenshots were not captured in this CLI-only session; Android Metro/Hermes bundling was verified via `expo export --platform android`.

---

## 10. Remaining Limitations

1. **Zero `ServicePricing` Records in DB:** Until admin pricing is approved and published in `service_pricing`, customers can schedule and review bookings, but confirmation remains blocked.
2. **Online Prepaid Payment Integration Pending:** Razorpay / online prepaid checkout is intentionally deferred to the payment integration stage; bookings cannot be confirmed without approved pricing and payment.
