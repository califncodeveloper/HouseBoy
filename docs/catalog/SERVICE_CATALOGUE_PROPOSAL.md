# House Boy — Service Catalogue Proposal (Stage 8.4.1)

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** DRAFT / PROPOSAL FOR REVIEW (No Implementation Permitted Without Explicit Approval)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary & Purpose

This document establishes the architectural proposal and domain specification for the **House Boy Service Catalogue**. Designed during Stage 8.4.1, this specification aligns the approved database architecture (`docs/database/`), the mobile customer interface (`apps/mobile`), the upcoming administrative dashboard (`apps/admin`), and the backend REST API (`apps/api`).

### 1.1 Governance & Strict Restrictions
- **Architectural Proposal Only:** No database modifications, migrations, seed insertions, or API implementations are performed in Stage 8.4.1.
- **No Fabricated Production Pricing:** All numerical prices contained in this proposal are explicitly marked as **illustrative placeholders** for structural demonstration only.
- **Mandatory Approval Gate:** No service categories or specific services proposed herein are finalized without explicit user approval.

---

## 2. Service Category Structure (Proposed)

### 2.1 Category Schema Definition
Each service category in House Boy represents a logical domain grouping of home services, directly backed by the approved MySQL `service_categories` entity.

| Field Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK, UUIDv4 | Unique primary key |
| `name` | `VARCHAR(100)` | NOT NULL | Human-readable category title displayed on UI |
| `slug` | `VARCHAR(60)` | UNIQUE, NOT NULL | URL-safe identifier (e.g., `cleaning`, `plumbing`) |
| `description` | `TEXT` | NULLABLE | Detailed description of category offerings |
| `icon_url` | `VARCHAR(512)` | NULLABLE | CDN/Storage URL for category icon / vector graphic |
| `display_order` | `INT` | DEFAULT 0 | Sort order for display on home screen and listings |
| `is_active` | `BOOLEAN` | DEFAULT TRUE | Visibility flag (allows disabling without record deletion) |

### 2.2 Proposed Initial Categories

> [!IMPORTANT]
> **Pending User Approval:** The following 6 core categories are proposed based on Indian urban home maintenance needs and House Boy brand specifications. These categories are NOT finalized until approved.

| Category Name | Unique Slug | Display Order | Icon / Asset Requirement | Short Description | Status |
|---|---|:---:|---|---|:---:|
| **Cleaning & Housekeeping** | `cleaning` | 1 | Flat vector icon or 3D asset of broom/sparkle; primary royal blue accent (`#1746A2`) | Comprehensive home cleaning, deep kitchen sanitization, bathroom scrubbing, and floor care. | Proposed |
| **Plumbing Solutions** | `plumbing` | 2 | Wrench / pipe tap vector icon; royal blue tint | Leak repair, tap installation, pipe blockages, sanitary fixture fittings, and tank cleaning. | Proposed |
| **Electrical & Wiring** | `electrical` | 3 | Lightning bolt / bulb socket vector icon | Appliance wiring, switchboard repair, ceiling fan installation, lighting, and short-circuit diagnosis. | Proposed |
| **Appliance Care & Repair** | `appliance-repair` | 4 | Washing machine / AC vector icon | Maintenance and repair for air conditioners, washing machines, refrigerators, and microwaves. | Proposed |
| **Carpentry & Furniture** | `carpentry` | 5 | Hammer / timber vector icon | Furniture assembly, door lock fitting, hinge repair, woodwork repair, and custom shelving. | Proposed |
| **Home Painting & Wall Care** | `painting` | 6 | Paint roller vector icon | Interior wall touch-ups, water damage patch repairs, single-room repainting, and exterior waterproofing. | Proposed |

---

## 3. Individual Services Specification (Proposed)

### 3.1 Service Schema Structure
Services represent concrete, bookable offerings within a category, mapped to the MySQL `services` table.

| Attribute | Schema Column | Type | Description |
|---|---|---|---|
| **Service Name** | `name` | `VARCHAR(150)` | Clear service title (e.g., "Deep Kitchen Cleaning") |
| **Category** | `category_id` | `VARCHAR(36)` | Foreign Key referencing `service_categories.id` |
| **Unique Slug** | `slug` | `VARCHAR(80)` | Unique slug for routing (e.g., `deep-kitchen-cleaning`) |
| **Short Description** | `short_description` | `VARCHAR(300)` | 1-2 sentence summary displayed on cards & listings |
| **Detailed Description** | `description` | `TEXT` | Full scope of work, inclusions, exclusions, and safety checklist |
| **Estimated Duration** | `estimated_duration_minutes` | `INT UNSIGNED` | Expected job completion duration (default: 60) |
| **Minimum Duration** | `minimum_duration_minutes` | `INT UNSIGNED` | Minimum bookable time block (default: 60) |
| **Pricing Model** | N/A (joined via `service_pricing`) | `PricingModel` | `fixed`, `hourly`, or `unit_based` |
| **Illustrative Base Price** | `service_pricing.base_price` | `DECIMAL(12,2)` | Placeholder rate in INR (Pending Business Approval) |
| **Active Status** | `is_active` | `BOOLEAN` | Controls catalog visibility |
| **Image Requirement** | Future asset specification | CDN URL | Aspect ratio 16:9 or 1:1 photorealistic service image |

### 3.2 Proposed Services by Category (Illustrative Examples)

> [!WARNING]
> All prices shown below are **illustrative placeholders** for structural demonstration only. Actual pricing tiers must be decided and approved by business stakeholders.

#### Category 1: Cleaning & Housekeeping (`cleaning`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Full Home Deep Cleaning** | `full-home-deep-cleaning` | `fixed` | ₹2,499 *(Placeholder)* | 240 mins (4 hrs) | 180 mins | Complete dusting, floor scrubbing, balcony wash, window glass, Cobweb removal. |
| **Bathroom Deep Clean** | `bathroom-deep-clean` | `fixed` | ₹499 *(Placeholder)* | 60 mins | 60 mins | Tile descaling, toilet disinfection, tap & chrome polish, exhaust fan wipe. |
| **Kitchen Degreasing & Clean** | `kitchen-deep-cleaning` | `fixed` | ₹899 *(Placeholder)* | 120 mins | 90 mins | Oil stain removal, chimney surface clean, countertop sanitization, cabinet exterior. |
| **Hourly Housekeeper Assistant** | `hourly-housekeeping` | `hourly` | ₹299/hr *(Placeholder)* | 120 mins | 60 mins | General broom/mop, dishwashing, organization assistance billed per elapsed hour. |

#### Category 2: Plumbing Solutions (`plumbing`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Tap & Mixer Repair / Replacement**| `tap-mixer-repair` | `fixed` | ₹199 *(Placeholder)* | 45 mins | 30 mins | Washer replacement, leak sealing, or new tap installation (parts charged extra). |
| **Drain & Sink Unclogging** | `drain-sink-unclogging` | `fixed` | ₹349 *(Placeholder)* | 60 mins | 45 mins | Mechanical snaking, siphon trap clearing, kitchen sink or bathroom drain clearing. |
| **Toilet Flush Tank Repair** | `toilet-flush-repair` | `fixed` | ₹299 *(Placeholder)* | 60 mins | 45 mins | Siphon ball-valve replacement, handle adjustment, continuous leakage fix. |
| **General Plumbing Consultation** | `plumbing-hourly-inspection`| `hourly` | ₹249/hr *(Placeholder)* | 60 mins | 60 mins | Diagnosis of major water pressure issues, line routing, or multiple small fixes. |

#### Category 3: Electrical & Wiring (`electrical`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Ceiling Fan Installation / Repair**| `ceiling-fan-installation` | `fixed` | ₹249 *(Placeholder)* | 45 mins | 30 mins | Ceiling hook mounting, capacitor check, regulator wiring, blade balancing. |
| **Switch & Socket Replacement** | `switch-socket-replacement` | `fixed` | ₹149 *(Placeholder)* | 30 mins | 30 mins | Up to 2 switch/socket points replacement (switches provided by customer or billed). |
| **Short Circuit / Fuse Diagnosis** | `fuse-short-circuit-fix` | `fixed` | ₹399 *(Placeholder)* | 60 mins | 45 mins | MCB trip troubleshooting, neutral line inspection, distribution board check. |
| **General Electrical Hourly Work** | `electrical-hourly-work` | `hourly` | ₹299/hr *(Placeholder)* | 120 mins | 60 mins | Comprehensive home rewiring, chandelier assembly, multiple point fittings. |

#### Category 4: Appliance Care & Repair (`appliance-repair`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Split AC Jet Service & Filter Clean**| `split-ac-jet-service` | `fixed` | ₹599 *(Placeholder)* | 60 mins | 45 mins | Indoor coil pressure-jet cleaning, drain tray wash, outdoor condenser blowout. |
| **Washing Machine Diagnosis** | `washing-machine-diagnosis` | `fixed` | ₹299 *(Placeholder)* | 60 mins | 45 mins | Spin cycle check, water drainage pump check, error code scanning (parts extra). |
| **Refrigerator Inspection & Gas Check**| `refrigerator-inspection` | `fixed` | ₹299 *(Placeholder)* | 60 mins | 45 mins | Compressor relay inspection, cooling coil defrost check, gas pressure check. |

#### Category 5: Carpentry & Furniture (`carpentry`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Door Lock / Latch Installation** | `door-lock-installation` | `fixed` | ₹349 *(Placeholder)* | 60 mins | 45 mins | Mortise lock fitting, cylindrical lock replacement, alignment check. |
| **Hinge & Drawer Slide Repair** | `hinge-drawer-repair` | `fixed` | ₹249 *(Placeholder)* | 45 mins | 30 mins | Loose screw reinforcement, hydraulic hinge adjustment, drawer realignment. |
| **Furniture Assembly (Bed / Wardrobe)**| `furniture-assembly` | `hourly` | ₹349/hr *(Placeholder)* | 120 mins | 60 mins | Flat-pack furniture unboxing, manual assembly, leveling and anchor fitting. |

#### Category 6: Home Painting & Wall Care (`painting`)
| Service Name | Slug | Pricing Model | Illustrative Price | Est. Duration | Min. Duration | Scope & Inclusions Summary |
|---|---|---|:---:|:---:|:---:|---|
| **Water Seepage & Patch Repair** | `wall-patch-seepage-repair` | `unit_based` *(Quotation)* | ₹499 *(Inspection base)* | 120 mins | 60 mins | Scraping damaged plaster, waterproof putty coating, sanding, and primer coat. |
| **Single Room Accent Wall Painting** | `single-room-accent-wall` | `fixed` | ₹1,799 *(Placeholder)* | 180 mins | 120 mins | Two coats of premium emulsion, masking tape protection, floor protection. |

---

## 4. Pricing Models Evaluation & Recommendations

House Boy's database schema models service prices through the `service_pricing` table, which uses the `PricingModel` enum:
```prisma
enum PricingModel {
  fixed
  hourly
  unit_based
}
```

### 4.1 Evaluation of Models

| Pricing Model | Definition | Best Suited For | Customer Experience Impact | Platform Dispatch Impact |
|---|---|---|---|---|
| **1. Fixed Pricing (`fixed`)** | A single immutable base price for a well-defined job scope. | Discrete, standardized jobs (e.g., "Tap Replacement", "Ceiling Fan Fitting", "AC Jet Cleaning"). | **Highest Trust & Conversion.** Customer knows the exact total before confirming. Zero billing disputes. | Simple matching and automatic dispatch. Exact duration and payment amounts known up front. |
| **2. Hourly Pricing (`hourly`)** | Rate billed per hour of labor, subject to `minimum_duration_minutes`. | Variable scope or multi-task jobs (e.g., "General Housekeeping", "Multi-point Rewiring", "Custom Woodwork"). | Flexible for customers needing varied tasks, but can induce bill shock if duration is not tracked transparently. | Requires worker to accurately clock `actual_start_time` and `actual_end_time` with customer confirmation. |
| **3. Unit-Based / Starting-From (`unit_based`)** | Base inspection or per-unit fee where the final total depends on measured units (sq. ft.) or on-site quotation. | Large or unpredictable jobs (e.g., "Full Wall Painting", "Water Seepage Repair", "Drain Pipeline Replacement"). | Transparent expectation that ₹X is a visit/inspection rate; prevents customer disappointment. | Two-stage flow: Inspection $\rightarrow$ Admin/Worker Quote Approval $\rightarrow$ Work Execution $\rightarrow$ Settlement. |

### 4.2 Recommendation Matrix by Service Type

1. **Standard Maintenance & Appliance Care:** Mandate `fixed` pricing for at least 80% of MVP services. Predictable fixed pricing is the primary competitive differentiator for modern home service apps.
2. **Help & Multi-tasking:** Offer 1-2 curated `hourly` services per category (e.g., *Hourly Housekeeper*, *General Electrical Work*) with a strict 60-minute minimum.
3. **Complex Structural Work:** Designate structural repairs (e.g., Seepage Repair, Pipeline Overhaul) as `unit_based` with an initial non-refundable visit/inspection charge.

### 4.3 Temporal Pricing in `service_pricing`
The `service_pricing` entity guarantees financial auditability and temporal pricing support:
- `base_price`: Decimal representation (`DECIMAL(12,2)`) in INR.
- `tax_rate_percent`: Configurable GST rate (default: `18.00%`).
- `effective_from` & `effective_to`: Allows scheduling upcoming festive discounts or rate revisions without overwriting historical pricing.
- `is_active`: Instantly activates or deactivates a rate card.
- **Snapshot Immutability:** When a customer books a service, `bookings` records an immutable point-in-time snapshot of `base_price`, `tax_amount`, `discount_amount`, and `total_amount`. Future price changes in `service_pricing` never alter completed or active bookings.

---

## 5. Booking Duration & Scheduling Architecture

### 5.1 Representation of Service Duration
Duration is modeled at two levels in the database:
1. `services.estimated_duration_minutes`: Standard expected duration for the job. Used to compute `scheduled_end_time = scheduled_start_time + estimated_duration_minutes`.
2. `services.minimum_duration_minutes`: The absolute minimum time block billed or scheduled (e.g., 60 minutes).

### 5.2 Travel & Preparation Buffers
As specified in `docs/database/DATABASE_DECISIONS.md`, worker dispatch queries account for a configurable buffer time between bookings:
$$\text{Buffer Time} = 30 \text{ to } 45 \text{ minutes}$$

Interval overlap conflict condition enforced during worker assignment:
$$\text{existing\_start} < \text{new\_end} + \text{buffer} \quad \text{AND} \quad \text{existing\_end} > \text{new\_start} - \text{buffer}$$

### 5.3 Business Approval Required for Duration Rules
The following scheduling policies require business stakeholder approval:
1. **Operating Hours:** Earliest booking start time (e.g., 08:00 AM) and latest booking end time (e.g., 08:00 PM).
2. **Cancellation Window:** Minimum hours before scheduled time for penalty-free cancellation (e.g., 2 hours).
3. **Hourly Overtime Granularity:** For hourly services, whether overtime is rounded to 15-minute, 30-minute, or 60-minute increments.

---

## 6. Admin Dashboard Requirements (Future Stage 8.4.x)

To manage the service catalogue, the Admin Dashboard (`apps/admin`) will require the following capabilities:

### 6.1 Category Management
- **Create Category:** Name, slug generator, description, icon upload (PNG/SVG), display order.
- **Edit Category:** In-place updates to title, description, display order.
- **Toggle Active Status:** Soft toggle (`is_active = false`) to hide from mobile app without deleting historical data.

### 6.2 Service Management
- **Create Service:** Category selection, title, slug, short description, rich text scope, estimated duration, minimum duration.
- **Manage Service Pricing:** Create rate cards with pricing model (`fixed`, `hourly`, `unit_based`), base price, tax rate (GST 18%), and optional `effective_from` / `effective_to` dates.
- **Media Upload:** Upload high-resolution 16:9 banner and 1:1 card images to storage bucket.
- **Reorder & Feature:** Toggle "Popular Service" flag or adjust category ordering.

---

## 7. Customer Mobile App Requirements (Stage 8.3 & Future Stages)

The mobile customer experience leverages the foundation built in Stage 8.3:

1. **Category Listing:**
   - Displayed horizontally in `ServiceCategorySection` with smooth touch scroll.
   - Shows category name, vector icon, and active service count.
   - Skeletons displayed during initial TanStack Query fetch; graceful empty state when 0 active categories exist.
2. **Services within Category (`/(customer)/services?category=[slug]`):**
   - Filtered view showing all active services for the selected category.
   - Service cards rendering title, short description, formatted price (e.g., `₹499`), and duration badge (e.g., `60 mins`).
3. **Service Search (`ServiceSearchBar`):**
   - Live debounce search matching title, slug, or category name.
   - Filter dropdown by category.
4. **Service Detail Screen (`/(customer)/services/[id]`):**
   - High-resolution hero image.
   - Title, category breadcrumb, estimated duration, pricing breakdown (Base + GST).
   - "What's Included" bulleted checklist and "What's Excluded" safety notice.
   - Primary action: "Book Now" CTA initiating slot selection.
5. **Resilient States:**
   - Reuses existing `LoadingSkeleton`, `EmptyState`, and `ErrorState` components with retry capability.

---

## 8. Summary of Proposed Catalogue Blueprint

```mermaid
flowchart TD
    subgraph Catalog Hierarchy
        A[Service Categories] -->|1 : N| B[Services]
        B -->|1 : N Temporal| C[Service Pricing]
        B -->|M : N Qualification| D[Worker Services]
    end

    subgraph Customer Experience
        E[Home Category Grid] --> F[Services by Category]
        F --> G[Service Details Screen]
        G --> H[Booking Creation Slot Selection]
    end

    subgraph Admin Management
        I[Admin Dashboard: Services Module] -->|Manage| A
        I -->|Manage| B
        I -->|Configure Rates| C
    end

    A -.-> E
    B -.-> F
    C -.-> G
```
