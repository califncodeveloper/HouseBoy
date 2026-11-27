# House Boy — Service Duration Standards & Geographic Availability (Stage 8.4.2)

**Document Version:** 2.0.0  
**Date:** November 24, 2026  
**Status:** PROPOSED OPERATIONAL STANDARDS (Awaiting Stakeholder Approval)  
**Target Repository:** `E:\HouseBoy`  
**Brand:** House Boy – *Your Home, Our Care.*  

---

## 1. Executive Summary

This document formalizes:
1. Operational service duration standards, minimum billable time blocks, overtime extension rules, and travel/preparation buffer requirements for all 20 House Boy services.
2. A scalable geographic availability strategy defining postal code (PIN code) coverage, operational zoning, tiered service rollouts (core housekeeping vs. specialized technical trades), and future administrative availability controls.

---

## 2. Operational Duration Standards

Accurate duration modeling protects both customers (guaranteeing reasonable job completion windows) and service professionals (preventing unrealistic scheduling overlaps and uncompensated travel delays).

### 2.1 Duration Modeling in Database (`apps/api/prisma/schema.prisma`)

Durations are stored natively on the `services` table:
- `services.estimated_duration_minutes`: Expected typical job duration. Used to calculate default schedule ends:
  $$\text{scheduled\_end\_time} = \text{scheduled\_start\_time} + \text{estimated\_duration\_minutes}$$
- `services.minimum_duration_minutes`: The minimum time interval booked and billed for hourly work or minimum technician allocation.

### 2.2 Master Duration Specification (20 Services)

> [!IMPORTANT]
> **Proposed Standards:** The values below reflect operational benchmarks for urban home services in India. They are marked as **Proposed Standards Pending Operational Sign-off**.

| # | Service Name | Pricing Model | Estimated Duration | Minimum Billable Duration | Hourly Extension Permitted? | Consecutive Booking Buffer Required? |
|:---:|---|:---:|:---:|:---:|:---:|:---:|
| 1 | **Full Home Deep Cleaning** | `FIXED` | 240 min (4.0 hrs) | 180 min (3.0 hrs) | Yes (Add-on cleaning scope) | Yes (45 min) |
| 2 | **Bathroom Deep Clean** | `FIXED` | 60 min (1.0 hr) | 60 min (1.0 hr) | No (Fixed scope) | Yes (30 min) |
| 3 | **Kitchen Degreasing** | `FIXED` | 120 min (2.0 hrs) | 90 min (1.5 hrs) | No (Fixed scope) | Yes (30 min) |
| 4 | **Hourly Housekeeper Assistant** | `HOURLY` | 120 min (2.0 hrs) | 60 min (1.0 hr) | **Yes (30-min increments)** | Yes (30 min) |
| 5 | **Tap & Mixer Replacement** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Fixed scope) | Yes (30 min) |
| 6 | **Drain & Sink Unclogging** | `FIXED` | 60 min (1.0 hr) | 45 min (0.75 hrs)| No (Fixed scope) | Yes (30 min) |
| 7 | **Flush Tank Repair** | `FIXED` | 60 min (1.0 hr) | 45 min (0.75 hrs)| No (Fixed scope) | Yes (30 min) |
| 8 | **Plumbing Inspection** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Diagnostic only) | Yes (30 min) |
| 9 | **Ceiling Fan Fitting** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Fixed scope) | Yes (30 min) |
| 10 | **Switch & Socket Replacement** | `FIXED` | 30 min (0.5 hrs) | 30 min (0.5 hrs) | No (Fixed scope) | Yes (30 min) |
| 11 | **MCB Fuse Diagnosis** | `FIXED` | 60 min (1.0 hr) | 45 min (0.75 hrs)| No (Fixed scope) | Yes (30 min) |
| 12 | **General Rewiring** | `HOURLY` | 120 min (2.0 hrs)| 60 min (1.0 hr) | **Yes (30-min increments)** | Yes (30 min) |
| 13 | **Split AC Jet Service** | `FIXED` | 60 min (1.0 hr) | 45 min (0.75 hrs)| No (Fixed scope) | Yes (30 min) |
| 14 | **Washing Machine Diagnosis** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Diagnostic only) | Yes (30 min) |
| 15 | **Refrigerator Inspection** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Diagnostic only) | Yes (30 min) |
| 16 | **Door Lock Fitting** | `FIXED` | 60 min (1.0 hr) | 45 min (0.75 hrs)| No (Fixed scope) | Yes (30 min) |
| 17 | **Hinge & Drawer Repair** | `FIXED` | 45 min (0.75 hrs)| 30 min (0.5 hrs) | No (Fixed scope) | Yes (30 min) |
| 18 | **Furniture Assembly** | `HOURLY` | 120 min (2.0 hrs)| 60 min (1.0 hr) | **Yes (30-min increments)** | Yes (30 min) |
| 19 | **Single Room Accent Wall Painting**| `FIXED` | 180 min (3.0 hrs)| 120 min (2.0 hrs)| No (Fixed scope) | Yes (45 min) |
| 20 | **Water Seepage Inspection & Minor Patch**| `FIXED` | 120 min (2.0 hrs)| 60 min (1.0 hr) | No (Fixed scope) | Yes (30 min) |

---

## 3. Hourly Overtime Extension Rules

For the three approved `HOURLY` services (*Hourly Housekeeper Assistant*, *General Rewiring*, *Furniture Assembly*):

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer (Mobile App)
    actor Worker as Service Worker
    participant API as House Boy API Backend
    
    Worker->>Customer: Informs customer work requires extra time
    Worker->>API: Requests 30-min Extension
    API->>Customer: Pushes in-app approval notification with exact extra rate
    alt Customer Approves
        Customer->>API: Confirms Extension
        API->>Worker: Notifies extension granted; updates booking duration
    else Customer Rejects or Times Out (10 min)
        API->>Worker: Notifies extension declined; worker winds down at scheduled time
    end
```

1. **Extension Granularity:** Extensions are permitted strictly in **30-minute blocks**. Fractional minutes (e.g., 10 minutes) are not billed unless the technician exceeds a 15-minute grace threshold.
2. **Customer Authorization Mandatory:** A technician cannot unilaterally extend the billable duration. An in-app push request is sent to the customer's mobile device, displaying the incremental rate (Base Hourly Rate / 2).
3. **Dispatch Conflict Check:** The backend API verifies that the worker does not have a subsequent scheduled booking that would collide with the requested extension. If a conflict exists, the extension is rejected to avoid breaking the commitment to the next customer.

---

## 4. Consecutive Booking Buffer Standards

Urban transit in metropolitan Indian cities involves unpredictable traffic, parking delays, and security check-ins at residential gated communities.

### 4.1 Buffer Time Standard
- **Standard Service Buffer:** **30 minutes** between consecutive bookings for standard trade tasks.
- **Heavy / Equipment-Intensive Services Buffer:** **45 minutes** for services involving heavy machinery, chemical cleanup, or paint prep (*Full Home Deep Cleaning*, *Single Room Accent Wall Painting*).

### 4.2 Dispatch Scheduling Conflict Condition

The scheduling engine enforces the buffer window during automated and manual dispatch:

$$\text{Slot Available} \iff \neg \left( \text{ExistingStart} < \text{RequestedEnd} + \text{Buffer} \quad \text{AND} \quad \text{ExistingEnd} + \text{Buffer} > \text{RequestedStart} \right)$$

This mathematical constraint ensures zero overlapping appointments and maintains reliable technician arrival times.

---

## 5. Geographic Availability Strategy

House Boy will not launch with uniform availability across all services and all pin codes simultaneously. A phased, zoned availability model ensures operational excellence and high fulfillment rates.

```mermaid
flowchart TD
    CustomerAddress["Customer Address (Postal Code / Lat-Long)"] --> ZoneLookup{"Is Postal Code in Active Operational Zone?"}
    ZoneLookup -- No --> Unserviceable["Display: 'House Boy is expanding to your area soon!'"]
    ZoneLookup -- Yes --> ServiceCheck{"Is requested Service active in this Zone?"}
    ServiceCheck -- Yes --> Available["Service Bookable & Displayed"]
    ServiceCheck -- No --> Filtered["Service Hidden or Marked 'Unavailable in your Zone'"]
```

### 5.1 Tiered Operational Zones

1. **Tier 1 (Core Domestic Hubs):**
   - High residential apartment density (e.g., high-rise gated societies).
   - Available Services: All 20 catalogue services active.
   - Housekeeping and cleaning fleets stationed locally for rapid dispatch.
2. **Tier 2 (Emerging Suburban Zones):**
   - Suburban residential zones with lower technician density.
   - Available Services: High-frequency maintenance active (*Plumbing*, *Electrical*, *Appliance Jet Service*).
   - Heavy services (*Full Home Cleaning*, *Accent Wall Painting*) restricted to advance booking (minimum 24 hours prior).

### 5.2 Differential Coverage: Housekeeping vs. Skilled Trades

| Service Tier | Fleet Mobility | Coverage Model | Minimum Advance Notice |
|---|---|---|:---:|
| **Housekeeping & Cleaning** | Local neighborhood clusters (public transit / local bikes) | Tight 3–5 km radius per worker cluster | 2 hours |
| **Skilled Trades (Plumbing, Electrical, Carpentry)** | Motorbike-equipped technicians carrying full toolkits | Broader 10–12 km operational zones | 1 hour |
| **Specialized Appliance & Painting** | Van or carrier-equipped specialized technicians | City-wide or major quadrant dispatch | 4 hours / Next-day |

### 5.3 Administrative Configuration (Future Admin Capabilities)

Although the initial MVP uses a simplified pilot zone check, the Admin Dashboard (`apps/admin`) is designed to support:
1. **Zone-to-Postal Code Mapping:** Ability to map a 6-digit postal code (PIN code) to a named operational zone.
2. **Service Availability Toggles:** Soft-toggling whether a specific `service_id` is offered in a specific zone.
3. **Capacity Caps:** Limiting daily bookings for heavy services (e.g., max 10 *Full Home Deep Cleanings* per day per zone based on cleaning equipment inventory).

---

## 6. Document Sign-off Checklist

- [x] Standard estimated and minimum durations established for all 20 services.
- [x] Hourly extension rules defined with mandatory customer confirmation and 30-minute increments.
- [x] Consecutive booking travel buffer defined (30 min standard, 45 min heavy).
- [x] Mathematical dispatch interval conflict condition documented.
- [x] Geographic availability tiered strategy defined (core vs. emerging zones, housekeeping vs. skilled trade ranges).
- [ ] Stakeholder approval of duration standards and buffer windows.
- [x] Initial pilot launch city identified as Chennai, Tamil Nadu with 12 proposed operational PIN codes (`600004, 600005, 600006, 600008, 600010, 600014, 600017, 600018, 600020, 600028, 600030, 600034`); final operational verification pending.
