# House Boy — Service Catalogue Approval Checklist (Stage 8.4.2)

**Document Version:** 2.0.0  
**Date:** November 24, 2026  
**Status:** READY FOR STAKEHOLDER SIGN-OFF (No Database or Code Changes Permitted Until Approved)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Overview & Purpose

This checklist serves as the authoritative governance document for **Stage 8.4.2**. It organizes all decisions into four unambiguous categories:
1. **Product Direction Approved:** Decisions already confirmed and locked.
2. **Proposed Business Rules:** Operational standards established by engineering and operations for review.
3. **Final Catalogue Recommendations:** The concrete 6-category, 20-service catalogue ready for database seeding.
4. **Decisions Awaiting Stakeholder Approval:** Exact items requiring written user sign-off before any code or database execution in Stage 8.4.3.

---

## 2. Governance Status Matrix

```mermaid
flowchart TD
    subgraph S1["1. Product Direction Approved (LOCKED)"]
        D1["Option A: Broad Home Services Marketplace"]
        D2["6 Core Categories Retained"]
        D3["Strict 1:1 Service-to-Booking MVP Rule"]
        D4["Deferral of Quotation Engine from MVP"]
    end
    subgraph S2["2. Proposed Business Rules (REVIEWED)"]
        R1["Fixed-First Pricing Structure (85% Fixed)"]
        R2["GST-Inclusive Display with Checkout Breakdown"]
        R3["Standard 30/45 Min Consecutive Booking Buffers"]
        R4["30-Min Granularity for Hourly Overtime"]
        R5["Data-Driven Popularity Algorithm (Rolling 30-Day)"]
    end
    subgraph S3["3. Final Catalogue Recommendations (READY)"]
        C1["20 Total Discrete Services"]
        C2["Candidate Wall Care Services Resolved"]
        C3["Master Scope, Inclusions, and Exclusions"]
        C4["Worker Skill & Document Prerequisites"]
    end
    subgraph S4["4. Decisions Awaiting Approval (GATEWAY)"]
        A1["Approved Production Base Prices (INR)"]
        A2["Formal GST Rate & SAC Approval (CA Review)"]
        A3["Cancellation Penalty Fee Values (INR / %)"]
        A4["Pilot Launch Geographic Postal Codes"]
    end
```

---

## 3. Section-by-Section Sign-off Status

### 3.1 Product Direction Approved (CONFIRMED)
- [x] **Product Scope:** Option A – Broad Home Services Marketplace (Household assistance, cleaning, plumbing, electrical, appliance care, carpentry, painting).
- [x] **Category Count & Structure:** Exactly 6 categories (`cleaning`, `plumbing`, `electrical`, `appliance-repair`, `carpentry`, `painting`).
- [x] **No Multi-Service Cart in MVP:** Exactly 1 service per booking, matching existing `bookings.service_id` schema.
- [x] **No Quotation Workflow in MVP:** All open-ended quotation or multi-stage estimation workflows deferred to Post-MVP.

---

### 3.2 Proposed Business Rules (ENGINEERING COMPLETE)
- [x] **Pricing Models:**
  - 17 services assigned `FIXED` pricing.
  - 3 services assigned `HOURLY` pricing (*Hourly Housekeeper Assistant*, *General Rewiring*, *Furniture Assembly*).
  - 0 services assigned `UNIT_BASED` in MVP.
- [x] **Customer Price Display:**
  - Prominent GST-inclusive total payable on mobile listing cards.
  - Transparent itemized breakdown on checkout order summary and tax invoice.
- [x] **Backend Tax Calculation Authority:**
  - Tax computation executed strictly in `apps/api` during booking quotation and permanently stored in immutable snapshot columns (`base_price`, `tax_amount`, `discount_amount`, `total_amount`).
- [x] **Duration Buffers:**
  - 30-minute standard buffer between consecutive bookings for trade workers.
  - 45-minute buffer for heavy cleaning or accent wall painting.
- [x] **Popular Services Algorithm:**
  - Aggregated from actual completed bookings (`status = 'completed'`) within rolling 30 days.
  - Minimum 5 bookings threshold.
  - Graceful fallback to category `display_order` without fabricated ratings.

---

### 3.3 Final Catalogue Recommendations (READY FOR SEEDING)
- [x] **Total Services:** Exactly 20 services defined with slugs, titles, scopes, inclusions, and exclusions.
- [x] **Category 1 (Cleaning & Housekeeping):** 4 Services (`full-home-deep-cleaning`, `bathroom-deep-clean`, `kitchen-degreasing`, `hourly-housekeeper-assistant`).
- [x] **Category 2 (Plumbing Solutions):** 4 Services (`tap-mixer-replacement`, `drain-sink-unclogging`, `flush-tank-repair`, `plumbing-inspection`).
- [x] **Category 3 (Electrical & Wiring):** 4 Services (`ceiling-fan-fitting`, `switch-socket-replacement`, `mcb-fuse-diagnosis`, `general-rewiring`).
- [x] **Category 4 (Appliance Care & Repair):** 3 Services (`split-ac-jet-service`, `washing-machine-diagnosis`, `refrigerator-inspection`).
- [x] **Category 5 (Carpentry & Furniture):** 3 Services (`door-lock-fitting`, `hinge-drawer-repair`, `furniture-assembly`).
- [x] **Category 6 (Home Painting & Wall Care):** 2 Services (`single-room-accent-wall`, `water-seepage-inspection-patch`).
- [x] **Candidate Resolution:** Evaluated and resolved both candidate wall care services without silent omission; both standardized to fixed scope.
- [x] **Worker Skill Governance:** Document verification and trade certifications specified for each trade domain.

---

### 3.4 Decisions Awaiting Stakeholder Sign-off (MANDATORY APPROVAL GATE)

Before proceeding to database seeding or API development in future stages, the following four items require explicit approval:

| # | Pending Decision | Options / Recommended Default | Stakeholder Sign-off Required |
|:---:|---|---|:---:|
| **DEC-01** | **Production Base Prices (INR)** | Stakeholder to supply or approve production price figures for all 20 services. Placeholder rates are currently held in docs. | **[ ] PENDING** |
| **DEC-02** | **Taxation Policy & GST Rates** | Recommended: Standard 18.00% GST with prominent inclusive price display. Requires formal sign-off from CA / tax advisor. | **[ ] PENDING** |
| **DEC-03** | **Cancellation Fee Structure** | Proposed: Free cancellation up to 2.0 hrs before start; ₹100 flat fee (or 20%) within 2.0 hrs; 100% min fee on customer no-show. | **[ ] PENDING** |
| **DEC-04** | **Initial Geographic Pilot Boundaries** | Selected Pilot City: Chennai, Tamil Nadu, India. Proposed pilot PIN codes: `600004, 600005, 600006, 600008, 600010, 600014, 600017, 600018, 600020, 600028, 600030, 600034` (Operational verification pending). | **[ ] PENDING VERIFICATION** |

---

## 4. Scope Compliance Verification

The following scope boundaries were strictly adhered to during Stage 8.4.2:
- [x] No MySQL database records were inserted.
- [x] No pricing records were seeded.
- [x] No Prisma schema alterations or migrations were created.
- [x] No backend API endpoints were implemented.
- [x] No Admin Dashboard features were implemented.
- [x] No Mobile application screens were modified.
- [x] No production prices were fabricated.
- [x] Execution halted at Stage 8.4.2 approval gate.

---

## 5. Next Steps Upon Stakeholder Sign-off

Upon receiving explicit approval of the four pending decisions:
1. Populate production INR base prices into `SERVICE_PRICING_POLICY.md`.
2. Construct deterministic Prisma seed script in `apps/api/prisma/seed.ts` (Stage 8.4.3 preparation).
3. Implement and test public catalog REST endpoints in `apps/api`.
