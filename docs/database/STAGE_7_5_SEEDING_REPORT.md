# House Boy – Stage 7.5: Database Seeding & Initial System Configuration Report

**Document Version:** 1.0.0  
**Date:** 2026-11-23  
**Status:** Complete & Verified  
**Target Database:** MySQL 8.0.38 (`house_boy_db`)  
**ORM:** Prisma 6.19.3  

---

## 1. Executive Summary

Stage 7.5 establishes a secure, repeatable, and strictly idempotent database seeding infrastructure and admin user provisioning system for the House Boy platform. 

### Key Governance Policies Enforced:
1. **Unapproved Catalogue Protection:** Comprehensive architectural review revealed that while illustrative examples exist in documentation, no formal service catalogue (categories, bookable services, pricing tiers) has been signed off by business stakeholders. In strict adherence to governance policies, catalogue seed arrays (`approvedCategories`, `approvedServices`, `approvedPricing`) remain unpopulated (`[]`), preventing fabricated or unapproved data from entering development or production environments.
2. **Zero Fabricated Users:** No mock customer, worker, booking, payment, refund, or review records were created.
3. **Safe Admin Provisioning CLI:** Admin user elevation is separated from automatic seeding. Admin roles cannot be assigned by `pnpm db:seed` or exposed via public endpoints. Elevation is strictly executed via an isolated CLI utility (`apps/api/src/scripts/provision-admin.ts`) requiring a verified Firebase UID and an explicit `--confirm` flag to prevent accidental privilege escalation.

---

## 2. Infrastructure & File Manifest

| File Path | Purpose |
| :--- | :--- |
| `apps/api/prisma/seeds/categories.ts` | Modular, idempotent seeder for `ServiceCategory` records. |
| `apps/api/prisma/seeds/services.ts` | Modular, idempotent seeder for bookable `Service` records linked to categories. |
| `apps/api/prisma/seeds/pricing.ts` | Modular, idempotent seeder for `ServicePricing` tiers linked to services. |
| `apps/api/prisma/seed.ts` | Main seeding orchestrator; connects modules, prints audit summaries, and disconnects Prisma. |
| `apps/api/src/scripts/provision-admin.ts` | Secure CLI & programmatic utility for provisioning/elevating administrator accounts. |
| `apps/api/package.json` | Configured `"prisma": { "seed": "tsx prisma/seed.ts" }`, `"db:seed"`, and `"admin:provision"`. |
| `package.json` (Root) | Added convenience root script `"db:seed"`. |
| `apps/api/tests/unit/seed.test.ts` | Unit tests for seed idempotency, empty catalogue protection, and updates. |
| `apps/api/tests/unit/provision-admin.test.ts` | Unit tests for admin provisioning guards, Firebase validation, and role assignment. |

---

## 3. Seeding Execution & Idempotency Audit

### 3.1 Initial Seeding Run
Command:
```bash
pnpm --filter @house-boy/api run db:seed
```
Output:
```text
================================================================
       HOUSE BOY DATABASE SEEDING INFRASTRUCTURE                
================================================================
Node Environment : development
Database Target  : MySQL (house_boy_db)
Execution Mode   : Idempotent Seed

Seeding Service Categories...
Seeding Bookable Services...
Seeding Service Pricing...

----------------------------------------------------------------
                 SEEDING EXECUTION SUMMARY                      
----------------------------------------------------------------
Categories : 0 created, 0 updated/skipped (Approved: 0)
Services   : 0 created, 0 updated/skipped (Approved: 0)
Pricing    : 0 created, 0 updated/skipped (Approved: 0)
----------------------------------------------------------------
Catalogue Status: Awaiting formal stakeholder sign-off.
No unapproved or placeholder catalogue records were inserted.
User Integrity  : 0 customer/worker/admin user records seeded.
(Admin accounts must be provisioned via scripts/provision-admin.ts)
================================================================
```

### 3.2 Second Seeding Run (Idempotency Verification)
A second run was executed immediately against the live database:
- **Result:** Identical execution metrics (`0 created, 0 updated/skipped`).
- **Idempotency Guarantee:** Seeding is idempotent and safe to run repeatedly across environments.

---

## 4. Live Database Verification: Row Counts

Row counts across all 21 application tables in `house_boy_db` were verified following both seed executions:

| # | Table Name | Status / Row Count | Notes |
| :---: | :--- | :---: | :--- |
| 1 | `users` | 0 | No mock users created |
| 2 | `user_roles` | 0 | No mock roles assigned |
| 3 | `customer_profiles` | 0 | Clean |
| 4 | `worker_profiles` | 0 | Clean |
| 5 | `worker_verification_documents` | 0 | Clean |
| 6 | `customer_addresses` | 0 | Clean |
| 7 | `service_categories` | 0 | Awaiting stakeholder sign-off |
| 8 | `services` | 0 | Awaiting stakeholder sign-off |
| 9 | `service_pricing` | 0 | Awaiting stakeholder sign-off |
| 10 | `worker_services` | 0 | Clean |
| 11 | `worker_availability` | 0 | Clean |
| 12 | `worker_availability_exceptions` | 0 | Clean |
| 13 | `bookings` | 0 | Clean |
| 14 | `booking_assignments` | 0 | Clean |
| 15 | `booking_status_histories` | 0 | Clean |
| 16 | `payments` | 0 | Clean |
| 17 | `payment_transactions` | 0 | Clean |
| 18 | `refunds` | 0 | Clean |
| 19 | `reviews` | 0 | Clean |
| 20 | `notifications` | 0 | Clean |
| 21 | `user_devices` | 0 | Clean |
| **Total** | **All 21 Tables** | **0** | **Integrity verified** |

---

## 5. Admin Provisioning CLI Specification

### 5.1 CLI Syntax
```bash
pnpm --filter @house-boy/api run admin:provision -- --uid <firebase_uid> --confirm [--email <email>] [--name <name>]
```

### 5.2 Security Safeguards
1. **Mandatory `--confirm` Flag:** Refuses execution if `--confirm` is omitted.
2. **Firebase UID Verification:** Calls `auth.getUser(uid)` via Firebase Admin SDK.
3. **No Credential Inventing:** Passwords and authentications remain exclusively within Firebase Auth.
4. **Additive Role Assignment:** Inserts `Role.admin` in `user_roles` without modifying or removing any existing customer or worker roles.
5. **Idempotent:** If user already possesses the `admin` role, reports status cleanly without inserting duplicates.

---

## 6. Test Suite & Verification Results

All tests pass cleanly:

```text
PASS tests/unit/seed.test.ts (13 tests)
PASS tests/unit/provision-admin.test.ts (7 tests)
PASS tests/integration/health.test.ts (3 tests)
PASS tests/integration/error.test.ts (3 tests)
PASS tests/unit/locking.test.ts (15 tests)
PASS tests/unit/env.test.ts (3 tests)

Test Suites: 6 passed, 6 total
Tests:       44 passed, 44 total
Snapshots:   0 total
Time:        3.515 s
```

- **TypeScript Compilation:** `tsc` built successfully without errors.
- **Type Checking:** `tsc --noEmit` passed with 0 errors.

---

## 7. Next Actions & Governance Sign-off

1. **Stakeholder Catalogue Approval:** When the House Boy business and operations teams approve the official service catalogue, populate `approvedCategories`, `approvedServices`, and `approvedPricing` with official definitions.
2. **Initial Admin Provisioning:** Once Firebase credentials are configured with live project access, provision the lead administrator using `pnpm --filter @house-boy/api run admin:provision -- --uid <uid> --confirm`.
3. **Ready for Next Stage:** Database seeding infrastructure is complete.
