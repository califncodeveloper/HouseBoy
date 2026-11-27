# House Boy — Service Catalogue Database Mapping & Schema Audit (Stage 8.4.1)

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** DRAFT / AUDIT COMPLETE  
**Source of Truth:** `apps/api/prisma/schema.prisma` and `docs/database/`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Objective & Scope

This document provides a thorough technical audit and entity-level field mapping of the existing MySQL / Prisma schema against the proposed House Boy Service Catalogue. 

### 1.1 Scope Boundaries
- **Audited Schema File:** `apps/api/prisma/schema.prisma`
- **Scope Restriction:** Read-only audit. No migrations, SQL modifications, or schema edits are performed during Stage 8.4.1.

---

## 2. Existing Prisma Model Audit

The House Boy database architecture models the service catalog across four tightly integrated tables:
1. `service_categories` (`ServiceCategory`)
2. `services` (`Service`)
3. `service_pricing` (`ServicePricing`)
4. `worker_services` (`WorkerService`)

In addition, the catalog directly feeds into `bookings` (`Booking`) and `booking_assignments` (`BookingAssignment`).

```mermaid
erDiagram
    service_categories ||--o{ services : "categorizes (1:N)"
    services ||--o{ service_pricing : "priced_by (1:N temporal)"
    services ||--o{ worker_services : "qualified_workers (M:N)"
    worker_profiles ||--o{ worker_services : "offers"
    services ||--o{ bookings : "booked_in (1:N)"
    customer_profiles ||--o{ bookings : "places (1:N)"
```

---

## 3. Entity-by-Entity Column Mapping

### 3.1 `ServiceCategory` (`service_categories`)

| Prisma Field | MySQL Column | Data Type | Nullable | Default | Constraints & Indexes | Description |
|---|---|---|:---:|---|---|---|
| `id` | `id` | `VARCHAR(36)` | No | `uuid()` | `PRIMARY KEY` | Unique category identifier |
| `slug` | `slug` | `VARCHAR(60)` | No | None | `UNIQUE KEY (uq_service_categories_slug)` | URL/routing slug (e.g., `cleaning`, `plumbing`) |
| `name` | `name` | `VARCHAR(100)` | No | None | None | Display title |
| `description` | `description` | `TEXT` | Yes | None | None | Category scope description |
| `iconUrl` | `icon_url` | `VARCHAR(512)` | Yes | None | None | Vector icon or image URL |
| `displayOrder` | `display_order`| `INT` | No | `0` | Part of `idx_service_categories_active` | Custom UI sorting order |
| `isActive` | `is_active` | `BOOLEAN` | No | `true` | Composite `(is_active, display_order)` | Visibility control flag |
| `deletedAt` | `deleted_at` | `DATETIME(3)` | Yes | None | None | Soft-deletion timestamp |
| `createdAt` | `created_at` | `DATETIME(3)` | No | `now()` | None | Record creation audit |
| `updatedAt` | `updated_at` | `DATETIME(3)` | No | `@updatedAt` | None | Record update audit |

**Foreign Keys & Relations:**
- `services`: `Service[]` (1:N relationship with `ON DELETE RESTRICT`)

**Audit Verdict:**
- **Fully Compatible:** The `service_categories` model completely supports the proposed catalogue. Display ordering and icon URLs are natively supported.

---

### 3.2 `Service` (`services`)

| Prisma Field | MySQL Column | Data Type | Nullable | Default | Constraints & Indexes | Description |
|---|---|---|:---:|---|---|---|
| `id` | `id` | `VARCHAR(36)` | No | `uuid()` | `PRIMARY KEY` | Unique service identifier |
| `categoryId` | `category_id` | `VARCHAR(36)` | No | None | `INDEX idx_services_category (category_id, is_active)` | Foreign key referencing `service_categories.id` |
| `slug` | `slug` | `VARCHAR(80)` | No | None | `UNIQUE KEY (uq_services_slug)` | URL slug (e.g., `deep-kitchen-cleaning`) |
| `name` | `name` | `VARCHAR(150)` | No | None | None | Display name of service |
| `shortDescription` | `short_description` | `VARCHAR(300)` | Yes | None | None | Card summary description |
| `description` | `description` | `TEXT` | Yes | None | None | Full service scope, inclusions/exclusions |
| `estimatedDurationMinutes` | `estimated_duration_minutes` | `INT UNSIGNED` | No | `60` | None | Expected service completion time |
| `minimumDurationMinutes` | `minimum_duration_minutes` | `INT UNSIGNED` | No | `60` | None | Minimum billing/dispatch duration block |
| `isActive` | `is_active` | `BOOLEAN` | No | `true` | Part of `idx_services_category` | Visibility control flag |
| `deletedAt` | `deleted_at` | `DATETIME(3)` | Yes | None | None | Soft-deletion timestamp |
| `createdAt` | `created_at` | `DATETIME(3)` | No | `now()` | None | Record creation audit |
| `updatedAt` | `updated_at` | `DATETIME(3)` | No | `@updatedAt` | None | Record update audit |

**Foreign Keys & Relations:**
- `category`: `ServiceCategory` via `categoryId` (`fk_services_category`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`)
- `pricing`: `ServicePricing[]` (1:N)
- `workerServices`: `WorkerService[]` (1:N join table)
- `bookings`: `Booking[]` (1:N)

**Audit Findings & Limitations:**
1. **Missing Image Column on `services`:** 
   - While `service_categories` possesses an `icon_url` column, `services` currently **lacks** an `image_url` or `thumbnail_url` column in `schema.prisma`.
   - In the mobile customer app (`apps/mobile/src/types/customer.types.ts`), `ServiceItem` declares `imageUrl?: string | null;`.
   - *Recommendation for Future Migration:* When migrations resume in post-planning stages, add `imageUrl String? @map("image_url") @db.VarChar(512)` to `services`. For now, client interfaces use static fallbacks or brand asset maps.
2. **No Explicit `displayOrder` Column on `services`:**
   - Services currently sort by `name ASC` or by category default. If editorial curation of service ordering within a category is required, an explicit `display_order INT @default(0)` column would be advantageous.
3. **Popularity Metric Computation:**
   - The schema does not store an `is_popular` boolean flag. Instead, popularity is dynamically computed by counting completed `bookings` grouped by `service_id` (`SELECT service_id, COUNT(*) as booking_count FROM bookings WHERE status = 'completed' GROUP BY service_id ORDER BY booking_count DESC`). This is architecturally sound and avoids stale manual flags.

---

### 3.3 `ServicePricing` (`service_pricing`)

| Prisma Field | MySQL Column | Data Type | Nullable | Default | Constraints & Indexes | Description |
|---|---|---|:---:|---|---|---|
| `id` | `id` | `VARCHAR(36)` | No | `uuid()` | `PRIMARY KEY` | Unique rate card identifier |
| `serviceId` | `service_id` | `VARCHAR(36)` | No | None | `INDEX idx_service_pricing_lookup (service_id, is_active, effective_from, effective_to)` | Foreign Key referencing `services.id` |
| `pricingModel` | `pricing_model` | `ENUM('fixed','hourly','unit_based')` | No | `fixed` | None | Billing structure |
| `basePrice` | `base_price` | `DECIMAL(12,2)` | No | None | None | Base rate in specified currency |
| `currency` | `currency` | `VARCHAR(3)` | No | `'INR'` | None | ISO 4217 currency code |
| `taxRatePercent` | `tax_rate_percent` | `DECIMAL(5,2)` | No | `18.00` | None | Applicable tax percentage (GST) |
| `effectiveFrom` | `effective_from` | `DATETIME(3)` | No | None | Part of lookup index | Timestamp when rate card becomes active |
| `effectiveTo` | `effective_to` | `DATETIME(3)` | Yes | None | Part of lookup index | Timestamp when rate card expires (NULL = open) |
| `isActive` | `is_active` | `BOOLEAN` | No | `true` | Part of lookup index | Operational active flag |
| `createdAt` | `created_at` | `DATETIME(3)` | No | `now()` | None | Creation timestamp |
| `updatedAt` | `updated_at` | `DATETIME(3)` | No | `@updatedAt` | None | Modification timestamp |

**Foreign Keys & Relations:**
- `service`: `Service` via `serviceId` (`fk_service_pricing_service`, `ON DELETE RESTRICT`, `ON UPDATE CASCADE`)

**Audit Verdict:**
- **Outstanding Architectural Alignment:**
  - The composite index `idx_service_pricing_lookup (service_id, is_active, effective_from, effective_to)` allows high-performance single-pass queries for active rate cards at query timestamp:
    ```sql
    SELECT * FROM service_pricing
    WHERE service_id = :service_id
      AND is_active = TRUE
      AND effective_from <= NOW()
      AND (effective_to IS NULL OR effective_to > NOW())
    ORDER BY effective_from DESC
    LIMIT 1;
    ```
  - Supports scheduling upcoming pricing revisions (e.g., holiday surge or promo rates) well in advance without code deployment.

---

### 3.4 `WorkerService` (`worker_services`)

| Prisma Field | MySQL Column | Data Type | Nullable | Default | Constraints & Indexes | Description |
|---|---|---|:---:|---|---|---|
| `id` | `id` | `VARCHAR(36)` | No | `uuid()` | `PRIMARY KEY` | Unique link identifier |
| `workerProfileId` | `worker_profile_id` | `VARCHAR(36)` | No | None | Part of `uq_worker_services_pair` | Foreign key referencing `worker_profiles.id` |
| `serviceId` | `service_id` | `VARCHAR(36)` | No | None | `INDEX idx_worker_services_service (service_id, is_active, worker_profile_id)` | Foreign key referencing `services.id` |
| `isActive` | `is_active` | `BOOLEAN` | No | `true` | Part of service lookup index | Skill qualification active status |
| `createdAt` | `created_at` | `DATETIME(3)` | No | `now()` | None | Record creation audit |

**Foreign Keys & Relations:**
- `workerProfile`: `WorkerProfile` (`fk_ws_worker`, `ON DELETE CASCADE`)
- `service`: `Service` (`fk_ws_service`, `ON DELETE RESTRICT`)

**Audit Verdict:**
- **Fully Compatible:** Properly pairs verified workers with services they are authorized to perform. Guarantees that dispatch algorithms only query workers explicitly tagged with the requested `service_id`.

---

## 4. Interaction with the `Booking` Transactional Entity

The `bookings` table directly references `services.id`:

```prisma
model Booking {
  id                       String        @id @default(uuid()) @db.VarChar(36)
  bookingReference         String        @unique @db.VarChar(20)
  customerProfileId        String        @db.VarChar(36)
  serviceId                String        @map("service_id") @db.VarChar(36)
  status                   BookingStatus @default(pending)
  scheduledDate            DateTime      @db.Date
  scheduledStartTime       DateTime      @db.DateTime(3)
  scheduledEndTime         DateTime      @db.DateTime(3)
  estimatedDurationMinutes Int           @db.UnsignedInt
  
  // Pricing Snapshot Columns
  pricingModel             PricingModel  @map("pricing_model")
  basePrice                Decimal       @map("base_price") @db.Decimal(12, 2)
  taxAmount                Decimal       @default(0.00) @map("tax_amount") @db.Decimal(12, 2)
  discountAmount           Decimal       @default(0.00) @map("discount_amount") @db.Decimal(12, 2)
  totalAmount              Decimal       @map("total_amount") @db.Decimal(12, 2)
  currency                 String        @default("INR") @db.VarChar(3)
  ...
}
```

### Critical Architectural Observations

1. **Strict 1:1 Booking to Service Relationship:**
   - `bookings.serviceId` is a single foreign key.
   - **Architectural Reality:** The existing MVP schema supports booking **one service per booking request**. A customer cannot add multiple disparate services (e.g., "Tap Repair" + "AC Jet Service") into a single composite booking without creating two separate bookings.
   - Multi-service basket/cart functionality would require an intermediate `booking_items` entity, which is excluded from the approved 21-entity MVP architecture.
2. **Point-in-Time Snapshot Protection:**
   - As documented in `docs/database/DATABASE_ARCHITECTURE.md`, `bookings` copies `base_price`, `tax_amount`, `pricing_model`, and `estimated_duration_minutes` at the moment of booking creation.
   - If an administrator later alters the rate card in `service_pricing` or edits `services.estimated_duration_minutes`, historical and active bookings remain completely untouched and legally compliant.

---

## 5. Summary of Schema Audit Findings

| Component / Requirement | Schema Status | Action for Stage 8.4.1 | Long-term Recommendation |
|---|:---:|---|---|
| **Category Structure** | Supported | Use existing `service_categories` entity | No changes needed |
| **Category Icons** | Supported | Use existing `icon_url` column | Use CDN / SVG assets |
| **Category Ordering** | Supported | Use existing `display_order` column | Populate cleanly during seed phase |
| **Service Definition** | Supported | Use existing `services` entity | No changes needed |
| **Service Durations** | Supported | `estimated_duration_minutes`, `minimum_duration_minutes` | Populate per approved service |
| **Service Images** | **Column Missing** | Fall back to category icon / client asset map | Propose `services.image_url` migration in post-planning stage |
| **Temporal Pricing** | Supported | Use existing `service_pricing` entity | Single-pass query using composite index |
| **Multiple Tax Rates** | Supported | `tax_rate_percent` column (default 18%) | Supports varying GST slabs if required |
| **Multi-Service Cart** | **Not Supported** | Single service per booking in MVP | Retain 1-service-per-booking MVP rule; re-evaluate in post-MVP |
| **Dynamic Popularity** | Supported | Query `COUNT(bookings.id)` grouped by `service_id` | Index `idx_bookings_service (service_id, status)` already exists |
