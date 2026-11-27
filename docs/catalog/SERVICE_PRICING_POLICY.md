# House Boy — Service Pricing Policy & Taxation Standards (Stage 8.4.2)

**Document Version:** 2.0.0  
**Date:** November 24, 2026  
**Status:** PROPOSED BUSINESS POLICY (Awaiting Stakeholder Rate Approval)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary

This document governs the commercial pricing architecture, billing models, material cost treatment, taxation computation, and customer-facing price display rules for the House Boy Service Catalogue across `apps/api`, `apps/mobile`, and `apps/admin`.

### 1.1 Core Principles
1. **Predictability First:** 85% of MVP offerings use standardized `FIXED` pricing, eliminating on-site price haggling and fostering high consumer trust.
2. **Controlled Flexibility:** Multi-task or variable work uses strictly bounded `HOURLY` models with clear minimum billable thresholds.
3. **No Unapproved Quotations:** Quotation-based and complex unit-based pricing models are **deferred** from MVP until an administrative and worker quotation workflow is formally architected and approved.
4. **Authoritative Backend Pricing:** Client applications never calculate prices or tax totals; the backend API (`apps/api`) is the sole financial authority.
5. **No Fabricated Production Prices:** Numerical base rates are strictly marked as **Pending Business Approval**.

---

## 2. Pricing Models Evaluation & Rules

The database schema (`apps/api/prisma/schema.prisma`) supports three pricing model enums in `service_pricing.pricing_model`:

```prisma
enum PricingModel {
  fixed
  hourly
  unit_based
}
```

### 2.1 Model Definitions & Applicability Rules

```mermaid
flowchart TD
    TaskCheck{"Is job scope pre-defined and standardized?"}
    TaskCheck -- Yes --> Fixed["FIXED Pricing\n(Predictable job fee)"]
    TaskCheck -- No --> VariableCheck{"Is work general assistance or multi-task labor?"}
    VariableCheck -- Yes --> Hourly["HOURLY Pricing\n(Minimum 60 min block)"]
    VariableCheck -- No --> Deferred["UNIT_BASED / Quotation\n(DEFERRED from MVP)"]
```

#### 1. FIXED Pricing (`fixed`)
- **Definition:** A predetermined, fixed monetary fee for a well-defined job scope.
- **Application:** Applied to standardized repair, installation, and deep cleaning tasks (e.g., Tap Replacement, Ceiling Fan Fitting, Split AC Jet Service, Single Room Accent Wall Painting).
- **Billing Rule:** Customer is charged the base price plus applicable taxes regardless of whether the technician finishes slightly earlier or later than the estimated duration.
- **Scope Expansion Rule:** If the customer requests additional distinct work on site (e.g., a third switch replacement when only two were booked), the worker cannot unilaterally modify the booking amount; an additional booking or approved add-on must be created.

#### 2. HOURLY Pricing (`hourly`)
- **Definition:** Rate charged per elapsed hour of labor, governed by an enforced minimum billable block (`minimum_duration_minutes`).
- **Application:** Applied exclusively to flexible domestic assistance or complex multi-point trade labor:
  - *Hourly Housekeeper Assistant*
  - *General Rewiring*
  - *Furniture Assembly*
- **Billing Rule:**
  $$\text{Billable Duration} = \max(\text{Minimum Duration}, \text{Actual Elapsed Duration})$$
- **Extension Rule:** Time beyond the minimum duration is calculated in 30-minute billable increments (subject to customer approval on mobile app before overtime begins).

#### 3. UNIT_BASED Pricing (`unit_based`)
- **MVP Status:** **DEFERRED FROM MVP LAUNCH**.
- **Rationale:** Unit-based pricing (e.g., per sq. ft. of wall plastering, per meter of underground piping) requires on-site measurement, mutual digital sign-off, dynamic quotation generation, and multi-stage payment adjustments. Because the MVP database schema contains no `quotations` or `booking_adjustments` entities, activating unit-based pricing in MVP would introduce severe billing ambiguity and dispute risks.

---

## 3. Master Service Pricing Specification Table

The following master table specifies the pricing model, billable rules, material cost attribution, and inspection requirement for all 20 catalogue services.

> [!IMPORTANT]
> **Rate Status:** In accordance with Stage 8.4.2 restrictions, all base prices are explicitly marked as **Pending Business Approval**. Numerical figures will be supplied by business management prior to database seeding.

| # | Service Name | Unique Slug | Pricing Model | Base Price | Min. Billable Amount | Est. Duration | Min. Duration | Materials Policy | Diagnostic Inspection |
|:---:|---|---|:---:|:---:|:---:|:---:|:---:|---|:---:|
| 1 | **Full Home Deep Cleaning** | `full-home-deep-cleaning` | `FIXED` | *Pending Approval* | 100% of Base Price | 240 min | 180 min | Included (Chemicals & Tools) | Not Required |
| 2 | **Bathroom Deep Clean** | `bathroom-deep-clean` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 60 min | Included (Sanitizers & Descalers) | Not Required |
| 3 | **Kitchen Degreasing** | `kitchen-degreasing` | `FIXED` | *Pending Approval* | 100% of Base Price | 120 min | 90 min | Included (Food-safe Degreasers) | Not Required |
| 4 | **Hourly Housekeeper Assistant** | `hourly-housekeeper-assistant` | `HOURLY` | *Pending Approval* | 1 Hour Base Rate | 120 min | 60 min | Customer Provided Consumables | Not Required |
| 5 | **Tap & Mixer Replacement** | `tap-mixer-replacement` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Separately Charged / Customer Provided | Not Required |
| 6 | **Drain & Sink Unclogging** | `drain-sink-unclogging` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 45 min | Consumables Included; Replacement Pipes Extra | Not Required |
| 7 | **Flush Tank Repair** | `flush-tank-repair` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 45 min | Minor Seals Included; Siphon Parts Extra | Not Required |
| 8 | **Plumbing Inspection** | `plumbing-inspection` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Not Applicable (Diagnostic Only) | **Diagnostic Visit** |
| 9 | **Ceiling Fan Fitting** | `ceiling-fan-fitting` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Labor Only; Fan & Hook Customer Provided | Not Required |
| 10 | **Switch & Socket Replacement** | `switch-socket-replacement` | `FIXED` | *Pending Approval* | 100% of Base Price | 30 min | 30 min | Labor for up to 2 pts; Plates Charged Extra | Not Required |
| 11 | **MCB Fuse Diagnosis** | `mcb-fuse-diagnosis` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 45 min | Diagnostic & 1 MCB Labor; Hardware Extra | Not Required |
| 12 | **General Rewiring** | `general-rewiring` | `HOURLY` | *Pending Approval* | 1 Hour Base Rate | 120 min | 60 min | Labor Only; Wires & Conduits Charged Extra | Not Required |
| 13 | **Split AC Jet Service** | `split-ac-jet-service` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 45 min | Included (Jet Kit & Cleaning Agents) | Not Required |
| 14 | **Washing Machine Diagnosis** | `washing-machine-diagnosis` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Diagnostic Only; Spare Parts Quoted Post-Check | **Diagnostic Visit** |
| 15 | **Refrigerator Inspection** | `refrigerator-inspection` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Diagnostic Only; Gas & Parts Quoted Post-Check | **Diagnostic Visit** |
| 16 | **Door Lock Fitting** | `door-lock-fitting` | `FIXED` | *Pending Approval* | 100% of Base Price | 60 min | 45 min | Labor & Screws Included; Lock Body Extra | Not Required |
| 17 | **Hinge & Drawer Repair** | `hinge-drawer-repair` | `FIXED` | *Pending Approval* | 100% of Base Price | 45 min | 30 min | Labor & Plugs Included; Hardware Extra | Not Required |
| 18 | **Furniture Assembly** | `furniture-assembly` | `HOURLY` | *Pending Approval* | 1 Hour Base Rate | 120 min | 60 min | Labor & Tools Included; Kit Customer Provided | Not Required |
| 19 | **Single Room Accent Wall Painting** | `single-room-accent-wall` | `FIXED` | *Pending Approval* | 100% of Base Price | 180 min | 120 min | Labor & Masking Tape; Paint Customer Provided | Not Required |
| 20 | **Water Seepage Inspection & Minor Patch** | `water-seepage-inspection-patch` | `FIXED` | *Pending Approval* | 100% of Base Price | 120 min | 60 min | Waterproof Primer & Putty Included (up to 10 sq ft) | **Diagnostic + Patch** |

---

## 4. Materials and Spare Parts Policy

A frequent friction point in home services is dispute over the cost of physical materials (e.g., tap replacements, electrical wires, circuit breakers, wood screws, paint cans).

### 4.1 Categorization of Materials
1. **Consumables Included in Service Fee:**
   - Teflon tape, standard screws, rawl plugs, cleaning chemicals, degreasing agents, masking tape, sandpaper, and minor patch putty.
   - Workers must arrive equipped with these standard consumables; customers are never billed extra for basic adhesives or standard screws.
2. **Customer-Provided Core Equipment / Fixtures:**
   - Taps, sanitary mixers, ceiling fans, modular switches, paint cans, flat-pack furniture kits, and new door locks.
   - Customers may procure their preferred brand and aesthetic design in advance.
3. **Technician-Procured Replacement Parts (On-Demand):**
   - If a customer requests the technician to procure a necessary spare part (e.g., a specific brass nipple, a 16A MCB, or a toilet siphon washer):
     - The technician must display the retail MRP and physical merchant receipt to the customer.
     - The customer must provide in-app or SMS confirmation before procurement.
     - Cash handling is discouraged; future iterations will support in-app material invoice addons.

---

## 5. Taxation & GST Display Architecture

> [!WARNING]
> **Legal & Tax Disclaimer:** The taxation structures described below reflect software engineering standards and system architectural capabilities. **They do not constitute formal legal or tax advisory.** Tax rates, GST exemptions, composition schemes, and reverse charge mechanisms must be formally validated by a certified Chartered Accountant (CA) or tax legal counsel prior to commercial launch.

### 5.1 Pricing Display Recommendation: Inclusive vs. Exclusive

```mermaid
flowchart LR
    Catalog["Mobile Service Card"] --> DisplayInc["Prominent GST-Inclusive Total\n(e.g., ₹589 Total Payable)"]
    DisplayInc --> SubText["Secondary Sub-text\n(₹499 Base + ₹90 GST)"]
    SubText --> Checkout["Checkout Summary\nTransparent Breakdown"]
```

#### Recommendation: GST-Inclusive Prominent Display with Itemized Breakdown
In the Indian consumer home services ecosystem, displaying tax-exclusive prices on product listing cards frequently leads to checkout friction, cart abandonment, and customer dissatisfaction due to surprise charges on the final screen.

**Proposed UI/UX Standard for House Boy:**
1. **Catalog Cards & Service Detail Screen:** Display the **All-Inclusive Final Estimated Price** prominently (e.g., `₹589 (Incl. of all taxes)`).
2. **Checkout Order Summary:** Render an itemized transparent breakdown:
   - Base Service Fee: `₹499.00`
   - Applicable GST (18.00%): `₹89.82`
   - Platform Convenience Fee (if applicable): `₹0.00`
   - **Total Payable Amount:** `₹588.82`
3. **Formal Tax Invoice:** Issued upon booking completion, explicitly enumerating CGST (9%) and SGST (9%) or IGST (18%) alongside the platform's GSTIN and SAC code (Service Accounting Code).

### 5.2 Taxation Computation Engine in Backend (`apps/api`)

Tax calculation is strictly executed by the backend API and never delegated to or accepted from client apps:

```typescript
// Backend Business Logic in apps/api
export interface PricingCalculationResult {
  basePrice: Prisma.Decimal;
  taxRatePercent: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  currency: string;
}

export function computeBookingPricing(
  activeRateCard: ServicePricing,
  appliedPromoDiscount: Prisma.Decimal = new Prisma.Decimal(0)
): PricingCalculationResult {
  const base = activeRateCard.basePrice;
  const taxRate = activeRateCard.taxRatePercent; // e.g. 18.00
  
  // Tax computed on net base price after discount
  const taxableBase = Prisma.Decimal.max(0, base.minus(appliedPromoDiscount));
  const tax = taxableBase.mul(taxRate).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const total = taxableBase.plus(tax).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    basePrice: base,
    taxRatePercent: taxRate,
    taxAmount: tax,
    discountAmount: appliedPromoDiscount,
    totalAmount: total,
    currency: activeRateCard.currency
  };
}
```

### 5.3 Point-in-Time Snapshot Storage in `bookings`

To ensure compliance with Indian accounting standards and prevent historical accounting changes when platform rate cards change:
- `service_pricing` stores current and scheduled rate cards.
- The `bookings` table stores immutable snapshot values:
  - `pricing_model`: Enum snapshot (`fixed`, `hourly`, `unit_based`)
  - `base_price`: Exact base amount charged (`DECIMAL(12,2)`)
  - `tax_amount`: Exact tax calculated at checkout (`DECIMAL(12,2)`)
  - `discount_amount`: Promo code or loyalty deduction (`DECIMAL(12,2)`)
  - `total_amount`: Final payable (`base_price - discount_amount + tax_amount`)
  - `currency`: ISO code (defaults to `"INR"`)

If an administrator subsequently updates `service_pricing.base_price` from ₹499 to ₹599, all completed, active, and pending bookings retain their original locked pricing snapshot.

---

## 6. Document Sign-off Checklist

- [x] Clear definition and distinction of FIXED vs HOURLY vs UNIT_BASED pricing.
- [x] Unit-based quotation model explicitly deferred from MVP with business justification.
- [x] 20 Services audited with assigned pricing models, durations, materials policy, and inspection flags.
- [x] Base prices strictly designated as **Pending Business Approval** (no fabricated production rates).
- [x] GST display policy recommended (Inclusive display with itemized checkout breakdown).
- [x] Tax calculation confirmed as authoritative in backend (`apps/api`).
- [x] Snapshot immutability documented against `schema.prisma`.
- [ ] Final production INR rate card awaiting stakeholder approval.
- [ ] Formal GST tax rate and SAC categorization awaiting Chartered Accountant / Tax Advisor sign-off.
