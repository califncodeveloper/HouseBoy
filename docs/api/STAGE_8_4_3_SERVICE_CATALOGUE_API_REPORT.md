# House Boy — Stage 8.4.3: Service Catalogue Backend APIs Report

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** IMPLEMENTATION COMPLETE & VERIFIED  
**Target Repository:** `E:\HouseBoy`  
**Module:** `apps/api/src/modules/services/`  
**Brand:** House Boy – *Your Home, Our Care.*  
**Selected Pilot City:** Chennai, Tamil Nadu, India (`600004, 600005, 600006, 600008, 600010, 600014, 600017, 600018, 600020, 600028, 600030, 600034`)  

---

## 1. Executive Summary

In Stage 8.4.3, production-ready, read-only Service Catalogue APIs have been implemented in the House Boy Express backend (`apps/api`) backed by MySQL 8.0 and Prisma ORM.

### Key Architectural Achievements
1. **Real Data Integrity:** All endpoints query MySQL using Prisma Client without fabricating services, prices, ratings, or availability.
2. **Empty Catalogue Resilience:** The system gracefully handles an unseeded or partially populated database without crashing or returning invalid payloads.
3. **Unpriced Service Protection:** Services without approved production rate cards return `basePrice: null` and `pricingModel: null`; GST is never hardcoded or pre-calculated.
4. **Data-Driven Popularity Engine:** Popular services are computed using real completed bookings (`status = 'completed'`) within a rolling 30-day window and a 5-booking threshold, with review rating tie-breaking and category display-order cold-start fallback.
5. **Full Mobile Compatibility:** API response shapes strictly align with the existing mobile customer app types in `apps/mobile/src/types/customer.types.ts` and React Query hooks.
6. **Zero Database Schema Mutations:** The existing 21-table MySQL schema remains 100% untouched.

---

## 2. Files Created and Modified

```mermaid
flowchart TD
    Shared["packages/shared\n(Enums, Types, Zod Schemas)"]
    API["apps/api\n(Routes, Controller, Service, Tests)"]
    Docs["docs/\n(Pilot City Alignment, Final Report)"]

    Shared --> API
    API --> Docs
```

### 2.1 Packages Shared (`packages/shared`)
- **Created** `packages/shared/src/enums/pricing-model.enum.ts`: Canonical `PricingModel` enum (`fixed`, `hourly`, `unit_based`).
- **Created** `packages/shared/src/types/service.types.ts`: TypeScript contracts for `ServiceCategorySummary`, `ServiceSummary`, `ServiceDetail`, `ServicePricingSummary`, and `PopularServiceItem`.
- **Created** `packages/shared/src/schemas/service.schema.ts`: Zod validation schemas for query parameters and route parameters (`getServiceCategoriesQuerySchema`, `getServicesQuerySchema`, `getServiceByIdParamsSchema`, `getPopularServicesQuerySchema`).
- **Modified** `packages/shared/src/index.ts`: Exported new enums, types, and schemas.

### 2.2 Backend Application (`apps/api`)
- **Created** `apps/api/src/modules/services/services.schema.ts`: Module-level schema re-exports.
- **Created** `apps/api/src/modules/services/services.service.ts`: Prisma database query service implementing `getActiveCategories`, `getServices`, `getServiceByIdOrSlug`, and `getPopularServices`.
- **Created** `apps/api/src/modules/services/services.controller.ts`: Express controllers mapping HTTP requests to service methods and returning standardized `sendSuccess` and `sendPaginatedSuccess` envelopes.
- **Created** `apps/api/src/modules/services/services.routes.ts`: Router mounting `/categories`, `/popular`, `/`, and `/:id` with parameter validation.
- **Modified** `apps/api/src/modules/services/index.ts`: Exported `servicesRouter` and module artifacts.
- **Modified** `apps/api/src/common/utils/response.ts`: Added `sendPaginatedSuccess` utility for paginated envelope responses.
- **Modified** `apps/api/src/common/middleware/error.middleware.ts`: Enhanced Zod error handling to safely capture monorepo cross-package Zod validation errors.
- **Created** `apps/api/tests/integration/services.test.ts`: 24 automated integration tests covering all endpoints, edge cases, error conditions, and tie-breakers.

### 2.3 Documentation (`docs/`)
- **Modified** `docs/catalog/SERVICE_CATALOGUE_APPROVAL_CHECKLIST.md`: Updated DEC-04 to consistently specify Chennai, Tamil Nadu as the pilot launch city with its 12 proposed PIN codes.
- **Modified** `docs/catalog/SERVICE_DURATION_AND_AVAILABILITY.md`: Synchronized pilot city reference to Chennai, Tamil Nadu.
- **Created** `docs/api/STAGE_8_4_3_SERVICE_CATALOGUE_API_REPORT.md`: This comprehensive implementation report.

---

## 3. API Endpoints and Contracts

### 3.1 `GET /api/v1/services/categories`
- **Purpose:** Retrieve active service categories.
- **Authentication:** Public (no Bearer token required).
- **Query Parameters:**
  - `includeServicesCount` (`boolean`, optional, default: `true`): Appends active service count for each category.
  - `includeInactive` (`boolean`, optional, default: `false`): Reserved for admin view; public requests only receive active categories.
- **Query Behavior:** Filters `isActive: true, deletedAt: null`. Orders by `displayOrder ASC`, then `name ASC`.
- **Sample 200 OK Response:**
  ```json
  {
    "success": true,
    "message": "Service categories retrieved successfully",
    "data": [
      {
        "id": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
        "slug": "cleaning",
        "name": "Cleaning & Housekeeping",
        "description": "Comprehensive residential cleaning and upkeep.",
        "iconUrl": "https://assets.houseboy.in/categories/cleaning.png",
        "displayOrder": 1,
        "isActive": true,
        "servicesCount": 4
      }
    ],
    "error": null
  }
  ```

---

### 3.2 `GET /api/v1/services`
- **Purpose:** Retrieve paginated service catalogue with category filtering and text search.
- **Authentication:** Public.
- **Query Parameters:**
  - `page` (`integer`, optional, default: `1`, min: `1`)
  - `limit` (`integer`, optional, default: `20`, min: `1`, max: `50`)
  - `category` or `categoryId` or `categorySlug` (`string`, optional): Filters by category UUID or approved slug.
  - `search` or `q` (`string`, optional, max: `100`): Case-insensitive search on service `name`, `shortDescription`, and `description`.
  - `pricingModel` (`enum`, optional): `fixed`, `hourly`, or `unit_based`.
  - `sortBy` or `sort` (`string`, optional, default: `'name'`): `name`, `duration`, `createdAt`.
  - `sortOrder` or `order` (`string`, optional, default: `'asc'`): `asc` or `desc`.
- **Sample 200 OK Response:**
  ```json
  {
    "success": true,
    "message": "Services retrieved successfully",
    "data": [
      {
        "id": "s3e9c40a-7d5f-6e13-bf42-a03f45c67890",
        "categoryId": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
        "categoryName": "Cleaning & Housekeeping",
        "categorySlug": "cleaning",
        "slug": "full-home-deep-cleaning",
        "name": "Full Home Deep Cleaning",
        "shortDescription": "Complete dusting, floor scrubbing, and sanitization.",
        "estimatedDurationMinutes": 240,
        "minimumDurationMinutes": 180,
        "pricingModel": "fixed",
        "basePrice": 2499.00,
        "currency": "INR",
        "taxRatePercent": 18.00,
        "imageUrl": null,
        "isActive": true
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    },
    "error": null
  }
  ```

---

### 3.3 `GET /api/v1/services/:id`
- **Purpose:** Retrieve comprehensive service details by UUID or slug.
- **Authentication:** Public.
- **Path Parameter:** `:id` (UUIDv4 or URL slug, max 80 characters).
- **Error Behavior:** Returns `404 Not Found` with `{ code: "SERVICE_NOT_FOUND" }` if the service does not exist or is inactive.
- **Sample 200 OK Response:**
  ```json
  {
    "success": true,
    "message": "Service details retrieved successfully",
    "data": {
      "id": "s3e9c40a-7d5f-6e13-bf42-a03f45c67890",
      "categoryId": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
      "slug": "full-home-deep-cleaning",
      "name": "Full Home Deep Cleaning",
      "shortDescription": "Complete dusting, floor scrubbing, and sanitization.",
      "description": "Comprehensive residential deep cleaning including all rooms and balconies.",
      "estimatedDurationMinutes": 240,
      "minimumDurationMinutes": 180,
      "isActive": true,
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z",
      "category": {
        "id": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
        "slug": "cleaning",
        "name": "Cleaning & Housekeeping",
        "iconUrl": "https://assets.houseboy.in/categories/cleaning.png"
      },
      "currentPricing": {
        "id": "pricing-uuid-1",
        "pricingModel": "fixed",
        "basePrice": 2499.00,
        "currency": "INR",
        "taxRatePercent": 18.00,
        "effectiveFrom": "2026-01-01T00:00:00.000Z",
        "effectiveTo": null
      }
    },
    "error": null
  }
  ```

---

### 3.4 `GET /api/v1/services/popular`
- **Purpose:** Retrieve top-ranked active services for the mobile Customer Home carousel (`PopularServicesSection`).
- **Route Order:** Mounted before `/:id` in Express to prevent route shadowing (`popular` being parsed as a service ID).
- **Authentication:** Public.
- **Query Parameters:** `limit` (`integer`, optional, default: `6`, max: `20`).
- **Algorithm Execution:**
  1. Completed bookings (`status = 'completed'`) within rolling 30 days (`createdAt >= NOW() - 30 days`) grouped by `serviceId`.
  2. Services achieving $\ge 5$ completed bookings qualify for transaction-based ranking.
  3. Tie-breaker 1: Higher average customer review rating (`AVG(reviews.rating)` where `reviews.isPublished = true`).
  4. Tie-breaker 2: Alphabetical sort by service `name ASC`.
  5. **Cold-start Fallback:** If fewer than `limit` services meet the threshold (e.g. at platform launch), backfills using active services ordered by category `displayOrder ASC`, then service `name ASC`.
  6. **Zero Fabrication:** Review counts and ratings are omitted from the response card unless backed by authentic database records.
- **Sample 200 OK Response:**
  ```json
  {
    "success": true,
    "message": "Popular services retrieved successfully",
    "data": [
      {
        "id": "s3e9c40a-7d5f-6e13-bf42-a03f45c67890",
        "categoryId": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
        "categoryName": "Cleaning & Housekeeping",
        "categorySlug": "cleaning",
        "slug": "full-home-deep-cleaning",
        "name": "Full Home Deep Cleaning",
        "shortDescription": "Complete dusting, floor scrubbing, and sanitization.",
        "estimatedDurationMinutes": 240,
        "pricingModel": "fixed",
        "basePrice": 2499.00,
        "currency": "INR",
        "imageUrl": null
      }
    ],
    "error": null
  }
  ```

---

## 4. Pricing & Taxation Behavior

1. **Temporal Selection:** Rate cards are queried where `isActive: true`, `effectiveFrom <= NOW()`, and `(effectiveTo IS NULL OR effectiveTo > NOW())`.
2. **Expired Rates Excluded:** Any rate card with `effectiveTo <= NOW()` is ignored by the database query.
3. **Unpriced Services:** When no active rate card exists in `service_pricing`, the service is returned with:
   - `basePrice: null`
   - `pricingModel: null`
   - `taxRatePercent: null`
   - `currency: 'INR'`
4. **No Hardcoded GST:** The backend does not hardcode an 18% tax rate or pre-calculate total payable amounts using unapproved tax rules. Tax rates are sourced strictly from `service_pricing.tax_rate_percent` when populated.

---

## 5. Security & Query Efficiency

1. **Information Leakage Prevention:** Internal administrative columns (`deletedAt`, soft-delete metadata) are excluded from all query projections.
2. **Database-Level Pagination:** Queries use Prisma `skip` and `take` executed directly in MySQL. Total item counts use indexed `prisma.service.count({ where })`.
3. **No N+1 Queries:** Categories and effective pricing are retrieved via Prisma relation includes or indexed batch lookups in parallel Promise arrays.
4. **Input Sanitization:** All incoming query strings, numbers, and UUIDs are validated and transformed by Zod middleware (`validateRequest`) before touching controller or service logic.

---

## 6. Mobile App Integration Compatibility

The API contracts were compared against the mobile customer home implementation:
- `fetchServiceCategories()` (`apps/mobile/src/services/catalog.service.ts`): Expects `ServiceCategory[]`. Compatible.
- `fetchPopularServices()`: Expects `ServiceItem[]` with `id`, `name`, `categoryId`, `estimatedDurationMinutes`, `basePrice`, `currency`, `pricingModel`. Compatible.
- `useCustomerQueries.ts`: React Query hooks gracefully receive active data; on 404/empty responses, empty arrays are returned without UI disruption.

---

## 7. Verification & Automated Test Results

### 7.1 Prisma Validation
- Command: `pnpm --filter @house-boy/api exec prisma validate`
- Result: **The schema at prisma\schema.prisma is valid 🚀** (21 models intact, 0 migrations modified).

### 7.2 Backend TypeScript Typecheck & Build
- Command: `pnpm --filter @house-boy/api typecheck` -> **Exit code 0** (0 errors).
- Command: `pnpm --filter @house-boy/api build` -> **Exit code 0** (`dist/` compiled cleanly).

### 7.3 Backend Test Suite (9 Test Suites, 97 Tests)
- Command: `pnpm --filter @house-boy/api test`
- Result: **9 passed, 9 total (97 passed, 97 total)**.
  - `tests/integration/services.test.ts`: **24/24 passed** (Categories, Service listing, Service detail, Popular services, Route shadowing, Security).
  - `tests/integration/auth.test.ts`: **17/17 passed**.
  - `tests/integration/roles-auth.test.ts`: **10/10 passed**.
  - `tests/integration/health.test.ts`: **3/3 passed**.
  - `tests/integration/error.test.ts`: **3/3 passed**.
  - `tests/unit/provision-admin.test.ts`: **7/7 passed**.
  - `tests/unit/locking.test.ts`: **14/14 passed**.
  - `tests/unit/env.test.ts`: **3/3 passed**.
  - `tests/unit/seed.test.ts`: **16/16 passed**.

### 7.4 Admin Application Build
- Command: `pnpm --filter @house-boy/admin build`
- Result: **Built in 21.73s** (0 errors).

### 7.5 Mobile Application Typecheck & Tests
- Command: `pnpm --filter @house-boy/mobile typecheck` -> **Exit code 0**.
- Command: `pnpm --filter @house-boy/mobile test` -> **6 passed, 6 total (62 passed, 62 total)**.

---

## 8. Known Limitations & Dependencies

1. **Unseeded Production Data:** Service and pricing records in MySQL remain unseeded pending business sign-off on production INR prices (Stage 8.4.4 gateway).
2. **Service Images:** The MySQL `services` table currently lacks an `image_url` column. The API returns `imageUrl: null`, and the mobile client cleanly falls back to category icons or local asset mappings.
3. **Pilot Boundaries:** Chennai PIN codes (`600004`–`600034`) represent the proposed operational coverage. PIN code validation at booking time is deferred to Stage 8.5 booking engine implementation.
