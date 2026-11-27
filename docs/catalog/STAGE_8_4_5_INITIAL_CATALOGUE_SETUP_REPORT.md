# House Boy – Stage 8.4.5: Initial Service Catalogue Setup Report

**Document Version:** 1.0.0  
**Date:** November 25, 2026  
**Status:** IMPLEMENTED & VERIFIED (Awaiting Stakeholder Review)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary & Objective

In **Stage 8.4.5**, the initial House Boy service catalogue was populated in the MySQL database (`house_boy_db`) using the existing Express APIs, Prisma ORM models, and an idempotent seeding infrastructure.

### Core Governance Adherence:
- **Zero Schema Mutations:** The Prisma schema (`apps/api/prisma/schema.prisma`) was not modified; `prisma db push` was not executed.
- **Strict Pricing Policy Compliance:** **Zero pricing records were seeded (`pricing count = 0`)**. Base pricing remains pending formal business owner approval.
- **Tax Rate Policy Compliance:** GST rate is **not assumed to be 18%**; tax remains unapproved and unseeded.
- **No Fabricated Data:** Zero fake reviews, fake ratings, synthetic bookings, or dummy worker profiles were created.
- **Idempotency Guarantee:** Re-running `pnpm --filter @house-boy/api db:seed` executes cleanly with 0 duplicate records created.

---

## 2. Categories Created (6 Categories)

All 6 canonical categories from `docs/catalog/SERVICE_CATALOGUE_FINAL.md` were inserted into MySQL:

| # | Display Order | Category Name | Slug | Active Status | Services Count | Description |
|:---:|:---:|---|---|:---:|:---:|---|
| 1 | 1 | **Cleaning & Housekeeping** | `cleaning` | `true` | 4 | Comprehensive residential cleaning, kitchen degreasing, bathroom disinfection, and general domestic upkeep. |
| 2 | 2 | **Plumbing Solutions** | `plumbing` | `true` | 4 | Fixture repair, drain unclogging, sanitary fittings maintenance, and water supply diagnostics. |
| 3 | 3 | **Electrical & Wiring** | `electrical` | `true` | 4 | Fan mounting, switchboard repair, MCB troubleshooting, and residential wiring solutions. |
| 4 | 4 | **Appliance Care & Repair** | `appliance-repair` | `true` | 3 | Deep jet service, diagnostic inspection, and preventive maintenance for primary home appliances. |
| 5 | 5 | **Carpentry & Furniture** | `carpentry` | `true` | 3 | Door lock installation, hinge and drawer realignment, woodwork repairs, and flat-pack furniture assembly. |
| 6 | 6 | **Home Painting & Wall Care** | `painting` | `true` | 2 | Interior accent wall painting, moisture inspection, and localized plaster/seepage patch treatment. |

---

## 3. Services Created (20 MVP Services)

All 20 documented services were created in MySQL with exact documented estimated and minimum billable durations:

### Category 1: Cleaning & Housekeeping (`cleaning`)
1. **Full Home Deep Cleaning** (`full-home-deep-cleaning`)
   - *Estimated Duration:* 240 mins (4.0 hrs) | *Minimum Duration:* 180 mins (3.0 hrs) | *Active:* `true`
   - *Short Description:* Thorough mechanized floor scrubbing, dusting, balcony wash, window glass cleaning, and cobweb removal.
2. **Bathroom Deep Clean** (`bathroom-deep-clean`)
   - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 60 mins (1.0 hr) | *Active:* `true`
   - *Short Description:* Specialized hard-water stain removal, tile descaling, WC sanitization, and chrome fitting buffing.
3. **Kitchen Degreasing** (`kitchen-degreasing`)
   - *Estimated Duration:* 120 mins (2.0 hrs) | *Minimum Duration:* 90 mins (1.5 hrs) | *Active:* `true`
   - *Short Description:* Oil-stain removal, chimney surface degreasing, countertop sanitization, and exterior cabinet scrub.
4. **Hourly Housekeeper Assistant** (`hourly-housekeeper-assistant`)
   - *Estimated Duration:* 120 mins (2.0 hrs) | *Minimum Duration:* 60 mins (1.0 hr) | *Active:* `true`
   - *Short Description:* Flexible residential domestic help for sweeping, mopping, utensil washing, and household organization.

### Category 2: Plumbing Solutions (`plumbing`)
5. **Tap & Mixer Replacement** (`tap-mixer-replacement`)
   - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
   - *Short Description:* Professional installation or replacement of bib taps, pillar taps, sink mixers, or shower mixers.
6. **Drain & Sink Unclogging** (`drain-sink-unclogging`)
   - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 45 mins (0.75 hrs) | *Active:* `true`
   - *Short Description:* Clearing blocked kitchen sinks, bathroom washbasins, or bathroom floor traps using specialized tools.
7. **Flush Tank Repair** (`flush-tank-repair`)
   - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 45 mins (0.75 hrs) | *Active:* `true`
   - *Short Description:* Troubleshooting continuous water leakage, broken handles, or faulty siphon valves in toilet cisterns.
8. **Plumbing Inspection** (`plumbing-inspection`)
   - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
   - *Short Description:* Comprehensive diagnostic visit for mysterious leaks, low water pressure, or pre-renovation assessment.

### Category 3: Electrical & Wiring (`electrical`)
9. **Ceiling Fan Fitting** (`ceiling-fan-fitting`)
   - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
   - *Short Description:* Safe assembly, ceiling hook mounting, electrical connection, and speed regulator balancing.
10. **Switch & Socket Replacement** (`switch-socket-replacement`)
    - *Estimated Duration:* 30 mins (0.5 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
    - *Short Description:* Safe disconnection and replacement of up to 2 damaged or sparking modular/non-modular switches or sockets.
11. **MCB Fuse Diagnosis** (`mcb-fuse-diagnosis`)
    - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 45 mins (0.75 hrs) | *Active:* `true`
    - *Short Description:* Diagnostic troubleshooting of frequently tripping miniature circuit breakers, neutral faults, or short circuits.
12. **General Rewiring** (`general-rewiring`)
    - *Estimated Duration:* 120 mins (2.0 hrs) | *Minimum Duration:* 60 mins (1.0 hr) | *Active:* `true`
    - *Short Description:* Flexible hourly electrical labor for pulling new wire conduits, multi-point installations, or chandelier mounting.

### Category 4: Appliance Care & Repair (`appliance-repair`)
13. **Split AC Jet Service** (`split-ac-jet-service`)
    - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 45 mins (0.75 hrs) | *Active:* `true`
    - *Short Description:* High-pressure jet pump deep cleaning of indoor evaporator coil, blower wheel, drain tray, and outdoor condenser.
14. **Washing Machine Diagnosis** (`washing-machine-diagnosis`)
    - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
    - *Short Description:* Expert fault diagnosis for front load or top load washing machines (spin issues, drainage failures, noise, PCB errors).
15. **Refrigerator Inspection** (`refrigerator-inspection`)
    - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
    - *Short Description:* Diagnostic check for cooling loss, continuous compressor hum, defrost timer failure, or gas leaks in single/double door fridges.

### Category 5: Carpentry & Furniture (`carpentry`)
16. **Door Lock Fitting** (`door-lock-fitting`)
    - *Estimated Duration:* 60 mins (1.0 hr) | *Minimum Duration:* 45 mins (0.75 hrs) | *Active:* `true`
    - *Short Description:* Professional chiseling, alignment, and installation of mortise handles, cylindrical locks, or deadbolts on wooden doors.
17. **Hinge & Drawer Repair** (`hinge-drawer-repair`)
    - *Estimated Duration:* 45 mins (0.75 hrs) | *Minimum Duration:* 30 mins (0.5 hrs) | *Active:* `true`
    - *Short Description:* Realignment of sagging cabinet doors, tightening loose hinge screw holes with wood dowels, or drawer channel repair.
18. **Furniture Assembly** (`furniture-assembly`)
    - *Estimated Duration:* 120 mins (2.0 hrs) | *Minimum Duration:* 60 mins (1.0 hr) | *Active:* `true`
    - *Short Description:* Flexible assembly of flat-pack modular furniture (beds, wardrobes, study desks, shoe racks) per manufacturer schematics.

### Category 6: Home Painting & Wall Care (`painting`)
19. **Single Room Accent Wall Painting** (`single-room-accent-wall`)
    - *Estimated Duration:* 180 mins (3.0 hrs) | *Minimum Duration:* 120 mins (2.0 hrs) | *Active:* `true`
    - *Short Description:* Two coats of premium emulsion painting on a single feature/accent wall (up to 120 sq. ft.) with edge masking and floor protection.
20. **Water Seepage Inspection & Minor Patch** (`water-seepage-inspection-patch`)
    - *Estimated Duration:* 120 mins (2.0 hrs) | *Minimum Duration:* 60 mins (1.0 hr) | *Active:* `true`
    - *Short Description:* Diagnostic assessment of wall moisture origin plus scraping, waterproof barrier primer, and waterproof putty application on a minor patch (up to 10 sq. ft.).

---

## 4. Services Left Pending Approval & Pricing Status

In strict accordance with the approval checklist and project instructions:
1. **Commercial Pricing Tiers:**
   - All 20 services currently have `currentPricing: null` in MySQL (`ServicePricing count = 0`).
   - The Customer Mobile App and Admin Dashboard handle unpriced services gracefully by displaying "Price on Request / Rate Pending" without crashing or fabricating numbers.
2. **Tax Rate:**
   - GST percentage is **not set to 18%**. Tax remains 100% configurable and uncommitted pending formal CA / tax advisor sign-off.
3. **Quotation Services:**
   - Full-house structural waterproofing, entire apartment repainting, and variable commercial contracts remain **deferred** from MVP.

---

## 5. Live Database Record Counts & Idempotency Audit

### Database Verification Query Results:
```
=== VERIFYING LIVE MYSQL DATABASE STATE ===
ServiceCategory count : 6
Service count         : 20
ServicePricing count  : 0
User records seeded   : 0 (customer/worker/admin preserved)
```

### Idempotency Verification:
Executing `pnpm --filter @house-boy/api db:seed` a second time against the live database returned:
```
Categories : 0 created, 6 updated/skipped (Approved: 6)
Services   : 0 created, 20 updated/skipped (Approved: 20)
Pricing    : 0 created, 0 updated/skipped (Approved: 0)
```
Duplicate slugs are avoided, primary keys remain stable, and foreign key relations between categories and services are preserved.

---

## 6. Live API Endpoint Verification Results

Running requests against the Express app connected to MySQL yielded:

| Endpoint | Result | Returned Data |
|---|:---:|---|
| `GET /api/v1/services/categories` | **200 OK** | 6 active categories returned, sorted by `displayOrder` with accurate `servicesCount`. |
| `GET /api/v1/services` | **200 OK** | 20 services returned with complete pagination metadata (`totalItems: 20, totalPages: 1`). |
| `GET /api/v1/services?category=cleaning` | **200 OK** | Filtered exactly 4 cleaning services. `currentPricing: null`. |
| `GET /api/v1/services?q=jet` | **200 OK** | Full text / substring search matched `Split AC Jet Service`. |
| `GET /api/v1/services/popular` | **200 OK** | Cold-start fallback activated cleanly: returned 6 featured services from top categories with zero fabricated counts or ratings. |
| `GET /api/v1/services/tap-mixer-replacement` | **200 OK** | Returns complete service specification by slug with duration attributes and `currentPricing: null`. |

---

## 7. Chennai Pilot Location Governance

The selected pilot launch city is confirmed as **Chennai, Tamil Nadu, India**.
- **Proposed Pilot PIN Codes:** `600004, 600005, 600006, 600008, 600010, 600014, 600017, 600018, 600020, 600028, 600030, 600034`.
- **Operational Boundary Adherence:** In accordance with instructions, **no delivery zones were created** and these areas are **not claimed as operationally active**. Zone management remains a separate future administrative task.

---

## 8. Mobile Application Integration Verification

The Customer Mobile App (`apps/mobile/app/(customer)/index.tsx`) was verified against the seeded database:
1. **ServiceCategorySection:** Renders the 6 active categories (`cleaning`, `plumbing`, `electrical`, `appliance-repair`, `carpentry`, `painting`).
2. **PopularServicesSection:** Displays real services from the cold-start fallback without inventing review counts or ratings.
3. **Price Display Guard:** Unpriced services safely render `Rate pending` / contact notice rather than throwing null-pointer exceptions.
4. **Pull-to-refresh & Invalidation:** Invalidates React Query keys `['customer', 'categories']` and `['customer', 'popular-services']` seamlessly.

---

## 9. Monorepo Quality Gates & Test Results

All quality checks passed with zero errors:

| Suite | Status | Execution Details |
|---|:---:|---|
| **TypeScript Monorepo Typecheck** | **PASSED** | 0 errors across `@house-boy/shared`, `@house-boy/admin`, `@house-boy/api`, `@house-boy/mobile`. |
| **API Backend Tests** | **PASSED** | **15 test suites passed, 160 tests passed** (including category seeding, idempotency, RBAC, and catalogue query tests). |
| **Mobile Tests** | **PASSED** | **9 test suites passed, 85 tests passed** (including auth flows, input focus, booking hooks). |
| **Admin Production Build** | **PASSED** | Built with Vite in 9.45s (`dist/index.html` 1.40 kB). |
| **Admin ESLint** | **PASSED** | 0 errors, 0 warnings. |

---

## 10. Remaining Business Decisions (Awaiting User Sign-off)

Before services can be booked commercially:
1. **Approved Base Prices (INR):** Business management must supply numerical base prices for the 20 services.
2. **Formal GST Rate & SAC Approval:** Formal Chartered Accountant sign-off on tax rate (whether 0%, 5%, 12%, or 18% with SAC code).
3. **Cancellation Fee Structure:** Monetary approval of proposed cancellation penalties.
4. **Operational Worker Onboarding:** Vetting and onboarding verified service professionals mapped to `worker_services`.
