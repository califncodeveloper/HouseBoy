# House Boy — Stage 8.4.3: Service Catalogue API Audit & Completion Report

**Date:** November 25, 2026  
**Stage:** 8.4.3 (Service Catalogue API Audit & Completion)  
**Status:** COMPLETED  

---

## 1. Executive Summary

Stage 8.4.3 audited the backend Service Catalogue APIs in `apps/api/src/modules/services/` and connected the mobile Customer Home and Services screens (`apps/mobile`) to the verified endpoints.

- **Backend (`apps/api`)**: All four required read-only endpoints (`GET /api/v1/services/categories`, `GET /api/v1/services`, `GET /api/v1/services/:id`, and `GET /api/v1/services/popular`) were already implemented using Prisma against MySQL, enforcing active-only filtering, pagination, search, active pricing selection, 30-day completed booking popularity with a 5-booking threshold, review-rating and alphabetical tie-breaking, and cold-start fallback without fabricating services, prices, or ratings.
- **Mobile (`apps/mobile`)**: Fixed a critical `ApiResponse<T>` envelope unwrapping bug in `apps/mobile/src/services/catalog.service.ts` (which previously checked `Array.isArray(res.data)` on `{ success, message, data, error }` and silently returned `[]`), added `fetchServices` and `fetchServiceById`, added `useServicesQuery` and `useServiceDetailQuery`, updated `PopularServiceCard` and `customer.types.ts` for nullable pricing (`basePrice: number | null`), and replaced the placeholder in `apps/mobile/app/(customer)/services.tsx` with a live catalogue, search, category filter, and service detail view.

---

## 2. Existing Functionality Audited

### 2.1 Backend (`apps/api`)
- **`apps/api/src/routes/index.ts`**: Mounts `servicesRouter` at `/api/v1/services`.
- **`apps/api/src/modules/services/services.routes.ts`**:
  - `GET /categories` → `getCategoriesHandler`
  - `GET /popular` → `getPopularServicesHandler` (mounted before `/:id` to prevent route shadowing)
  - `GET /` → `getServicesHandler`
  - `GET /:id` → `getServiceByIdHandler`
- **`apps/api/src/modules/services/services.service.ts`**:
  - `getActiveCategories`: Filters `isActive: true, deletedAt: null`, orders by `displayOrder ASC, name ASC`, optionally includes active `servicesCount`.
  - `getServices`: Filters active services and active categories, supports category filtering by UUID or slug (`category`, `categoryId`, `categorySlug`), text search (`search`, `q`) across `name`, `shortDescription`, and `description`, `pricingModel` filter, sorting (`name`, `duration`, `createdAt`), pagination (`page`, `limit` 1–50), and selects the latest active `ServicePricing` within `[effectiveFrom, effectiveTo]`.
  - `getServiceByIdOrSlug`: Resolves active service by UUID or unique slug, returns `currentPricing: null` if unpriced, and throws `NotFoundError` (`SERVICE_NOT_FOUND`, 404) when missing/inactive.
  - `getPopularServices`: Aggregates `Booking` records where `status = 'completed'` in the rolling 30-day window (`createdAt >= thirtyDaysAgo`), applies the minimum `>= 5` completed bookings threshold, breaks ties by average published `Review.rating DESC` then `name ASC`, and backfills up to `limit` from active services ordered by `category.displayOrder ASC, name ASC` on cold start.
- **`apps/api/prisma/schema.prisma`**: Verified `ServiceCategory`, `Service`, `ServicePricing`, `Booking`, and `Review` models; no schema modifications were made.

### 2.2 Mobile (`apps/mobile`)
- **`apps/mobile/app/(customer)/index.tsx`**: Customer Home screen already renders `ServiceSearchBar`, `ServiceCategorySection`, `PopularServicesSection`, `UpcomingBookingsSection`, and `RefreshControl` pulling to refresh `['customer']` queries.
- **`apps/mobile/src/components/ServiceCategorySection.tsx` & `PopularServicesSection.tsx`**: Already implement loading skeletons, `ErrorState` with retry, and `EmptyState`.

---

## 3. Modifications Made

| File | Change |
|---|---|
| `apps/mobile/src/services/catalog.service.ts` | Added `unwrapArrayData` / `unwrapObjectData` to unwrap backend `ApiResponse<T>` envelopes (`res.data.data`) while preserving 404 fallback and network/5xx error propagation; added `fetchServices` and `fetchServiceById`. |
| `apps/mobile/src/types/customer.types.ts` | Updated `ServiceItem` to allow `basePrice: number | null` and `pricingModel: 'fixed' | 'hourly' | 'unit_based' | null`; added `ServiceDetailItem`, `ServicePricingDetail`, `PaginationMeta`, `ServicesQueryParams`, and `ServicesListResult`. |
| `apps/mobile/src/hooks/useCustomerQueries.ts` | Added `useServicesQuery` and `useServiceDetailQuery` with query keys under `['customer', ...]`. |
| `apps/mobile/src/components/PopularServiceCard.tsx` | Handled `basePrice === null` gracefully by displaying `Rate pending` instead of `₹null`. |
| `apps/mobile/app/(customer)/services.tsx` | Replaced the static placeholder with live `useServicesQuery`, `useServiceDetailQuery`, and `useServiceCategoriesQuery` integration, including search bar, category filter chips, loading skeletons, empty/error states, pull-to-refresh, and service detail view. |
| `apps/mobile/tests/customer.home.test.ts` | Updated catalog service tests to verify `ApiResponse<T>` envelope unwrapping, added tests for `fetchServices`, `fetchServiceById`, and `PopularServiceCard` with `basePrice: null`. |

---

## 4. Live MySQL API Verification

Verified against the compiled `apps/api/dist/app.js` connected to MySQL (`house_boy_db`). Currently `house_boy_db` has `0` categories, `0` services, `0` pricing rows, and `0` completed bookings (awaiting stakeholder catalogue sign-off per `docs/catalog/SERVICE_CATALOGUE_PENDING_DECISIONS.md`).

Observed HTTP responses:

- **`GET /api/v1/services/categories`** → `200 OK`
  ```json
  {"success":true,"message":"Service categories retrieved successfully","data":[],"error":null}
  ```
- **`GET /api/v1/services`** → `200 OK`
  ```json
  {"success":true,"message":"Services retrieved successfully","data":[],"pagination":{"page":1,"limit":20,"totalItems":0,"totalPages":1,"hasNextPage":false,"hasPrevPage":false},"error":null}
  ```
- **`GET /api/v1/services/popular`** → `200 OK`
  ```json
  {"success":true,"message":"Popular services retrieved successfully","data":[],"error":null}
  ```
- **`GET /api/v1/services/non-existent-slug`** → `404 Not Found`
  ```json
  {"success":false,"message":"Service not found or is currently inactive","error":{"code":"SERVICE_NOT_FOUND","message":"Service not found or is currently inactive"}}
  ```

---

## 5. Test, Lint, Typecheck & Build Results

- **Backend Jest Suite (`pnpm --filter @house-boy/api test`)**: **13 suites passed, 131 tests passed** (including all 24 tests in `tests/integration/services.test.ts`).
- **Mobile Jest Suite (`pnpm --filter @house-boy/mobile test`)**: **9 suites passed, 85 tests passed** (including `tests/customer.home.test.ts`).
- **TypeScript (`pnpm -r typecheck`)**: Passed across `@house-boy/shared`, `@house-boy/admin`, `@house-boy/mobile`, and `@house-boy/api` with **0 errors**.
- **Mobile ESLint (`pnpm --filter @house-boy/mobile exec eslint .`)**: Passed with **0 errors** (12 non-fatal warnings).
- **Production Builds (`pnpm --filter @house-boy/shared build`, `pnpm --filter @house-boy/api build`, `pnpm --filter @house-boy/admin build`)**: All passed successfully.

---

## 6. Remaining Limitations

1. **Empty Production Catalogue in MySQL**: `house_boy_db` currently contains 0 categories, 0 services, 0 pricing rows, and 0 completed bookings until stakeholder approval is granted for seeding (`docs/catalog/SERVICE_CATALOGUE_PENDING_DECISIONS.md`). Both backend APIs and mobile UI gracefully handle the empty state.
2. **Service Booking Flow**: Tapping a service on Customer Home or Services opens the service detail view; creating a booking from a service is out of scope for Stage 8.4.3 and belongs to a subsequent stage.
3. **API Lint Script**: `@house-boy/api` does not define a `lint` script in `package.json` (`pnpm --filter @house-boy/api lint` returned no script / failed recursive exec).
