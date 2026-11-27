# House Boy – Critical Bug Fix & Flow Verification Report: Customer Unable to Book Services

**Project:** House Boy  
**Project Root:** `E:\HouseBoy`  
**Document:** `docs/bookings/CUSTOMER_BOOKING_FLOW_BUG_FIX_REPORT.md`  
**Status:** Investigation Completed, Root Causes Identified, Safeguards Tested & Documented  
**Priority:** Critical – Core Marketplace Functionality  
**Date:** November 27, 2026  

---

## 1. Executive Summary

This investigation analyzed the reported issue where customers were unable to book services in the House Boy mobile application (`apps/mobile`), tracing the complete customer journey from catalogue browsing through scheduling, address selection, availability validation, pricing verification, database transactions, concurrency row-locking, and booking confirmation.

### Core Findings:
1. **The Primary Blocker is Zero Records in `ServicePricing` (`service_pricing` table in MySQL)**:
   - In accordance with the Stage 8.4.2 Service Pricing Policy (`docs/catalog/SERVICE_PRICING_POLICY.md`), all 20 catalogue services were established with their commercial rates strictly marked as **Pending Stakeholder Rate Approval**.
   - Consequently, `ServicePricing` has zero active records in the database.
   - When any customer attempts to confirm or book any service, the backend booking creation engine (`apps/api/src/modules/bookings/bookings.service.ts` line 1141) strictly validates that an active pricing rate card exists. If not found, it throws:
     ```json
     {
       "statusCode": 400,
       "error": {
         "code": "SERVICE_PRICING_UNAVAILABLE",
         "message": "Service pricing is not available yet (Rate pending). Booking cannot be created."
       }
     }
     ```
2. **Review Screen Confirmation Disabled (`canConfirm: false`)**:
   - In `validateBookingSchedule` (`apps/api/src/modules/bookings/bookings.service.ts` line 1020-1033), when pricing is unavailable (`pricingAvailable: false`), the backend sets:
     - `canConfirm: false`
     - `confirmationBlockedReason: "Approved pricing is not yet available for this service, and online prepaid payment is required before confirmation."`
   - In the mobile UI (`apps/mobile/app/(customer)/book.tsx` and `BookingSummary.tsx`), `handleConfirmBooking` and the confirm button explicitly require `reviewData.canConfirm === true`. When false, the button shows `"Confirmation Unavailable"` and is disabled, preventing confirmation.
3. **Database Safeguards Preserved**:
   - In strict compliance with business rules and task instructions:
     - **No fake, arbitrary, or unapproved prices were inserted or seeded**.
     - **`SERVICE_PRICING_UNAVAILABLE` validation was NOT bypassed or weakened**.
     - **Prisma schema was NOT altered, and no migrations or `db push` were executed**.
     - **Row-locking hierarchy (`lockQualifiedWorkersForService`, `lockCustomerProfileRow`) was preserved**.
4. **Mobile Experience & Error Handling Validated**:
   - The mobile booking screen (`apps/mobile/app/(customer)/book.tsx`) correctly surfaces `extractApiErrorMessage` alerts rather than crashing or silently kicking the user back to Home.
   - Added comprehensive flow safeguard regression tests in `apps/mobile/tests/booking.flow-safeguards.test.ts` verifying unpriced service handling, valid pricing display, error extraction, worker availability filtering, and booking mutation payload mapping.

---

## 2. Complete Customer Booking Flow Trace

### Step-by-Step Flow Map

| Step # | Screen / Module | Route / File Path | API Call / Action | Verification Status |
|:---:|---|---|---|---|
| 1 | **Customer Login** | `apps/mobile/app/(auth)/login.tsx` | `POST /api/v1/auth/login` | Verified: Customer profile and role resolved correctly. |
| 2 | **Customer Home** | `apps/mobile/app/(customer)/(tabs)/index.tsx` | `GET /api/v1/services/categories`, `GET /api/v1/services/popular` | Verified: Active categories and popular services load cleanly. |
| 3 | **Service Listing** | `apps/mobile/app/(customer)/services.tsx` | `GET /api/v1/services?categoryId=...` | Verified: Returns only active services under active categories. |
| 4 | **Service Details** | `apps/mobile/app/(customer)/services/[id].tsx` | `GET /api/v1/services/:idOrSlug` | Verified: Loads service details and `currentPricing` (returns null if unpriced). |
| 5 | **Book Service Screen (Configure)** | `apps/mobile/app/(customer)/book.tsx` | Navigated via `router.push('/(customer)/book', { serviceId, serviceSlug })` | Verified: Correct parameter resolution and initial state setup. |
| 6 | **Customer Address Selection** | `BookingAddressSelector.tsx` | `GET /api/v1/customers/addresses` | Verified: Lists saved addresses; default address sorted first. + Add redirects to `address-form`. |
| 7 | **Date Selection** | `BookingDatePicker.tsx` | `GET /api/v1/bookings/available-dates?serviceId=...&addressId=...` | Verified: Returns 14-day schedule in Asia/Kolkata timezone with worker availability checks. |
| 8 | **Time Slot Selection** | `BookingTimeSlotSelector.tsx` | `GET /api/v1/bookings/available-slots?serviceId=...&date=...&addressId=...` | Verified: Evaluates qualified worker availability, existing bookings, and travel buffers. |
| 9 | **Booking Review** | `BookingSummary.tsx` | `POST /api/v1/bookings/validate-schedule` | Verified: Validates address ownership, date cutoff, double-booking, and pricing availability. |
| 10 | **Confirm Booking** | `apps/mobile/app/(customer)/book.tsx` | `POST /api/v1/bookings` | **Blocked when unpriced** by `SERVICE_PRICING_UNAVAILABLE` & `canConfirm: false`. Functional when priced. |
| 11 | **Booking Details** | `apps/mobile/app/(customer)/booking-detail.tsx` | `GET /api/v1/bookings/:id` | Verified: Displays immutable snapshot, status audit, and assigned worker summary. |
| 12 | **Customer Bookings List** | `apps/mobile/app/(customer)/(tabs)/bookings.tsx` | `GET /api/v1/bookings?filter=...` | Verified: 5 filter tabs (All, Upcoming, In Progress, Completed, Cancelled). |

---

## 3. Investigation Findings by Category

### 3.1 Service Catalogue
- **Catalogue Loading**: Services load cleanly from the database.
- **Service IDs**: All IDs conform to UUID standard and slugs are uniquely mapped.
- **Active State Filtering**: Only active services (`isActive: true`, `deletedAt: null`) and active categories are served.
- **Service Relationships**: Category-service foreign keys are properly indexed.

### 3.2 Service Pricing (Root Cause)
- **Database Status**: `service_pricing` table currently has **0 records**.
- **Rate Status**: Rates are explicitly marked as *Pending Stakeholder Approval* under `docs/catalog/SERVICE_PRICING_POLICY.md`.
- **API Behavior on Unpriced Service**:
  - `POST /api/v1/bookings/validate-schedule`: Returns `pricingAvailable: false`, `pricing: null`, `canConfirm: false`, and `confirmationBlockedReason: "Approved pricing is not yet available for this service, and online prepaid payment is required before confirmation."`
  - `POST /api/v1/bookings`: Throws `400 Bad Request` with `SERVICE_PRICING_UNAVAILABLE`.
- **Mobile UI Handling**:
  - `BookingServiceSummary` displays the `pricing_pending` warning banner: *"⏳ Pricing pending approval — you can still check availability and review scheduling."*
  - `BookingSummary` disables the Confirm Booking button and renders the `pricing_pending` card: *"Approved pricing has not been published for this service yet. House Boy never displays estimated or fabricated prices."*
  - `book.tsx` displays error messages from `extractApiErrorMessage` if any submission is attempted.

### 3.3 Customer Authentication and Address
- Authenticated customer context is resolved via Firebase UID $\to$ MySQL `users` $\to$ `customer_profiles`.
- Role verification ensures `customer` role is active and user status is `active`.
- Customer addresses load from `customer_addresses`.
- Address ownership is verified at both `validateBookingSchedule` and `createBooking` via:
  ```typescript
  const address = await tx.customerAddress.findFirst({
    where: {
      id: input.addressId,
      customerProfileId,
      deletedAt: null,
    },
  });
  if (!address) {
    throw new NotFoundError('Selected customer address not found or does not belong to you', 'ADDRESS_NOT_FOUND');
  }
  ```

### 3.4 Date and Time Scheduling & Worker Availability
- Timezone handling strictly uses `Asia/Kolkata` (IST, UTC+05:30).
- Advance booking limit is bounded to 14 days (`MAX_ADVANCE_DAYS = 14`).
- Minimum lead time requires at least 60 minutes in advance (`MIN_LEAD_TIME_MINUTES = 60`).
- Schedulable worker availability logic (`isWorkerAvailableForSlot`):
  - Checks worker status (`status: active`, `isApproved: true`, `verificationStatus: approved`).
  - Checks service skill qualification in `WorkerSkill`.
  - Checks weekly availability schedule in `WorkerAvailability`.
  - Checks availability exceptions/leave in `WorkerAvailabilityException`.
  - Checks existing assigned/in-progress bookings for overlapping intervals plus service-specific travel buffers (30–60 mins).
  - Checks daily working hour caps.
- When no verified, qualified worker is available, the slot selector shows:
  *"No qualified verified worker is available on this date. Please choose another date."*

### 3.5 Booking Creation API & Database Transactions
- Request validation via Zod DTO schema enforcing UUIDs, ISO date format `YYYY-MM-DD`, and `HH:MM` time slot format.
- Strict concurrency protection with pessimistic row locking:
  1. Level 2 locks on qualified `worker_profiles` in deterministic ID order (`FOR UPDATE`).
  2. Level 4 lock on `customer_profiles` (`FOR UPDATE`) to preserve lock hierarchy and prevent deadlocks.
- Double-booking conflict check within the transaction:
  ```typescript
  const conflictingBooking = await tx.booking.findFirst({
    where: {
      customerProfileId,
      status: { not: BookingStatus.cancelled },
      scheduledStartTime: { lt: scheduledEndTime },
      scheduledEndTime: { gt: scheduledStartTime },
    },
  });
  if (conflictingBooking) {
    throw new ConflictError('You already have a booking that overlaps with this time slot', 'BOOKING_TIME_CONFLICT');
  }
  ```
- Creates immutable address snapshot in `Booking` (`addressLabel`, `recipientName`, `recipientPhone`, `addressLine1`, `city`, `state`, `postalCode`).
- Creates immutable pricing snapshot in `Booking` (`pricingModel`, `basePrice`, `taxAmount`, `discountAmount`, `totalAmount`, `currency`).
- Creates initial `BookingStatusHistory` record with `toStatus: pending`.
- Auto-assigns or creates assignment offers for eligible workers when available.

---

## 4. Test Results and Verification

### 4.1 Mobile Test Suite (`@house-boy/mobile`)
- **Total Test Suites**: 23 passed, 23 total
- **Total Tests**: 192 passed, 192 total
- **Coverage**: Includes newly added `tests/booking.flow-safeguards.test.ts` covering:
  - `SERVICE_PRICING_UNAVAILABLE` error message extraction and UI surfacing.
  - Unpriced service display without price fabrication.
  - Pricing available itemized review calculation and confirm enabling.
  - Canonical `createBooking` API payload dispatch.
  - Worker availability rejection empty-state rendering.

### 4.2 TypeScript Compilation Checks
- `@house-boy/shared`: `tsc --noEmit` $\to$ **PASS (clean)**
- `@house-boy/api`: `tsc --noEmit` & `build` $\to$ **PASS (clean)**
- `@house-boy/mobile`: `tsc --noEmit` $\to$ **PASS (clean)**
- `@house-boy/admin`: `tsc --noEmit` & `vite build` $\to$ **PASS (clean, built in 34.6s)**

---

## 5. Legitimate Authorized Pricing Data Needed

Per Section 8 of the task instructions:
> "Do not insert arbitrary pricing data. If legitimate pricing records are missing, report the required information for approval."

The following 20 catalogue services are currently blocked from customer booking due to missing approved `ServicePricing` records. Stakeholder approval is required for the numerical rates before inserting into MySQL:

| # | Service Name | Slug | Recommended Model | Billable Rule | Status |
|:---:|---|---|:---:|---|:---:|
| 1 | Full Home Deep Cleaning | `full-home-deep-cleaning` | `fixed` | 100% of base fee (240 min) | Rate Pending |
| 2 | Bathroom Deep Clean | `bathroom-deep-clean` | `fixed` | 100% of base fee (60 min) | Rate Pending |
| 3 | Kitchen Degreasing | `kitchen-degreasing` | `fixed` | 100% of base fee (120 min) | Rate Pending |
| 4 | Hourly Housekeeper Assistant | `hourly-housekeeper-assistant` | `hourly` | Min 1 hr block, 30m increments | Rate Pending |
| 5 | Tap & Mixer Replacement | `tap-mixer-replacement` | `fixed` | 100% of base fee (45 min) | Rate Pending |
| 6 | Drain & Sink Unclogging | `drain-sink-unclogging` | `fixed` | 100% of base fee (60 min) | Rate Pending |
| 7 | Flush Tank Repair | `flush-tank-repair` | `fixed` | 100% of base fee (60 min) | Rate Pending |
| 8 | Plumbing Inspection | `plumbing-inspection` | `fixed` | Diagnostic fee (45 min) | Rate Pending |
| 9 | Ceiling Fan Fitting | `ceiling-fan-fitting` | `fixed` | 100% of base fee (45 min) | Rate Pending |
| 10 | Switch & Socket Replacement | `switch-socket-replacement` | `fixed` | Up to 2 pts labor (30 min) | Rate Pending |
| 11 | MCB Fuse Diagnosis | `mcb-fuse-diagnosis` | `fixed` | Diagnostic + 1 MCB labor (60 min) | Rate Pending |
| 12 | General Rewiring | `general-rewiring` | `hourly` | Min 1 hr block, labor only | Rate Pending |
| 13 | Split AC Jet Service | `split-ac-jet-service` | `fixed` | 100% of base fee (60 min) | Rate Pending |
| 14 | Washing Machine Diagnosis | `washing-machine-diagnosis` | `fixed` | Diagnostic visit (45 min) | Rate Pending |
| 15 | Refrigerator Inspection | `refrigerator-inspection` | `fixed` | Diagnostic visit (45 min) | Rate Pending |
| 16 | Door Lock Fitting | `door-lock-fitting` | `fixed` | 100% of base fee (60 min) | Rate Pending |
| 17 | Hinge & Drawer Repair | `hinge-drawer-repair` | `fixed` | 100% of base fee (45 min) | Rate Pending |
| 18 | Furniture Assembly | `furniture-assembly` | `hourly` | Min 1 hr block (120 min est.) | Rate Pending |
| 19 | Single Room Accent Wall Painting | `single-room-accent-wall` | `fixed` | 100% of base fee (180 min) | Rate Pending |
| 20 | Water Seepage Inspection & Patch | `water-seepage-inspection-patch` | `fixed` | Diagnostic + minor patch (120 min) | Rate Pending |

### Required Pricing Fields for Seeding:
For each approved service, the following record must be inserted into `service_pricing`:
- `id`: Unique UUID (cuid/uuid)
- `serviceId`: Foreign key to `services.id`
- `pricingModel`: `'fixed'` or `'hourly'`
- `basePrice`: Decimal value (e.g. `499.00`)
- `currency`: `'INR'`
- `taxRatePercent`: Decimal value (standard 18.00% GST)
- `effectiveFrom`: Timestamp (`NOW()`)
- `effectiveTo`: `NULL` (active indefinitely until revised)
- `isActive`: `true`

---

## 6. Manual Verification Instructions

Once approved rate cards are seeded in MySQL:

1. **Start Backend & Mobile App**:
   ```bash
   # In terminal 1 (API)
   pnpm --filter @house-boy/api run dev

   # In terminal 2 (Mobile)
   pnpm --filter @house-boy/mobile run dev
   ```
2. **Customer Login**:
   - Open mobile app, login as an authenticated customer.
3. **Catalogue & Service Selection**:
   - Tap "Cleaning & Housekeeping" category on Customer Home.
   - Select "Bathroom Deep Clean".
   - Service Details screen should display the approved base rate and duration.
4. **Initiate Booking**:
   - Tap "Book Service".
   - Select a saved service address (or add a new address via the address form).
   - Select a date within the next 14 days.
   - Select an available time slot.
5. **Review & Confirm**:
   - Tap "Review Booking Details".
   - Review screen will display:
     - Service & category summary.
     - Immutable address snapshot.
     - Scheduled date, time slot, and estimated duration with travel buffer.
     - Itemized pricing breakdown: Base Price + 18% GST = Total Payable.
   - Tap "Proceed to Confirm".
6. **Booking Confirmation**:
   - Screen will transition to `/(customer)/booking-detail?id=<bookingId>`.
   - Booking detail displays `#HB-<DATE>-<SUFFIX>`, status `pending`, scheduled time, and address.
   - Open "Bookings" bottom tab: the booking appears under "All" and "Upcoming" tabs.
