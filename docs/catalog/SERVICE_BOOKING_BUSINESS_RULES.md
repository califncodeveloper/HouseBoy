# House Boy — Service Booking Business Rules & Skill Governance (Stage 8.4.2)

**Document Version:** 2.0.0  
**Date:** November 24, 2026  
**Status:** PROPOSED BUSINESS RULES (Awaiting Operational & Policy Sign-off)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary

This document governs the transactional business rules of the House Boy platform, covering:
1. **MVP Booking Rules:** Strict 1:1 service-to-booking cardinality, worker assignment limits, and cancellation/rescheduling policies.
2. **Worker Skill Mapping & Qualification Verification:** Trade certifications, document validation prerequisites, and multi-skill dispatching rules.
3. **Data-Driven Popular Services Policy:** Deterministic booking count algorithms, time decay, tie-breaking, and cold-start fallbacks.
4. **Database & API Consistency Audit:** Detailed mapping against `apps/api/prisma/schema.prisma` and gap documentation.

---

## 2. MVP Booking Business Rules

### 2.1 Core Cardinality Rules

```mermaid
classDiagram
    class CustomerProfile {
      +String id
    }
    class Booking {
      +String id
      +String bookingReference
      +String serviceId
      +Decimal basePrice
      +Decimal totalAmount
    }
    class Service {
      +String id
      +String name
    }
    class BookingAssignment {
      +String id
      +String workerProfileId
      +AssignmentStatus status
    }
    class WorkerProfile {
      +String id
    }

    CustomerProfile "1" --> "*" Booking : places
    Booking "1" --> "1" Service : references single service (1:1)
    Booking "1" --> "1" BookingAssignment : assigns single worker (1:1 active)
    BookingAssignment "1" --> "1" WorkerProfile : assigned to
```

#### Rule 1: One Service Per Booking (Strict 1:1)
- In the MVP architecture, a customer booking request contains **exactly one `service_id`**.
- **Rationale:** 
  - Standardizes dispatching: Each service requires a specific worker skill category (e.g., an electrician cannot assemble heavy cabinetry, and a plumber does not perform electrical rewiring).
  - Eliminates multi-technician coordination deadlocks: If a single composite booking contained both "Ceiling Fan Fitting" and "Bathroom Deep Clean", dispatching two different workers under a single payment and status lifecycle would introduce severe edge-case complications.
  - Direct database schema alignment: `bookings.service_id` is a scalar foreign key to `services.id`. No `booking_items` table exists in the approved MVP schema.

#### Rule 2: One Assigned Worker Per Booking
- At any point in the active booking lifecycle, exactly one service professional holds an active `BookingAssignment` in status `assigned`, `accepted`, or `in_progress`.
- Multiple workers on a single booking reference are unsupported in MVP.

#### Rule 3: No Multi-Service Cart in MVP
- The customer mobile app checkout flow operates as a direct "Book Service Now" or "Schedule Service" action for the selected item.
- Customers wishing to book multiple distinct services (e.g., a plumber and an electrician) create two separate bookings. Each booking receives its own unique `booking_reference`, independent dispatch lifecycle, tracking status, and invoice.

#### Rule 4: Clear Customer Price Transparency
- **Fixed-Price Services:** Customer is presented with the authoritative base price, applicable GST, and total payable amount before entering the payment or confirmation step.
- **Hourly Services:** Customer is clearly shown:
  - Base hourly rate.
  - Minimum billable duration (e.g., "Minimum booking is 1 hour").
  - Clear notice that additional time is billed in 30-minute increments upon mutual agreement.

#### Rule 5: Deferral of Quotation-Based Services
- Quotation-based services (open-ended pricing determined after on-site inspection) are **strictly deferred** from the MVP launch. All MVP services must operate on approved `FIXED` or `HOURLY` models.

### 2.2 Proposed Cancellation & Rescheduling Rules

> [!WARNING]
> **Pending Business Approval:** The time windows and fee schedules below are architectural recommendations. The platform business management must formally sign off on the exact monetary penalty percentages.

#### Customer Cancellation Policy
| Time Window Prior to Scheduled Start | Customer Cancellation Fee | Worker Compensation Credit | Platform Action |
|---|:---:|:---:|---|
| **$\ge$ 2.0 Hours Before Start** | **₹0.00 (Free Cancellation)** | None | Full refund to original payment method or wallet. Worker reassigned to pool. |
| **< 2.0 Hours Before Start** | **Proposed ₹100.00 Cancellation Fee** | ₹70.00 dispatched to worker as transit compensation | Net refund issued (`Total - Fee`). Booking status marked `cancelled`. |
| **Worker Arrived On Site / No-Show Customer** | **100% of Minimum Billable Fee** | 80% credited to worker for dispatch loss | Booking marked `cancelled`. Worker marks "Customer Unavailable". |

#### Customer Rescheduling Policy
1. Free rescheduling is permitted up to **2.0 hours prior** to the scheduled start time, provided an alternative open slot exists within the next 7 calendar days.
2. Rescheduling within 2.0 hours of scheduled start incurs the standard cancellation fee, requiring a fresh booking to be placed.

---

## 3. Worker Skill Mapping & Qualification Governance

To ensure customer safety, high service quality, and platform liability mitigation, workers cannot claim or perform services without explicit administrative verification.

```mermaid
flowchart LR
    WorkerApp["Worker Profile Submission"] --> DocCheck{"Document & Identity Verification\n(Aadhaar, Police Clearance)"}
    DocCheck -- Approved --> SkillCheck{"Trade Skill & Qualification Verification\n(Certifications, Experience Check)"}
    SkillCheck -- Approved --> AdminMap["Admin Maps to worker_services\n(is_active = true)"]
    AdminMap --> Dispatchable["Worker Eligible for Auto/Manual Dispatch"]
```

### 3.1 Worker Skill Master Mapping (20 Services)

| # | Service Name | Required Skill Domain | Professional Qualification / Certification Required? | Mandatory Document Verification | Multi-Service Eligibility Rule |
|:---:|---|---|:---:|:---:|---|
| 1 | **Full Home Deep Cleaning** | Housekeeping / Deep Cleaning Specialist | Equipment handling training; chemical safety orientation | Govt ID (Aadhaar/Voter ID), Police Clearance Certificate | Can cross-offer all Category 1 cleaning services |
| 2 | **Bathroom Deep Clean** | Housekeeping Specialist | Chemical handling certification / internal test | Govt ID, Police Clearance | Can cross-offer Category 1 |
| 3 | **Kitchen Degreasing** | Housekeeping Specialist | Kitchen hygiene and degreaser chemical training | Govt ID, Police Clearance | Can cross-offer Category 1 |
| 4 | **Hourly Housekeeper Assistant** | Domestic Housekeeper | Basic domestic housekeeping verification | Govt ID, Background / Address Verification | Can cross-offer Category 1 |
| 5 | **Tap & Mixer Replacement** | General Plumber | ITI Plumbing certificate or 2+ yrs verified trade apprenticeship | Govt ID, Trade reference verification | Can cross-offer Category 2; cross-trades require separate skill test |
| 6 | **Drain & Sink Unclogging** | Sanitation / Drain Specialist | Practical test on mechanical drain snake & safety | Govt ID, Police Clearance | Can cross-offer Category 2 |
| 7 | **Flush Tank Repair** | Sanitary Plumber | ITI Plumbing or demonstrated trade competence | Govt ID, Trade references | Can cross-offer Category 2 |
| 8 | **Plumbing Inspection** | Senior Master Plumber | Minimum 3+ yrs documented trade experience | Govt ID, Trade credentials | Can cross-offer all Category 2 services |
| 9 | **Ceiling Fan Fitting** | Residential Electrician | **Mandatory Wireman License / ITI Electrical** | Govt ID, Electrical Wireman License, Police Clearance | Can cross-offer Category 3 |
| 10 | **Switch & Socket Replacement** | Residential Electrician | **Mandatory Wireman License / ITI Electrical** | Govt ID, Electrical Wireman License | Can cross-offer Category 3 |
| 11 | **MCB Fuse Diagnosis** | Senior Electrician | **Mandatory Electrical Supervisor / Wireman License** | Govt ID, State Licensing Board Certificate | Can cross-offer all Category 3 services |
| 12 | **General Rewiring** | Senior Electrician | **Mandatory Wireman License / ITI Electrical** | Govt ID, State Licensing Board Certificate | Can cross-offer all Category 3 services |
| 13 | **Split AC Jet Service** | HVAC / Refrigeration Technician | **ITI Refrigeration & AC (RAC) or OEM Certification** | Govt ID, Technical Certification | Can cross-offer Category 4 |
| 14 | **Washing Machine Diagnosis** | Home Appliance Technician | White-goods electronics diploma / OEM experience | Govt ID, Trade credentials | Can cross-offer Category 4 |
| 15 | **Refrigerator Inspection** | Refrigeration Technician | **ITI Refrigeration & AC or OEM Training** | Govt ID, Technical Certification | Can cross-offer Category 4 |
| 16 | **Door Lock Fitting** | Finish Carpenter | Trade carpentry apprenticeship (2+ yrs) | Govt ID, Trade reference verification | Can cross-offer Category 5 |
| 17 | **Hinge & Drawer Repair** | Cabinet / Finish Carpenter | Demonstrated woodwork alignment competence | Govt ID, Trade reference verification | Can cross-offer Category 5 |
| 18 | **Furniture Assembly** | Modular Furniture Assembler | Flat-pack assembly training / modular hardware proficiency | Govt ID, Trade references | Can cross-offer Category 5 |
| 19 | **Single Room Accent Wall Painting**| Finish Painter | Surface preparation and roller emulsion expertise | Govt ID, Trade reference verification | Can cross-offer Category 6 |
| 20 | **Water Seepage Inspection & Minor Patch**| Waterproofing Technician | Waterproofing chemical certification / civil masonry trade | Govt ID, Trade credentials | Can cross-offer Category 6 |

### 3.2 Governance Rules for Multi-Service Workers

1. **No Automatic Skill Inheritance:** A registered worker who is approved for `tap-mixer-replacement` is **not** automatically granted eligibility for `ceiling-fan-fitting`.
2. **Explicit Join Records:** Every authorized service capability requires a distinct record in `worker_services`:
   ```prisma
   model WorkerService {
     id              String        @id @default(uuid())
     workerProfileId String
     serviceId       String
     isActive        Boolean       @default(true)
     ...
   }
   ```
3. **Admin Verification Barrier:** Only platform administrators (`apps/admin`) can insert or activate records in `worker_services`. Workers cannot self-assign services through the mobile app.
4. **Cross-Category Multi-Skilling:** A skilled technician who holds dual qualifications (e.g., both ITI Electrical and ITI Plumbing) may be mapped to services in both categories, provided documentation for each trade is verified independently.

---

## 4. Popular Services Policy & Algorithm

To guarantee complete authenticity and prevent misleading consumer signals, House Boy does not use artificial popularity flags or fabricated ratings.

```mermaid
flowchart TD
    Query["Popular Services API Request"] --> HistoryCheck{"Is completed booking history >= 10 in rolling 30 days?"}
    HistoryCheck -- Yes --> RealData["Aggregate: COUNT(*) FROM bookings WHERE status = 'completed'\nOrder by booking_count DESC"]
    HistoryCheck -- No --> Fallback["Fallback to Curated Launch Flag or category display_order\n(Zero fake numbers shown)"]
```

### 4.1 Popularity Calculation Specification

Popularity is dynamically calculated from actual customer transactions in `apps/api`:

```sql
-- Popular Services Calculation Engine
SELECT 
    s.id AS service_id,
    s.name,
    s.slug,
    s.category_id,
    COUNT(b.id) AS completed_booking_count,
    COALESCE(AVG(r.rating), 5.0) AS average_rating
FROM services s
JOIN bookings b ON b.service_id = s.id
LEFT JOIN reviews r ON r.booking_id = b.id
WHERE b.status = 'completed'
  AND b.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
  AND s.is_active = TRUE
GROUP BY s.id, s.name, s.slug, s.category_id
HAVING completed_booking_count >= 5
ORDER BY completed_booking_count DESC, average_rating DESC, s.name ASC
LIMIT 6;
```

### 4.2 Algorithm Parameters
1. **Status Qualifier:** Only bookings with `status = 'completed'` are counted. Cancelled, failed, or pending bookings are excluded.
2. **Rolling Time Window:** Fixed at **30 calendar days** (`INTERVAL 30 DAY`) to reflect current seasonal demand (e.g., AC jet cleaning surging in summer, painting surging before festive holidays).
3. **Minimum Qualification Threshold:** A service must achieve at least **5 completed bookings** within the rolling window to qualify for the "Popular Services" carousel.
4. **Deterministic Tie-Breaking:** If two services have identical completed booking counts:
   - Primary Tie-Breaker: Higher average customer review rating (`AVG(reviews.rating)`).
   - Secondary Tie-Breaker: Alphabetical sort by service name (`s.name ASC`).
5. **Cold-Start Fallback (Catalog Launch):** When platform launch volume is low and fewer than 4 services meet the 5-booking threshold:
   - The API falls back to displaying the top curated launch services based on Category `display_order` (e.g., 1 service from each primary category).
   - The UI displays these as "Featured Services" rather than "Popular Services" until authentic transaction volume is attained.
   - **Zero Fabricated Stats:** No fake "4.9 ★ (1,240 reviews)" labels will ever be rendered.

---

## 5. Database and API Consistency Verification

A comprehensive audit was performed against `apps/api/prisma/schema.prisma` and Stage 6 database decisions:

| Entity / Concept | Database Schema Status | Consistency Analysis | Gap / Future Action |
|---|:---:|---|---|
| `ServiceCategory` | **Supported** | Models `id`, `slug`, `name`, `description`, `icon_url`, `display_order`, `is_active`. Fully consistent. | None. Ready for seeding. |
| `Service` | **Supported** | Models `id`, `category_id`, `slug`, `name`, `short_description`, `description`, `estimated_duration_minutes`, `minimum_duration_minutes`, `is_active`. | Currently lacks `image_url` and `display_order`. Client apps use category icons or brand asset maps. |
| `ServicePricing` | **Supported** | Models temporal rate cards with `pricing_model`, `base_price`, `tax_rate_percent`, `effective_from`, `effective_to`, `is_active`. Fully consistent. | None. Supports 18.00% GST and temporal scheduling. |
| `WorkerService` | **Supported** | Unique constraint on `(worker_profile_id, service_id)` with `is_active` flag. Restricts dispatch to qualified workers. | None. Supported natively. |
| `Booking` | **Supported** | 1:1 `service_id` foreign key. Immutable snapshot columns: `pricing_model`, `base_price`, `tax_amount`, `discount_amount`, `total_amount`. | Enforces 1:1 booking cardinality cleanly. |
| **Geographic Zones** | **Partially Supported via Address** | `customer_addresses` stores `postal_code`, `city`, `state`, `latitude`, `longitude`. However, no separate `operational_zones` or `service_zone_availability` tables exist. | For MVP, postal code filtering will be handled via configuration array or environment constants without modifying schema. |

---

## 6. Document Sign-off Checklist

- [x] Strict 1:1 service-to-booking policy confirmed against schema architecture.
- [x] Multi-service cart explicitly excluded from MVP.
- [x] Customer cancellation and rescheduling policies proposed with clear fee structures.
- [x] Worker skill mapping documented for all 20 services with qualification prerequisites.
- [x] Popular services algorithm specified with real booking counts and cold-start fallback.
- [x] Database consistency verified and schema limitations catalogued.
- [ ] Stakeholder approval of cancellation fee structure and penalty distribution.
- [ ] Stakeholder approval of trade license requirements for technical trades.
