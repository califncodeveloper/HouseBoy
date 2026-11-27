# House Boy — Stage 8.4.4: Service Catalogue Data Setup & Live Verification Report

**Date:** November 25, 2026  
**Stage:** 8.4.4 (Service Catalogue Data Setup & Live Mobile Verification)  
**Status:** BLOCKED AT STAKEHOLDER APPROVAL & BOOKING MODULE PLACEHOLDER (Audit, Template, Validator, Seed Dry-Run, Live Empty-Catalogue API Verification, and Test Suite Completed)  

---

## 1. Status Distinction Matrix

| Capability | Implemented | Tested | Stakeholder Approved | Seeded in MySQL | Live-Verified |
|---|---|---|---|---|---|
| Prisma Schema (`ServiceCategory`, `Service`, `ServicePricing`, `WorkerService`, `Booking`, `Review`) | Yes | Yes | Yes (Schema) | N/A | Yes |
| Service Images (`services.image_url` / `service_images`) | **No** (Not in `schema.prisma`; `ServiceCategory.iconUrl` only) | N/A | Pending | No | N/A |
| Catalogue Import CSV Template & Validator (`validate-catalogue.ts`) | Yes | Yes (7 unit tests) | N/A | N/A | N/A |
| 6 Categories & 20 Services Scope (`SERVICE_CATALOGUE_FINAL.md`) | Docs Ready | N/A | Direction Approved; **Prices Pending** | **No** (0 rows) | N/A |
| Idempotent Seed Infrastructure (`prisma/seed.ts`) | Yes | Yes (14 unit tests) | N/A | Executed (0 rows inserted) | Yes |
| Service Catalogue REST APIs (`/categories`, `/`, `/:id`, `/popular`) | Yes | Yes (23 integration tests) | N/A | Empty Catalogue | Yes (Empty DB) |
| Customer Mobile Catalogue UI (`index.tsx`, `services.tsx`, `PopularServiceCard.tsx`) | Yes | Yes (Mobile Jest suite) | N/A | Empty Catalogue | Code-audited; device E2E pending seeded data |
| Booking Integration (`bookings` API & mobile booking flow) | **No** (Foundation placeholder) | No | Pending Stage | No | Blocked |

---

## 2. Database Audit (`house_boy_db`)

Inspected `apps/api/prisma/schema.prisma` and queried live MySQL (`house_boy_db`) via Prisma Client without modifying or deleting any records:

| Table / Model | Live Row Count | Key Schema Constraints & Audit Findings |
|---|---:|---|
| `service_categories` (`ServiceCategory`) | `0` | `slug` unique (`VarChar(60)`), `name` (`VarChar(100)`), `iconUrl` (`VarChar(512)?`), `displayOrder` (`Int`), `isActive` (`Boolean`), `deletedAt` (`DateTime?`). |
| `services` (`Service`) | `0` | `slug` unique (`VarChar(80)`), `categoryId` FK (`Restrict` on delete), `name` (`VarChar(150)`), `estimatedDurationMinutes` / `minimumDurationMinutes` (`UnsignedInt`), `isActive`, `deletedAt`. **No `imageUrl` column or `service_images` table exists in `schema.prisma`** (`services.service.ts` currently returns `imageUrl: null`). |
| `service_pricing` (`ServicePricing`) | `0` | `serviceId` FK (`Restrict`), `pricingModel` (`PricingModel` enum: `fixed`, `hourly`, `unit_based`), `basePrice` (`Decimal(12,2)`), `currency` (`VarChar(3)` default `INR`), `taxRatePercent` (`Decimal(5,2)` default `18.00`), `effectiveFrom`, `effectiveTo?`, `isActive`. |
| `worker_services` (`WorkerService`) | `0` | Unique `(workerProfileId, serviceId)`. |
| `bookings` (`Booking`) | `0` | Single `serviceId` FK (`Restrict`), immutable pricing & address snapshot columns. |
| `reviews` (`Review`) | `0` | `bookingId` unique FK, `rating` (`UnsignedTinyInt`), `isPublished`. |
| `users` (`User`) | `1` | Existing user record preserved untouched. |

---

## 3. Catalogue Import Template, Validator & Stakeholder Approval

Per governance rules, no production categories, services, or prices were fabricated or seeded.

1. **Structured Import Template**: Created `docs/catalog/SERVICE_CATALOGUE_IMPORT_TEMPLATE.csv` aligned with Prisma column names and constraints (`category_name`, `category_slug`, `service_name`, `slug`, `short_description`, `description`, `pricing_model`, `base_price`, `currency`, `tax_rate_percent`, `estimated_duration_minutes`, `minimum_duration_minutes`, `image`, `status`).
2. **Catalogue Validation Script**: Created `apps/api/prisma/seeds/validate-catalogue.ts` (`validateCatalogueRows`) and unit tests in `apps/api/tests/unit/validate-catalogue.test.ts` validating:
   - Missing required fields (`MISSING_REQUIRED_FIELD`)
   - Duplicate/conflicting categories (`DUPLICATE_CATEGORY`)
   - Duplicate or malformed service slugs (`DUPLICATE_SERVICE_SLUG`, `INVALID_SLUG_FORMAT`)
   - Invalid `PricingModel` enum values outside `fixed | hourly | unit_based` (`INVALID_PRICING_MODEL`)
   - Non-numeric or negative `basePrice` (`INVALID_PRICE`, `NEGATIVE_PRICE`)
   - Invalid durations (`estimatedDurationMinutes <= 0` or `minimumDurationMinutes > estimatedDurationMinutes`)
   - Invalid image URLs / asset references (`INVALID_IMAGE_REFERENCE`)
   - Invalid status outside `active | inactive` (`INVALID_STATUS`)
3. **Stakeholder Review CSV**: Created `docs/catalog/SERVICE_CATALOGUE_STAKEHOLDER_REVIEW.csv` pre-listed with the 20 services from `docs/catalog/SERVICE_CATALOGUE_FINAL.md`, with `base_price` left blank and `approval_status` set to `PENDING` alongside `docs/catalog/SERVICE_CATALOGUE_PENDING_DECISIONS.md` and `docs/catalog/SERVICE_CATALOGUE_APPROVAL_CHECKLIST.md`.

---

## 4. Database Seeding Execution

Executed `pnpm --filter @house-boy/api db:seed` (`apps/api/prisma/seed.ts`) against live MySQL (`house_boy_db`):

- **Categories**: `0 created, 0 updated/skipped (Approved: 0)`
- **Services**: `0 created, 0 updated/skipped (Approved: 0)`
- **Pricing**: `0 created, 0 updated/skipped (Approved: 0)`
- **User Integrity**: Existing `users` row preserved (`0` user records seeded).

No unapproved or dummy records were inserted.

---

## 5. Live API Verification

Probed the compiled Express app (`apps/api/dist/app.js`) connected to live MySQL (`house_boy_db`) over HTTP:

| Endpoint | HTTP Status | Observed Response |
|---|---:|---|
| `GET /api/v1/services/categories` | `200 OK` | `{"success":true,"message":"Service categories retrieved successfully","data":[],"error":null}` |
| `GET /api/v1/services` | `200 OK` | `{"success":true,"message":"Services retrieved successfully","data":[],"pagination":{"page":1,"limit":20,"totalItems":0,"totalPages":1,"hasNextPage":false,"hasPrevPage":false},"error":null}` |
| `GET /api/v1/services?page=1&limit=10&search=clean&category=cleaning` | `200 OK` | `{"success":true,"message":"Services retrieved successfully","data":[],"pagination":{"page":1,"limit":10,"totalItems":0,"totalPages":1,"hasNextPage":false,"hasPrevPage":false},"error":null}` |
| `GET /api/v1/services/popular` | `200 OK` | `{"success":true,"message":"Popular services retrieved successfully","data":[],"error":null}` |
| `GET /api/v1/services/non-existent-slug` | `404 Not Found` | `{"success":false,"message":"Service not found or is currently inactive","error":{"code":"SERVICE_NOT_FOUND","message":"Service not found or is currently inactive"}}` |

All non-empty catalogue behaviors (active pricing selection, category mapping, search, pagination, and 30-day popularity ranking with 5-booking threshold and review tie-breaking) are covered by mocked integration tests in `apps/api/tests/integration/services.test.ts` (23/23 passing), and remain pending live-DB verification once stakeholder-approved data is seeded.

---

## 6. Mobile App & Booking Integration Audit

### 6.1 Mobile App (`apps/mobile`)
Inspected `apps/mobile/app/(customer)/index.tsx`, `apps/mobile/app/(customer)/services.tsx`, `apps/mobile/src/services/catalog.service.ts`, `apps/mobile/src/components/PopularServiceCard.tsx`, `ServiceCategorySection.tsx`, and `PopularServicesSection.tsx`:
- Uses live `ApiResponse<T>` endpoints (`/services/categories`, `/services`, `/services/:id`, `/services/popular`) with no hardcoded service data.
- Supports search (`ServiceSearchBar`), category filter chips, service detail view, loading skeletons, `ErrorState` with retry, `EmptyState` (`Catalog Launching Soon` / `No Matching Services`), `RefreshControl` pull-to-refresh, and back navigation to the service list.
- Displays `Rate pending` when `basePrice` / `currentPricing` is `null`.
- Live on-device/emulator walkthrough with populated categories and services is pending stakeholder data seeding.

### 6.2 Booking Integration
Inspected `apps/api/src/modules/bookings/index.ts` and `apps/mobile/app/(customer)/bookings.tsx`:
- **Backend (`apps/api/src/modules/bookings/index.ts`)**: Currently a foundation placeholder (`export const bookingsRouter: Router = Router();`) with no booking creation or quotation endpoints.
- **Mobile (`apps/mobile/app/(customer)/bookings.tsx`)**: Currently a placeholder screen (`Booking Management Coming in Stage 8.4`), and `services.tsx` detail view has a `Browse All Services` button but no `Book Service` CTA or booking flow route.
- Therefore, passing `serviceId` from the catalogue into a booking flow cannot be verified until the Booking module is implemented.

---

## 7. Test, Lint, Typecheck & Build Results

| Command | Result | Notes |
|---|---|---|
| `pnpm --filter @house-boy/api test` | **PASS** (10 suites, 104 tests) | Includes 7 new tests in `tests/unit/validate-catalogue.test.ts` and 23 tests in `tests/integration/services.test.ts`. |
| `pnpm --filter @house-boy/mobile test` | **PASS** (7 suites, 74 tests) | Includes `tests/customer.home.test.ts`. |
| `pnpm -r typecheck` | **PASS** | Passed across `@house-boy/shared`, `@house-boy/admin`, `@house-boy/mobile`, and `@house-boy/api`. |
| `pnpm --filter @house-boy/mobile lint` | **PASS** (0 errors, 1 warning) | 1 pre-existing warning in `apps/mobile/src/services/apiClient.ts`. |
| `pnpm --filter @house-boy/shared build` | **PASS** | Compiled cleanly. |
| `pnpm --filter @house-boy/api build` | **PASS** | Compiled cleanly. |

---

## 8. Remaining Blockers

1. **Stakeholder Pricing & Policy Sign-off**: Production INR `base_price` values for all 20 services (plus GST/cancellation/pilot zone sign-off in `docs/catalog/SERVICE_CATALOGUE_APPROVAL_CHECKLIST.md`) are required before seeding `house_boy_db`.
2. **Service Images Schema**: `apps/api/prisma/schema.prisma` does not have an image column on `Service` or a `service_images` table (`ServiceCategory.iconUrl` only). A future migration is needed if per-service image URLs are required in MySQL.
3. **Booking Module Implementation**: `apps/api/src/modules/bookings/index.ts` and `apps/mobile/app/(customer)/bookings.tsx` are placeholders; booking creation and service-to-booking handoff must be implemented in the Booking stage before end-to-end booking integration can be verified.
4. **Live Mobile Walkthrough with Seeded Data**: Once approved data is seeded into MySQL, run the mobile app against the live API to verify populated category chips, search, filtering, detail pricing, and `Rate pending` states on a live device/emulator.
