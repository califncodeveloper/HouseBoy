# House Boy — Service Catalogue Specification (Stage 8.4.2)

**Document Version:** 2.0.0  
**Date:** November 24, 2026  
**Status:** FINAL CATALOGUE PROPOSAL (Awaiting Stakeholder Pricing & Policy Sign-off)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  
**Product Direction Approved:** Option A — Broad Home Services Marketplace  

---

## 1. Executive Summary & Product Scope

Following the formal approval of **Option A (Broad Home Services Marketplace)**, House Boy provides urban households with a single, dependable platform for routine domestic assistance, technical home maintenance, and essential repair services.

This document establishes the canonical **Stage 8.4.2 Service Catalogue**, defining:
1. The 6 approved service categories, their slugs, descriptions, display ordering, and brand asset guidelines.
2. The 20 approved launch services (incorporating the initial 18 services and resolving the 2 candidate wall care & painting services).
3. Detailed scopes of work, customer inclusions, customer exclusions, and safety/preparation prerequisites for every service.
4. Strict architectural alignment with the existing MySQL/Prisma schema (`apps/api/prisma/schema.prisma`) and the mobile design system (`apps/mobile`).

### 1.1 Governance Status & Clear Distinctions

In strict compliance with project governance:
- **Product Direction Approved:** Broad Home Services Marketplace covering cleaning, plumbing, electrical, appliances, carpentry, and painting.
- **Proposed Business Rules:** Standardized durations, fixed-first pricing models, and skill-gated dispatch.
- **Final Catalogue Recommendations:** 20 granular, discrete home service offerings with explicit boundaries.
- **Decisions Awaiting User Approval:** Production numeric base prices (in INR), cancellation penalty schedules, and geographic rollout zones.

---

## 2. Service Category Structure (Approved Starting Catalogue)

The catalogue organizes all consumer home services into six foundational categories. Each category maps 1:1 to the `service_categories` table in MySQL.

```mermaid
flowchart TD
    HB["House Boy Home Services Catalogue"]
    HB --> C1["1. Cleaning & Housekeeping (cleaning)"]
    HB --> C2["2. Plumbing Solutions (plumbing)"]
    HB --> C3["3. Electrical & Wiring (electrical)"]
    HB --> C4["4. Appliance Care & Repair (appliance-repair)"]
    HB --> C5["5. Carpentry & Furniture (carpentry)"]
    HB --> C6["6. Home Painting & Wall Care (painting)"]
```

### 2.1 Category Master Table

| Display Order | Category Name | Unique Slug | Short Description | UI Accent & Icon Guidelines | Status |
|:---:|---|---|---|---|:---:|
| **1** | **Cleaning & Housekeeping** | `cleaning` | Comprehensive residential cleaning, kitchen degreasing, bathroom disinfection, and general domestic upkeep. | Primary Royal Blue (`#1746A2`). Broom / sparkle icon. High visual priority on customer home tab. | Approved Direction |
| **2** | **Plumbing Solutions** | `plumbing` | Fixture repair, drain unclogging, sanitary fittings maintenance, and water supply diagnostics. | Sky / Deep Cyan (`#0284C7`). Pipe wrench / tap icon. Instant search and quick-book prominent. | Approved Direction |
| **3** | **Electrical & Wiring** | `electrical` | Fan mounting, switchboard repair, MCB troubleshooting, and residential wiring solutions. | Amber / Electric Blue (`#D97706`). Bolt / socket icon. Safety warning banner integrated in UI. | Approved Direction |
| **4** | **Appliance Care & Repair** | `appliance-repair` | Deep jet service, diagnostic inspection, and preventive maintenance for primary home appliances. | Teal / Cyan (`#0D9488`). AC / appliance icon. Brand-specific diagnostic guidance on booking. | Approved Direction |
| **5** | **Carpentry & Furniture** | `carpentry` | Door lock installation, hinge and drawer realignment, woodwork repairs, and flat-pack furniture assembly. | Warm Brown / Ochre (`#B45309`). Wood plane / hammer icon. Clear tool-readiness indicator. | Approved Direction |
| **6** | **Home Painting & Wall Care** | `painting` | Interior accent wall painting, moisture inspection, and localized plaster/seepage patch treatment. | Indigo / Violet (`#4F46E5`). Paint roller / wall icon. Surface readiness inspection notes displayed. | Approved Direction |

---

## 3. Resolution of Proposed Catalogue & Candidate Services

### 3.1 Initial Proposal vs. Final Catalogue Resolution

The initial Stage 8.4.1 proposal outlined 18 foundational services across Categories 1 to 5, with 2 additional candidate services under Category 6 (**Water Seepage & Patch Repair** and **Single Room Accent Wall Painting**).

To guarantee complete transparency without silent omission or architectural mismatch:

1. **Candidate Service: Single Room Accent Wall Painting**
   - **Evaluation:** High consumer demand in urban rentals and refreshed apartments. Can be standardized cleanly without an on-site quotation engine by defining a fixed dimensional threshold (up to 120 sq. ft.) and standardized 2-coat emulsion scope.
   - **Resolution:** **APPROVED FOR MVP** as Service #19 under Category 6 (`painting`). Pricing model is `FIXED`.

2. **Candidate Service: Water Seepage & Patch Repair**
   - **Evaluation:** Full-scale exterior/interior building seepage rehabilitation requires structural engineering inspections, moisture mapping, and variable contractor quotations. The MVP database schema (`apps/api/prisma/schema.prisma`) explicitly lacks a quotation/multi-stage estimate workflow. However, minor localized water seepage patches (blistered paint, efflorescence up to 10 sq. ft.) represent a frequent household emergency.
   - **Resolution:** **APPROVED AS STANDARDIZED SCOPE FOR MVP** as Service #20 under Category 6 (`painting`), designated as **Water Seepage Inspection & Minor Patch**. Scope is strictly capped at a diagnostic moisture assessment and a minor patch up to 10 sq. ft. Full-house structural seepage waterproofing is explicitly **DEFERRED** to Post-MVP pending an approved multi-stage quotation engine.

### 3.2 Catalogue Summary Count
- **Total Categories:** 6
- **Total Final Services:** 20 (Category 1: 4, Category 2: 4, Category 3: 4, Category 4: 3, Category 5: 3, Category 6: 2)
- **Pricing Model Distribution:** 17 Fixed-price services, 3 Hourly services, 0 Unit-based/Quotation services in MVP.

---

## 4. Master Specification of Final 20 Services

```mermaid
classDiagram
    class ServiceCategory {
      +String id
      +String slug
      +String name
      +Int displayOrder
    }
    class Service {
      +String id
      +String categoryId
      +String slug
      +String name
      +String shortDescription
      +Int estimatedDurationMinutes
      +Int minimumDurationMinutes
      +PricingModel pricingModel
    }
    ServiceCategory "1" --> "*" Service : contains
```

### 4.1 Category 1: Cleaning & Housekeeping (`cleaning`)

#### Service 01: Full Home Deep Cleaning
- **Slug:** `full-home-deep-cleaning`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 240 minutes (4.0 hours)
- **Minimum Billable Duration:** 180 minutes (3.0 hours)
- **Short Description:** Thorough mechanized floor scrubbing, dusting, balcony wash, window glass cleaning, and cobweb removal.
- **Detailed Scope of Work:**
  - Complete dry and wet vacuuming of living rooms, bedrooms, and common corridors.
  - Mechanized single-disc machine or heavy-duty manual scrubbing of tile/marble floors.
  - Balcony floor wash and railing wipe-down.
  - High-reach cobweb extraction and ceiling fan blade dry wipe.
  - Exterior cabinet wipedown, door frame dusting, and window glass streak-free cleaning.
- **Inclusions:** Specialized cleaning solutions, micro-fiber dusters, vacuum cleaner, wiper tools, and floor scrubbing equipment.
- **Exclusions:** Interior kitchen cabinet degreasing (available as dedicated addon/service), wall wash, heavy furniture lifting exceeding 25 kg, exterior facade glass cleaning.
- **Customer Prerequisites:** Running electricity and continuous water supply must be accessible. Valuables, jewelry, and delicate items must be secured prior to arrival.

#### Service 02: Bathroom Deep Clean
- **Slug:** `bathroom-deep-clean`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 60 minutes (1.0 hour)
- **Short Description:** Specialized hard-water stain removal, tile descaling, WC sanitization, and chrome fitting buffing.
- **Detailed Scope of Work:**
  - Acid-free descaling of wall tiles and shower glass partitions.
  - Heavy-duty bowl disinfection and rim descaling of Western/Indian toilets.
  - Buffing and limescale removal from chrome taps, showers, and faucets.
  - Mirror cleaning, drain trap hair extraction, and exhaust fan blade wipedown.
- **Inclusions:** Disinfectants, descaling agents, scrubbing pads, and chrome buffing solutions.
- **Exclusions:** Grout replacement, cracked tile repair, false ceiling cleaning.
- **Customer Prerequisites:** Clear personal toiletries and cosmetic bottles from countertops and ledges.

#### Service 03: Kitchen Degreasing
- **Slug:** `kitchen-degreasing`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 120 minutes (2.0 hours)
- **Minimum Billable Duration:** 90 minutes (1.5 hours)
- **Short Description:** Oil-stain removal, chimney surface degreasing, countertop sanitization, and exterior cabinet scrub.
- **Detailed Scope of Work:**
  - Degreasing of cooktop, burner surrounds, and back-splash tiles.
  - Outer surface degreasing and baffle-filter wash of electric kitchen chimney.
  - Sink descaling, tap buffing, and countertop sanitization.
  - Wiping and degreasing of exterior cabinet surfaces, handles, and kitchen window sills.
- **Inclusions:** Industrial-grade food-safe degreasers, scrub sponges, and micro-fiber cloths.
- **Exclusions:** Interior cabinet shelf cleaning (unless emptied completely by customer), chimney motor internal dismantling, duct pipe replacement.
- **Customer Prerequisites:** Countertops must be cleared of raw food items, spices, and cutlery.

#### Service 04: Hourly Housekeeper Assistant
- **Slug:** `hourly-housekeeper-assistant`
- **Pricing Model:** `HOURLY` (Rate per hour pending business approval)
- **Estimated Duration:** 120 minutes (2.0 hours)
- **Minimum Billable Duration:** 60 minutes (1.0 hour)
- **Short Description:** Flexible residential domestic help for sweeping, mopping, utensil washing, and household organization.
- **Detailed Scope of Work:**
  - Ad-hoc household tasks specified directly by the customer on arrival.
  - Brooming and mopping floors, washing kitchen utensils and dishware.
  - Folding laundered clothes, changing bed linens, and tidying general living areas.
  - Vegetable cutting and food preparation assistance (strictly non-cooking).
- **Inclusions:** Manual domestic labor as directed by the customer within the booked duration.
- **Exclusions:** Deep chemical cleaning, high-ladder climbing, heavy luggage transport, childcare or elder care nursing.
- **Customer Prerequisites:** Customer supplies household consumables (brooms, mops, dishwashing soap, cleaning cloths, trash bags).

---

### 4.2 Category 2: Plumbing Solutions (`plumbing`)

#### Service 05: Tap & Mixer Replacement
- **Slug:** `tap-mixer-replacement`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Professional installation or replacement of bib taps, pillar taps, sink mixers, or shower mixers.
- **Detailed Scope of Work:**
  - Isolation of water inlet control valve.
  - Dismantling damaged tap or wall mixer unit without damaging wall tile threads.
  - Application of high-grade PTFE Teflon thread seal tape.
  - Mounting and tightening new tap/mixer fixture; alignment and leak pressure testing.
- **Inclusions:** Service labor, thread sealant, wrench tooling.
- **Exclusions:** New tap, mixer unit, extension nipples, and flexible connector pipes (customer provided or billed at retail MRP with customer agreement).
- **Customer Prerequisites:** Access to the bathroom/flat main water shut-off valve.

#### Service 06: Drain & Sink Unclogging
- **Slug:** `drain-sink-unclogging`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 45 minutes (0.75 hours)
- **Short Description:** Clearing blocked kitchen sinks, bathroom washbasins, or bathroom floor traps using specialized tools.
- **Detailed Scope of Work:**
  - Bottle trap dismantling, sediment clearing, and gasket inspection.
  - Insertion of mechanical drain snake cable to clear localized pipe obstructions.
  - Flushing line with warm water/drain cleaner and testing high-volume drainage flow.
  - Re-assembling trap assembly and checking for post-clearance joint leaks.
- **Inclusions:** Labor, plumbing wrenches, drain snake equipment, non-corrosive chemical drain opener.
- **Exclusions:** Underground main sewer line excavation, external building riser blockages, replacement of fractured PVC pipes.
- **Customer Prerequisites:** Clear under-sink storage to allow unobstructed physical access.

#### Service 07: Flush Tank Repair
- **Slug:** `flush-tank-repair`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 45 minutes (0.75 hours)
- **Short Description:** Troubleshooting continuous water leakage, broken handles, or faulty siphon valves in toilet cisterns.
- **Detailed Scope of Work:**
  - Cistern lid removal and mechanical diagnostic of inlet ball-cock and outlet flush valve.
  - Replacement of damaged siphon washer, flapper valve, or ball-valve linkage.
  - Calibration of float mechanism to prevent overflow into the overflow pipe.
  - Verification of refill cycle and leak-free shut-off.
- **Inclusions:** Diagnostic and repair labor, minor adjustment seals.
- **Exclusions:** Replacement siphon kit, inlet valve body, or push-button mechanism (billed at actual retail cost if replacement is required).
- **Customer Prerequisites:** Cistern angle stop-cock must be accessible.

#### Service 08: Plumbing Inspection
- **Slug:** `plumbing-inspection`
- **Pricing Model:** `FIXED` (Diagnostic visit rate pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Comprehensive diagnostic visit for mysterious leaks, low water pressure, or pre-renovation assessment.
- **Detailed Scope of Work:**
  - Systematic visual and pressure check of visible piping joints, valves, and water meters.
  - Diagnosis of overhead water tank float valve, pressure pump anomalies, or concealed seepage origins.
  - Written verbal and itemized diagnosis with recommendations for corrective works.
- **Inclusions:** Professional diagnostic labor and leak assessment.
- **Exclusions:** Execution of major repairs or piping replacements (must be booked as independent discrete services).
- **Customer Prerequisites:** Access to water meter, overhead tank, or shaft duct where safe.

---

### 4.3 Category 3: Electrical & Wiring (`electrical`)

#### Service 09: Ceiling Fan Fitting
- **Slug:** `ceiling-fan-fitting`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Safe assembly, ceiling hook mounting, electrical connection, and speed regulator balancing.
- **Detailed Scope of Work:**
  - Assembly of fan blades, motor housing, and downrod.
  - Attachment to ceiling hook with heavy-duty split pin and safety locknut.
  - Phase, neutral, and earth wiring connection to ceiling rose.
  - Speed calibration with wall regulator and blade balancing to eliminate wobble.
- **Inclusions:** Assembly and mounting labor, basic wire nuts/electrical insulation tape.
- **Exclusions:** Ceiling fan unit, decorative downrod, ceiling anchor bolt drilling into raw concrete (if no hook exists), step ladder.
- **Customer Prerequisites:** Ceiling hook and electrical point must be pre-installed; fan unit and step ladder available on site.

#### Service 10: Switch & Socket Replacement
- **Slug:** `switch-socket-replacement`
- **Pricing Model:** `FIXED` (Rate covers up to 2 points; pending business approval)
- **Estimated Duration:** 30 minutes (0.5 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Safe disconnection and replacement of up to 2 damaged or sparking modular/non-modular switches or sockets.
- **Detailed Scope of Work:**
  - Circuit isolation at the sub-distribution board.
  - Removal of switchboard faceplate, testing for zero live current with multimeter/neon tester.
  - Replacement of up to 2 defective switch or 5A/15A socket modules.
  - Terminal screw tightening, earthing verification, and faceplate refitting.
- **Inclusions:** Labor, testing, terminal insulation.
- **Exclusions:** New modular switch/socket hardware plates (customer provided or billed at retail MRP). Additional points beyond 2 are billed as incremental addons.
- **Customer Prerequisites:** Main MCB distribution board must be accessible for power shut-off.

#### Service 11: MCB Fuse Diagnosis
- **Slug:** `mcb-fuse-diagnosis`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 45 minutes (0.75 hours)
- **Short Description:** Diagnostic troubleshooting of frequently tripping miniature circuit breakers, neutral faults, or short circuits.
- **Detailed Scope of Work:**
  - Distribution board inspection and load calculation across individual branch circuits.
  - Insulation resistance and continuity testing to locate short circuits or earth leakage.
  - Isolation of faulty branch circuit and labor for replacing 1 single-pole MCB.
- **Inclusions:** Diagnostic labor, circuit continuity testing, replacement labor for 1 standard MCB.
- **Exclusions:** Cost of new MCB/RCCB hardware unit, heavy line rewiring inside concealed wall conduits.
- **Customer Prerequisites:** Complete access to internal distribution board and meter box.

#### Service 12: General Rewiring
- **Slug:** `general-rewiring`
- **Pricing Model:** `HOURLY` (Rate per hour pending business approval)
- **Estimated Duration:** 120 minutes (2.0 hours)
- **Minimum Billable Duration:** 60 minutes (1.0 hour)
- **Short Description:** Flexible hourly electrical labor for pulling new wire conduits, multi-point installations, or chandelier mounting.
- **Detailed Scope of Work:**
  - Pulling single-core FRLS copper wires through existing PVC wall conduits.
  - Fixing external surface casing-capping strips.
  - Wiring multiple lighting fixtures, decorative pendant lights, or heavy appliances.
  - Structured troubleshooting of distributed electrical wiring across multiple rooms.
- **Inclusions:** Skilled certified electrician labor, wire stripper, crimping, and test tooling.
- **Exclusions:** Copper wires, casing-capping channels, fixtures, conduit pipes (customer supplied or billed at retail cost).
- **Customer Prerequisites:** Materials must be available on-site or purchased prior to start.

---

### 4.4 Category 4: Appliance Care & Repair (`appliance-repair`)

#### Service 13: Split AC Jet Service
- **Slug:** `split-ac-jet-service`
- **Pricing Model:** `FIXED` (Rate per AC unit pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 45 minutes (0.75 hours)
- **Short Description:** High-pressure jet pump deep cleaning of indoor evaporator coil, blower wheel, drain tray, and outdoor condenser.
- **Detailed Scope of Work:**
  - Pre-service operational cooling and airflow temperature check.
  - Indoor unit front cover dismantling and installation of waterproof servicing jacket.
  - High-pressure water jet spray on cooling coil fins, blower fan, and water drain tray.
  - High-pressure outdoor condenser coil cleaning to remove dirt crust.
  - Filter sanitization, reassembly, and post-service temperature differential verification.
- **Inclusions:** Specialized high-pressure jet pump, waterproof service bag, coil cleaning solution, labor.
- **Exclusions:** Refrigerant gas recharge, PCB circuit board repair, capacitor replacement, copper pipe brazing.
- **Customer Prerequisites:** AC must be functional at time of arrival; continuous water and 15A electrical outlet available.

#### Service 14: Washing Machine Diagnosis
- **Slug:** `washing-machine-diagnosis`
- **Pricing Model:** `FIXED` (Diagnostic visit rate pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Expert fault diagnosis for front load or top load washing machines (spin issues, drainage failures, noise, PCB errors).
- **Detailed Scope of Work:**
  - Diagnostic scan of error codes on digital display.
  - Inspection of inlet solenoid valve, water pressure switch, and door latch interlock.
  - Inspection of drain pump motor, drive belt, drum bearings, and shock absorbers.
  - Written itemization of required spare parts and repair quote.
- **Inclusions:** Diagnostic inspection labor and comprehensive fault reporting.
- **Exclusions:** Cost of spare parts (e.g., drain pump, belt, PCB, inlet valve) and repair execution labor (quoted after diagnosis).
- **Customer Prerequisites:** Machine must be plugged into water and electrical connections.

#### Service 15: Refrigerator Inspection
- **Slug:** `refrigerator-inspection`
- **Pricing Model:** `FIXED` (Diagnostic visit rate pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Diagnostic check for cooling loss, continuous compressor hum, defrost timer failure, or gas leaks in single/double door fridges.
- **Detailed Scope of Work:**
  - Compressor start relay, OLP (overload protector), and capacitor testing.
  - Evaporator coil frost inspection and defrost thermostat / bi-metal sensor check.
  - Condenser fan and door gasket magnetic seal tightness verification.
  - Refrigerant system pressure check for cooling degradation.
- **Inclusions:** Diagnostic labor, electrical and refrigerant gauge testing.
- **Exclusions:** Refrigerant gas top-up/charging, compressor replacement, thermostat replacement parts.
- **Customer Prerequisites:** Refrigerator should have been plugged in for at least 2 hours prior to technician visit to assess thermal behavior.

---

### 4.5 Category 5: Carpentry & Furniture (`carpentry`)

#### Service 16: Door Lock Fitting
- **Slug:** `door-lock-fitting`
- **Pricing Model:** `FIXED` (Rate pending business approval)
- **Estimated Duration:** 60 minutes (1.0 hour)
- **Minimum Billable Duration:** 45 minutes (0.75 hours)
- **Short Description:** Professional chiseling, alignment, and installation of mortise handles, cylindrical locks, or deadbolts on wooden doors.
- **Detailed Scope of Work:**
  - Door edge marking and chiseling mortise slot to exact lock body dimensions.
  - Drilling spindle and keyhole/cylinder access holes through the door face.
  - Striker plate chiseling on the door frame with precise latch alignment.
  - Mounting lock body, cylinder, handle plates, and verifying smooth throw without binding.
- **Inclusions:** Skilled carpentry chiseling and installation labor, wood screws, adhesive.
- **Exclusions:** New lock hardware set (mortise handles, cylinder, keys) supplied by customer or billed extra.
- **Customer Prerequisites:** Hardware lock set must be on-site at the time of worker arrival.

#### Service 17: Hinge & Drawer Repair
- **Slug:** `hinge-drawer-repair`
- **Pricing Model:** `FIXED` (Rate covers up to 2 hinges or 1 drawer channel; pending business approval)
- **Estimated Duration:** 45 minutes (0.75 hours)
- **Minimum Billable Duration:** 30 minutes (0.5 hours)
- **Short Description:** Realignment of sagging cabinet doors, tightening loose hinge screw holes with wood dowels, or drawer channel repair.
- **Detailed Scope of Work:**
  - Inspection of hydraulic auto-close or butt hinges.
  - Filling stripped screw holes with hardwood plugs and high-strength wood adhesive.
  - Realignment of cabinet shutter gaps and vertical flushness.
  - Lubrication and leveling of telescopic drawer slides.
- **Inclusions:** Repair labor, hardwood plugs, adhesive, standard replacement wood screws.
- **Exclusions:** New soft-close hinges or telescopic drawer channels (charged extra at retail MRP if replacement is required).
- **Customer Prerequisites:** Empty cabinet/drawer contents prior to service.

#### Service 18: Furniture Assembly
- **Slug:** `furniture-assembly`
- **Pricing Model:** `HOURLY` (Rate per hour pending business approval)
- **Estimated Duration:** 120 minutes (2.0 hours)
- **Minimum Billable Duration:** 60 minutes (1.0 hour)
- **Short Description:** Flexible assembly of flat-pack modular furniture (beds, wardrobes, study desks, shoe racks) per manufacturer schematics.
- **Detailed Scope of Work:**
  - Unboxing flat-pack panels and hardware inventory check against manufacturer manual.
  - Precision cam-lock, dowel, and screw assembly of carcass and interior shelves.
  - Shutter hinge mounting, drawer insertion, and back-panel tacking.
  - Leveling on floor and safety wall-anchor fastening.
- **Inclusions:** Professional carpenter labor, cordless driver, hex keys, level, rubber mallet.
- **Exclusions:** Unpacking heavy packaging disposal outside residential premises, structural woodwork modifications.
- **Customer Prerequisites:** Unopened furniture package and assembly manual must be present in the designated assembly room.

---

### 4.6 Category 6: Home Painting & Wall Care (`painting`)

#### Service 19: Single Room Accent Wall Painting
- **Slug:** `single-room-accent-wall`
- **Pricing Model:** `FIXED` (Rate covering up to 120 sq. ft. wall; pending business approval)
- **Estimated Duration:** 180 minutes (3.0 hours)
- **Minimum Billable Duration:** 120 minutes (2.0 hours)
- **Short Description:** Two coats of premium emulsion painting on a single feature/accent wall (up to 120 sq. ft.) with edge masking and floor protection.
- **Detailed Scope of Work:**
  - Floor drop-sheet laying and precision masking tape application on adjacent walls, ceiling, and baseboards.
  - Surface sanding, localized minor nail-hole putty touch-up.
  - Application of first coat of premium interior emulsion with roller.
  - Drying interval, surface touch-up, and application of uniform second finish coat.
  - Removal of masking tape, cleanup of paint splatters, and inspection.
- **Inclusions:** Painter labor, masking tape, protective drop sheets, roller/brush application tools.
- **Exclusions:** Paint material (customer supplies chosen brand/tint or purchases through House Boy catalogue addon), extensive plaster peeling, structural wall skim coating.
- **Customer Prerequisites:** Room wall cleared of paintings, wall hangings, and furniture moved 3 feet away from the accent wall.

#### Service 20: Water Seepage Inspection & Minor Patch
- **Slug:** `water-seepage-inspection-patch`
- **Pricing Model:** `FIXED` (Rate covering diagnosis + localized patch up to 10 sq. ft.; pending business approval)
- **Estimated Duration:** 120 minutes (2.0 hours)
- **Minimum Billable Duration:** 60 minutes (1.0 hour)
- **Short Description:** Diagnostic assessment of wall moisture origin plus scraping, waterproof barrier primer, and waterproof putty application on a minor patch (up to 10 sq. ft.).
- **Detailed Scope of Work:**
  - Moisture check and visual trace of adjacent plumbing or external wall sources.
  - Scraping blistered paint, loose plaster, and efflorescence salt deposits on a damaged patch up to 10 sq. ft.
  - Application of specialized waterproof penetration primer/barrier coat.
  - Application of 2 coats of polymer-modified waterproof putty; leveling and fine sanding.
  - Comprehensive verbal diagnostic report indicating if upstream plumbing repair is required.
- **Inclusions:** Diagnostic inspection, scraping tools, waterproofing primer, waterproof putty consumables for up to 10 sq. ft., labor.
- **Exclusions:** Final decorative tint paint coat (must dry 24 hours before top-coat paint), whole-room plastering, exterior building facade waterproofing.
- **Customer Prerequisites:** Damp area accessible without high scaffolding; active source (e.g. leaking tap) isolated where feasible.

---

## 5. Architectural Alignment Matrix

| Entity in `schema.prisma` | Representation in Final Catalogue | Schema Field Compatibility |
|---|---|---|
| `ServiceCategory` | 6 Categories (`cleaning`, `plumbing`, `electrical`, `appliance-repair`, `carpentry`, `painting`) | Fully compatible. Slugs, display order, descriptions map 1:1. |
| `Service` | 20 Services detailed above | Fully compatible. Slugs, names, descriptions, estimated and minimum durations map 1:1. |
| `ServicePricing` | Temporal pricing records per service | Fully compatible. Enums `fixed` (17) and `hourly` (3) map natively. `tax_rate_percent` defaults to 18.00%. |
| `WorkerService` | Skills assigned to worker profiles | Fully compatible. Verified workers map to specific service IDs. |
| `Booking` | Point-in-time snapshot of service, price, tax, and duration | Fully compatible. Enforces 1:1 service booking rule natively. |

---

## 6. Document Sign-off Checklist

- [x] Product Direction Approved: Option A (Broad Home Services Marketplace).
- [x] 6 Canonical Categories defined with slugs, display order, and brand descriptions.
- [x] 18 Foundational Services audited, updated, and validated.
- [x] Candidate Painting & Wall Care services explicitly evaluated and resolved to 2 discrete fixed-scope services (Zero silent omissions).
- [x] Master count established at exactly 20 services.
- [ ] Production Base Prices (INR) awaiting stakeholder sign-off in Stage 8.4.2 checklist.
