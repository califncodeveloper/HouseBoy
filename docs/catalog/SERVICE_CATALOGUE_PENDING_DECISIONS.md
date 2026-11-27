# House Boy — Service Catalogue: Business Decisions Requiring User Approval (Stage 8.4.1)

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** PENDING STAKEHOLDER APPROVAL  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary

In accordance with Stage 8.4.1 governance rules, **no assumptions are made** regarding production service offerings, business pricing models, operational boundaries, or duration rules. 

Before proceeding to database seeding (Stage 8.4.2) or API implementation (Stage 8.4.3), the business decisions detailed below require explicit user review and written approval.

---

## 2. Decision Matrix

The following table summarizes the pending decisions, the architectural default/proposal, and the decision status.

| # | Decision Topic | Proposed Architectural Default | Stakeholder Options / Considerations | Approval Status |
|:---:|---|---|---|:---:|
| **1** | **Final Service Categories** | 6 Core Categories: <br>• Cleaning & Housekeeping (`cleaning`)<br>• Plumbing Solutions (`plumbing`)<br>• Electrical & Wiring (`electrical`)<br>• Appliance Care & Repair (`appliance-repair`)<br>• Carpentry & Furniture (`carpentry`)<br>• Home Painting & Wall Care (`painting`) | • Approve all 6 categories for MVP.<br>• Reduce scope to 3 launch categories (e.g., Cleaning, Plumbing, Electrical).<br>• Add additional categories (e.g., Pest Control, Gardening). | **PENDING** |
| **2** | **Final Individual Services** | 18 curated launch services (3–4 per category) as listed in `SERVICE_CATALOGUE_PROPOSAL.md`. | • Approve the proposed 18 services.<br>• Modify service titles, inclusions, or scope.<br>• Add or remove specific services. | **PENDING** |
| **3** | **Pricing Model for Each Service** | Dominantly `fixed` pricing for standard jobs; `hourly` for general multi-task labor; `unit_based` for structural repairs. | • Keep ~80% fixed to build customer trust.<br>• Adopt hourly pricing across more categories.<br>• Mandate inspection-first pricing across all categories. | **PENDING** |
| **4** | **Actual Service Prices & GST** | Placeholder rates shown in proposal (e.g. ₹199 to ₹2,499). Standard 18.00% GST. | • Provide approved production rate card in INR.<br>• Confirm whether tax is inclusive or exclusive on customer UI.<br>• Set platform convenience/visitation fee if any. | **PENDING** |
| **5** | **Estimated & Minimum Durations** | Estimated: 30 to 240 mins.<br>Minimum bookable: 30 to 180 mins. | • Approve proposed duration estimates.<br>• Adjust duration standards based on operational worker feedback. | **PENDING** |
| **6** | **Geographic & Location Availability** | Universal availability across all customer locations in MVP. | • All services available across all serviced pin codes.<br>• Restrict certain categories (e.g., Painting, Heavy Carpentry) to specific pilot zones/cities. | **PENDING** |
| **7** | **Multi-Service Booking Support** | Strict 1-service-per-booking in MVP (matching current `bookings.service_id` 1:1 schema). | • Keep MVP 1:1 rule (simpler worker assignment and dispatch).<br>• Defer multi-service "cart" to Post-MVP (requires new `booking_items` table and multi-worker split logic). | **PENDING** |
| **8** | **Quotation-Based & Inspection Services** | Two-step flow for structural work (e.g., Seepage Repair): Fixed inspection fee $\rightarrow$ On-site quote approval $\rightarrow$ Execution. | • Include quotation-based services in MVP.<br>• Exclude quotation-based services from MVP (offer strictly fixed/hourly services to simplify release). | **PENDING** |
| **9** | **Service Card Imagery & Media Assets** | Propose adding `image_url` to `services` table in a future migration; mobile app uses category icons / brand illustrations as fallback. | • Approve future schema migration for `services.image_url`.<br>• Or keep services without individual images (use category vector icons only). | **PENDING** |
| **10** | **Buffer Time Between Consecutive Bookings** | 30 to 45 minutes travel & prep buffer enforced during worker dispatch matching. | • Approve 30-minute urban buffer.<br>• Approve 45-minute buffer for metropolitan traffic.<br>• Make buffer dynamic based on Google Maps distance matrix (Post-MVP). | **PENDING** |

---

## 3. Detailed Decision Briefs

### Decision 1: Final Service Categories
- **Context:** The mobile home screen and category tabs are designed around clean, uncluttered visual icons.
- **Question:** Do you approve the 6 proposed categories (`cleaning`, `plumbing`, `electrical`, `appliance-repair`, `carpentry`, `painting`), or should any category be added, renamed, or deferred?

### Decision 2 & 3: Individual Services & Pricing Models
- **Context:** 
  - `fixed` pricing gives customers immediate confidence and enables frictionless one-click booking.
  - `hourly` pricing requires trust in worker time tracking.
  - `unit_based` requires a quotation workflow.
- **Question:** For each proposed service in `SERVICE_CATALOGUE_PROPOSAL.md`, are the proposed pricing models acceptable?

### Decision 4: Production Prices (INR)
- **Context:** Stage 8.4.1 explicitly avoided fabricating production prices.
- **Question:** What are the authoritative production base prices (in INR) to be seeded into `service_pricing` during Stage 8.4.2?

### Decision 5: Duration Standards & Minimum Bookings
- **Context:** Setting `minimum_duration_minutes` too high may deter customers; setting it too low makes small jobs financially unviable for workers.
- **Question:** Are the standard 30-min, 45-min, and 60-min minimums acceptable?

### Decision 6: Location & Pin Code Constraints
- **Context:** `customer_addresses` stores city, state, postal code, and latitude/longitude.
- **Question:** Are all catalog services universally available in any area where House Boy operates, or must certain services be restricted to specific postal codes / cities?

### Decision 7: Multi-Service Booking (Cart)
- **Context:**
  - The existing Prisma schema models `bookings` with a single `service_id` column.
  - Supporting multiple services in one booking (e.g., booking an electrician and a plumber at the same time, or booking two plumbing fixes) would require significant database schema redesign (`booking_items`), complex multi-worker dispatching, and split payment tracking.
- **Question:** Do you confirm that House Boy MVP enforces **one service per booking**, with multi-service baskets deferred to a post-MVP milestone?

### Decision 8: Quotation-Based Workflow vs. Fixed Only
- **Context:** Services like "Wall Seepage Repair" or "Full House Painting" can rarely be quoted accurately without a site visit.
- **Question:** Should House Boy launch with **strictly fixed and hourly services** for MVP, or should we support an on-site inspection/quotation workflow in Stage 8.4?

---

## 4. Next Steps After Approval

Upon receiving your explicit decisions and instructions:
1. Finalize the canonical category and service definitions in `SERVICE_CATALOGUE_PROPOSAL.md`.
2. Prepare the deterministic database seed script (`prisma/seed.ts`) in Stage 8.4.2 with approved prices and slugs.
3. Build and verify the backend API endpoints in Stage 8.4.3.
