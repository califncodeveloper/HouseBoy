# House Boy — Service Catalogue API Contracts Proposal (Stage 8.4.1)

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** DRAFT / PROPOSED CONTRACTS ONLY (No Implementation Permitted in Stage 8.4.1)  
**Target Repository:** `E:\HouseBoy`  
**Standard Envelope:** Follows `ApiResponse<T>` and `PaginatedApiResponse<T>` from `packages/shared/src/types/api.types.ts`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Overview & General Standards

This document establishes the proposed REST API contracts for the House Boy Service Catalogue module (`apps/api`). 

### 1.1 Architectural Constraints
- **Proposed Only:** These endpoints and data structures are architectural proposals. They must not be implemented or mounted in `apps/api` until this planning stage is approved.
- **Envelope Standardization:** All responses conform to the shared package envelope format:
  ```typescript
  interface ApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
    error?: ApiErrorDetail | null;
  }
  ```
- **Authentication Model:** Public endpoints allow read access for unauthenticated customers browsing the catalog, while returning active catalog data.

---

## 2. API Endpoints Specification

### 2.1 `GET /api/v1/services/categories`

#### Purpose
Fetches all active service categories ordered by display priority for mobile home screen grids and category listings.

#### Authentication
- **Public** (No Bearer token required).

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|---|---|:---:|---|---|
| `includeServicesCount` | `boolean` | No | `true` | Include the count of active services within each category |
| `includeInactive` | `boolean` | No | `false` | Admin only: include inactive/archived categories |

#### Response Schema (`200 OK`)
```json
{
  "success": true,
  "message": "Service categories retrieved successfully",
  "data": [
    {
      "id": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
      "slug": "cleaning",
      "name": "Cleaning & Housekeeping",
      "description": "Comprehensive home cleaning, deep kitchen sanitization, bathroom scrubbing, and floor care.",
      "iconUrl": "https://assets.houseboy.in/categories/cleaning.png",
      "displayOrder": 1,
      "isActive": true,
      "servicesCount": 4
    },
    {
      "id": "e2d8b39f-6c4e-5d02-af31-9f2e34b56789",
      "slug": "plumbing",
      "name": "Plumbing Solutions",
      "description": "Leak repair, tap installation, pipe blockages, sanitary fixture fittings, and tank cleaning.",
      "iconUrl": "https://assets.houseboy.in/categories/plumbing.png",
      "displayOrder": 2,
      "isActive": true,
      "servicesCount": 4
    }
  ]
}
```

#### Error Responses
- `500 Internal Server Error`:
  ```json
  {
    "success": false,
    "message": "Failed to fetch service categories",
    "error": {
      "code": "INTERNAL_SERVER_ERROR",
      "message": "An unexpected error occurred while retrieving categories."
    }
  }
  ```

---

### 2.2 `GET /api/v1/services`

#### Purpose
Retrieves a paginated list of services with optional category filtering, text search, price filtering, and sorting.

#### Authentication
- **Public** (No Bearer token required).

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|---|---|:---:|---|---|
| `page` | `integer` | No | `1` | Page number for pagination (minimum: 1) |
| `limit` | `integer` | No | `20` | Items per page (minimum: 1, maximum: 50) |
| `categoryId` | `string` | No | `null` | Filter services belonging to a specific category UUID |
| `categorySlug` | `string` | No | `null` | Filter services by category slug (e.g. `cleaning`) |
| `q` | `string` | No | `null` | Search query matching `name`, `shortDescription`, or `slug` |
| `pricingModel` | `string` | No | `null` | Filter by `fixed`, `hourly`, or `unit_based` |
| `sortBy` | `string` | No | `name` | Sort field: `name`, `price`, `duration`, `popularity` |
| `sortOrder` | `string` | No | `asc` | Sort order: `asc` or `desc` |

#### Response Schema (`200 OK`)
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
      "shortDescription": "Complete dusting, floor scrubbing, balcony wash, window glass, cobweb removal.",
      "estimatedDurationMinutes": 240,
      "minimumDurationMinutes": 180,
      "pricingModel": "fixed",
      "basePrice": 2499.00,
      "currency": "INR",
      "taxRatePercent": 18.00,
      "taxAmount": 449.82,
      "totalEstimatedPrice": 2948.82,
      "imageUrl": null,
      "isActive": true
    },
    {
      "id": "s4f0d51b-8e6a-7f24-cf53-b14a56d78901",
      "categoryId": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
      "categoryName": "Cleaning & Housekeeping",
      "categorySlug": "cleaning",
      "slug": "bathroom-deep-clean",
      "name": "Bathroom Deep Clean",
      "shortDescription": "Tile descaling, toilet disinfection, tap & chrome polish, exhaust fan wipe.",
      "estimatedDurationMinutes": 60,
      "minimumDurationMinutes": 60,
      "pricingModel": "fixed",
      "basePrice": 499.00,
      "currency": "INR",
      "taxRatePercent": 18.00,
      "taxAmount": 89.82,
      "totalEstimatedPrice": 588.82,
      "imageUrl": null,
      "isActive": true
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalItems": 24,
    "totalPages": 2,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

#### Error Responses
- `400 Bad Request`:
  ```json
  {
    "success": false,
    "message": "Invalid query parameters",
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Parameter 'limit' must not exceed 50."
    }
  }
  ```

---

### 2.3 `GET /api/v1/services/:id`

#### Purpose
Retrieves complete details for a specific service, including full scope of work, inclusions, exclusions, active pricing breakdown, and duration constraints. Accepts either a UUID or a URL slug.

#### Authentication
- **Public** (No Bearer token required).

#### Path Parameters
| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `id` | `string` | Yes | Service UUID (e.g., `s3e9c40a-...`) or slug (e.g., `full-home-deep-cleaning`) |

#### Response Schema (`200 OK`)
```json
{
  "success": true,
  "message": "Service details retrieved successfully",
  "data": {
    "id": "s3e9c40a-7d5f-6e13-bf42-a03f45c67890",
    "slug": "full-home-deep-cleaning",
    "name": "Full Home Deep Cleaning",
    "shortDescription": "Complete dusting, floor scrubbing, balcony wash, window glass, cobweb removal.",
    "description": "Full Home Deep Cleaning is a comprehensive top-to-bottom sanitization and cleaning package designed for residential apartments and houses. Our vetted personnel utilize high-grade non-toxic chemicals and professional equipment.\n\nInclusions:\n• Living room, bedrooms, kitchen, and bathroom deep scrubbing\n• Balcony floor washing and railing wiping\n• Window panes and mosquito mesh vacuuming\n• Cobweb eradication and ceiling fan degreasing\n\nExclusions:\n• Exterior wall washing\n• Heavy furniture shifting\n• Restoration of severe permanent water seepage stains",
    "estimatedDurationMinutes": 240,
    "minimumDurationMinutes": 180,
    "isActive": true,
    "category": {
      "id": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
      "slug": "cleaning",
      "name": "Cleaning & Housekeeping",
      "iconUrl": "https://assets.houseboy.in/categories/cleaning.png"
    },
    "currentPricing": {
      "id": "p5a1e62c-9f7b-8a35-da64-c25b67e89012",
      "pricingModel": "fixed",
      "basePrice": 2499.00,
      "currency": "INR",
      "taxRatePercent": 18.00,
      "taxAmount": 449.82,
      "totalPrice": 2948.82,
      "effectiveFrom": "2026-01-01T00:00:00.000Z",
      "effectiveTo": null
    },
    "qualificationRequirements": {
      "verifiedWorkerOnly": true,
      "requiresBackgroundCheck": true
    }
  }
}
```

#### Error Responses
- `404 Not Found`:
  ```json
  {
    "success": false,
    "message": "Service not found",
    "error": {
      "code": "SERVICE_NOT_FOUND",
      "message": "No active service found matching the provided identifier."
    }
  }
  ```

---

### 2.4 `GET /api/v1/services/popular`

#### Purpose
Fetches top-ranked or frequently booked services to display on the Customer Home Screen (`PopularServicesSection`).

#### Authentication
- **Public** (No Bearer token required).

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|---|---|:---:|---|---|
| `limit` | `integer` | No | `6` | Maximum number of popular services to return (max: 10) |

#### Ranking Logic
Popularity is computed from completed bookings:
$$\text{Popularity Score} = \text{COUNT}(\text{bookings where status = 'completed'}) \quad \text{descending}$$
In early rollout (when booking count is 0), falls back to a curated display order.

#### Response Schema (`200 OK`)
```json
{
  "success": true,
  "message": "Popular services retrieved successfully",
  "data": [
    {
      "id": "s4f0d51b-8e6a-7f24-cf53-b14a56d78901",
      "categoryId": "c1f7a28e-5b3d-4c91-9e20-8e1d23a45678",
      "categoryName": "Cleaning & Housekeeping",
      "categorySlug": "cleaning",
      "slug": "bathroom-deep-clean",
      "name": "Bathroom Deep Clean",
      "shortDescription": "Tile descaling, toilet disinfection, tap & chrome polish, exhaust fan wipe.",
      "estimatedDurationMinutes": 60,
      "pricingModel": "fixed",
      "basePrice": 499.00,
      "currency": "INR",
      "imageUrl": null
    },
    {
      "id": "s5a2e73c-0a8b-9b46-eb75-d36c78f90123",
      "categoryId": "e2d8b39f-6c4e-5d02-af31-9f2e34b56789",
      "categoryName": "Plumbing Solutions",
      "categorySlug": "plumbing",
      "slug": "tap-mixer-repair",
      "name": "Tap & Mixer Repair",
      "shortDescription": "Washer replacement, leak sealing, or new tap installation.",
      "estimatedDurationMinutes": 45,
      "pricingModel": "fixed",
      "basePrice": 199.00,
      "currency": "INR",
      "imageUrl": null
    }
  ]
}
```

---

## 3. Comparison with Existing Mobile Client Types

The proposed contracts directly reconcile with `apps/mobile/src/types/customer.types.ts`:

| Client Interface | API Field Compatibility | Action Required |
|---|---|---|
| `ServiceCategory.id` | Matched (`string`) | None |
| `ServiceCategory.slug` | Matched (`string`) | None |
| `ServiceCategory.name` | Matched (`string`) | None |
| `ServiceCategory.iconUrl` | Matched (`string \| null`) | None |
| `ServiceCategory.servicesCount` | Matched (`number \| undefined`) | Computed in API query |
| `ServiceItem.id` | Matched (`string`) | None |
| `ServiceItem.categoryId` | Matched (`string`) | None |
| `ServiceItem.categoryName` | Matched (`string \| undefined`) | Joined in API query |
| `ServiceItem.basePrice` | Matched (`number`) | Serialized from `Decimal` |
| `ServiceItem.currency` | Matched (`string`) | Default: `"INR"` |
| `ServiceItem.pricingModel` | Matched (`'fixed' \| 'hourly' \| 'unit_based'`) | Aligned with Prisma enum |
| `ServiceItem.imageUrl` | Handled gracefully | Nullable until image column added |

---

## 4. Implementation Guidance for Later Stages

When implementation begins in a subsequent stage:
1. Implement a dedicated `CatalogService` and `CatalogController` within `apps/api/src/modules/catalog/`.
2. Mount routes under `/api/v1/services`.
3. Add caching (e.g., Redis or in-memory LRU cache) for `GET /api/v1/services/categories` and `GET /api/v1/services/popular` with a 5-minute TTL to reduce database query load.
4. Serialize Prisma `Decimal` instances to standard numbers (`Number(val)`) for clean JSON output.
