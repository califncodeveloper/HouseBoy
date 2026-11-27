# House Boy – Stage 7.4: Initial Prisma Migration Deployment Report

**Deployment Timestamp:** 2026-11-23T17:42:49+05:30  
**Target Environment:** Local Windows 11 Development (`win32 x64`)  
**Database Server:** MySQL Community Server `8.0.38`  
**Database Name:** `house_boy_db`  
**Prisma ORM Version:** CLI `6.19.3` / Client `6.19.3`  
**Migration Staged & Deployed:** `apps/api/prisma/migrations/20261123115908_init_mvp_schema/migration.sql`  

---

## 1. Executive Summary & Verification Matrix

The reviewed and customized initial migration (`20261123115908_init_mvp_schema`) was deployed cleanly to the live MySQL database `house_boy_db` using `prisma migrate deploy`. All 21 core tables, 14 enums, 31 foreign keys with `ON DELETE RESTRICT` safeguards, 46 indexes, the `active_booking_id` VIRTUAL GENERATED column, and all 14 engine-level CHECK constraints have been verified in the live MySQL dictionary (`information_schema`).

| Verification Item | Scope / Metric | Result | Status |
| :--- | :--- | :---: | :---: |
| **Pre-deployment Safety** | Files exist, env targets `house_boy_db`, MySQL up, 0 destructive statements | Verified | **PASS** |
| **Database Backup** | `mysqldump` executed before deployment (`2,544` bytes) | Verified | **PASS** |
| **Migration Execution** | `prisma migrate deploy` executed with zero errors | Verified | **PASS** |
| **Application Tables** | Exactly 21 application tables + `_prisma_migrations` created | 21 / 21 | **PASS** |
| **Migration Tracking** | `prisma migrate status` reports schema up to date | Up to date | **PASS** |
| **Generated Column** | `booking_assignments.active_booking_id` is `VIRTUAL GENERATED` | Verified | **PASS** |
| **Generated Column Index** | `uq_ba_active_booking` is unique (`NON_UNIQUE = 0`) | Verified | **PASS** |
| **CHECK Constraints** | Exactly 14 constraints present in `information_schema.CHECK_CONSTRAINTS` | 14 / 14 | **PASS** |
| **Exception Constraint** | `chk_wae_time_order` couples `leave`/`unavailable` and `custom_hours` | Verified | **PASS** |
| **Foreign Keys** | Exactly 31 foreign keys present in `information_schema.REFERENTIAL_CONSTRAINTS` | 31 / 31 | **PASS** |
| **Referential Integrity** | `fk_ba_booking`, `fk_bsh_booking`, `fk_payments_booking`, `fk_reviews_booking` are `RESTRICT` | Verified | **PASS** |
| **Table Row Counts** | Exactly 0 rows across all 21 application tables (zero stray data) | 0 rows | **PASS** |
| **API Typecheck** | `tsc --noEmit` executed with zero errors | 0 errors | **PASS** |
| **API Build** | `tsc` compilation to `apps/api/dist` succeeded | 0 errors | **PASS** |
| **API Test Suite** | 4 test suites, 23 unit & integration tests passing | 23 / 23 | **PASS** |
| **API Health Endpoint** | `/api/v1/health` and `/api/v1/health/ready` verified live | HTTP 200 | **PASS** |

---

## 2. Pre-Deployment Safety & Database Backup

### 2.1. Pre-Deployment Safety Verification
* **Root & File Existence:** `apps/api/prisma/migrations/20261123115908_init_mvp_schema/migration.sql` confirmed present.
* **Environment Configuration:** `apps/api/.env` targets `house_boy_db` on `localhost:3306`. Password length > 0, no placeholder credentials.
* **Secret Isolation:** Zero passwords or tokens printed to logs or terminal output.
* **MySQL Reachability:** MySQL Server 8.0.38 active and accepting connections on port 3306.
* **Schema Validation:** `prisma validate` succeeded.
* **Destructive SQL Check:** Exactly 0 `DROP` and 0 `TRUNCATE` statements in migration SQL.

### 2.2. Pre-Deployment Database Backup
Before executing the migration, an independent SQL backup was generated using MySQL 8.0 `mysqldump`:
* **Backup Destination:** `E:\HouseBoy\backups\house_boy_db_before_stage_7_4.sql`
* **Backup Method:** Native `mysqldump.exe` invocation with direct process parameters (zero credentials in shell command line or output).
* **Backup File Verification:**
  - File exists: `true`
  - File size: `2,544 bytes` (non-zero size confirmed)
  - Backup verified before executing migration deployment.

---

## 3. Migration Deployment Execution

Executed standard non-destructive deployment command from project root:
```bash
pnpm --filter @house-boy/api exec prisma migrate deploy
```

**Deployment Log Output:**
```text
Environment variables loaded from .env
Prisma schema loaded from prisma\schema.prisma
Datasource "db": MySQL database "house_boy_db" at "localhost:3306"

1 migration found in prisma/migrations

Applying migration `20261123115908_init_mvp_schema`

The following migration(s) have been applied:

migrations/
  └─ 20261123115908_init_mvp_schema/
    └─ migration.sql
      
All migrations have been successfully applied.
```

---

## 4. Post-Deployment MySQL Verification

### 4.1. Table Inventory (`SHOW TABLES IN house_boy_db`)
Direct MySQL verification confirmed exactly **21 core application tables** plus the Prisma migration ledger:

| # | Table Name | Purpose | Live Status |
| :- | :--- | :--- | :---: |
| — | `_prisma_migrations` | Prisma migration history ledger | **EXISTS** |
| 1 | `users` | Primary user identity records | **EXISTS** |
| 2 | `user_roles` | Role join entity (`customer`, `worker`, `admin`) | **EXISTS** |
| 3 | `customer_profiles` | Customer metadata & preferences | **EXISTS** |
| 4 | `worker_profiles` | Worker credentials, ratings, and vetting | **EXISTS** |
| 5 | `worker_verification_documents` | KYC documents & verification state | **EXISTS** |
| 6 | `customer_addresses` | Saved customer addresses with geo coordinates | **EXISTS** |
| 7 | `service_categories` | Catalog category hierarchy | **EXISTS** |
| 8 | `services` | Service catalog offerings | **EXISTS** |
| 9 | `service_pricing` | Temporal price points and tax rates | **EXISTS** |
| 10 | `worker_services` | Worker service qualification mappings | **EXISTS** |
| 11 | `worker_availability` | Recurring weekly schedule templates | **EXISTS** |
| 12 | `worker_availability_exceptions` | Specific-date leaves, holidays, and custom shifts | **EXISTS** |
| 13 | `bookings` | Transaction root with immutable snapshots | **EXISTS** |
| 14 | `booking_assignments` | Worker dispatch offers, locks, and timeouts | **EXISTS** |
| 15 | `booking_status_histories` | Append-only booking state audit log | **EXISTS** |
| 16 | `payments` | Central payment invoice records | **EXISTS** |
| 17 | `payment_transactions` | Gateway payment execution attempts | **EXISTS** |
| 18 | `refunds` | Itemized gateway refunds | **EXISTS** |
| 19 | `reviews` | Customer ratings and feedback | **EXISTS** |
| 20 | `notifications` | In-app user notifications | **EXISTS** |
| 21 | `user_devices` | FCM push notification registration tokens | **EXISTS** |

### 4.2. Prisma Migration Status
Command executed:
```bash
pnpm --filter @house-boy/api exec prisma migrate status
```
**Output:**
```text
Environment variables loaded from .env
Prisma schema loaded from prisma\schema.prisma
Datasource "db": MySQL database "house_boy_db" at "localhost:3306"

1 migration found in prisma/migrations

Database schema is up to date!
```

### 4.3. Virtual Generated Column Verification
Queried `information_schema.COLUMNS` for `booking_assignments.active_booking_id`:

```sql
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, EXTRA, GENERATION_EXPRESSION
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'house_boy_db'
  AND TABLE_NAME = 'booking_assignments'
  AND COLUMN_NAME = 'active_booking_id';
```

**Result:**
* **COLUMN_NAME:** `active_booking_id`
* **DATA_TYPE:** `varchar`
* **IS_NULLABLE:** `YES`
* **EXTRA:** `VIRTUAL GENERATED`
* **GENERATION_EXPRESSION:** `if((status in ('offered','accepted')), booking_id, NULL)`
* **Status:** **PASS**

Queried `information_schema.STATISTICS` for `uq_ba_active_booking`:

```sql
SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'house_boy_db'
  AND TABLE_NAME = 'booking_assignments'
  AND INDEX_NAME = 'uq_ba_active_booking';
```

**Result:**
* **TABLE_NAME:** `booking_assignments`
* **INDEX_NAME:** `uq_ba_active_booking`
* **NON_UNIQUE:** `0` (Strict Unique Index)
* **COLUMN_NAME:** `active_booking_id`
* **Status:** **PASS**

### 4.4. CHECK Constraints Verification
Queried `information_schema.CHECK_CONSTRAINTS` in `house_boy_db`:

| Constraint Name | Verified MySQL CHECK Clause | Status |
| :--- | :--- | :---: |
| `chk_reviews_rating` | ``(`rating` between 1 and 5)`` | **PASS** |
| `chk_wa_day_of_week` | ``(`day_of_week` between 0 and 6)`` | **PASS** |
| `chk_wa_time_order` | ``(`end_time` > `start_time`)`` | **PASS** |
| `chk_wae_time_order` | ``(((`exception_type` in ('leave','unavailable')) and (`start_time` is null) and (`end_time` is null)) or ((`exception_type` = 'custom_hours') and (`start_time` is not null) and (`end_time` is not null) and (`end_time` > `start_time`)))`` | **PASS** |
| `chk_services_durations` | ``((`estimated_duration_minutes` > 0) and (`minimum_duration_minutes` > 0))`` | **PASS** |
| `chk_sp_base_price` | ``(`base_price` >= 0)`` | **PASS** |
| `chk_sp_tax_rate` | ``((`tax_rate_percent` >= 0) and (`tax_rate_percent` <= 100))`` | **PASS** |
| `chk_sp_dates` | ``((`effective_to` is null) or (`effective_to` > `effective_from`))`` | **PASS** |
| `chk_bookings_time_order` | ``(`scheduled_end_time` > `scheduled_start_time`)`` | **PASS** |
| `chk_bookings_duration` | ``(`estimated_duration_minutes` > 0)`` | **PASS** |
| `chk_bookings_amounts` | ``((`base_price` >= 0) and (`tax_amount` >= 0) and (`discount_amount` >= 0) and (`total_amount` >= 0))`` | **PASS** |
| `chk_payments_amounts` | ``((`total_amount` >= 0) and (`paid_amount` >= 0) and (`refunded_amount` >= 0) and (`refunded_amount` <= `paid_amount`))`` | **PASS** |
| `chk_pt_amount` | ``(`amount` > 0)`` | **PASS** |
| `chk_refunds_amount` | ``(`amount` > 0)`` | **PASS** |

### 4.5. Foreign Key & Referential Integrity Verification
Queried `information_schema.REFERENTIAL_CONSTRAINTS` in `house_boy_db`:
* **Total Constraints:** Exactly **31 foreign keys** active.
* **Audit & Financial Safeguards:**
  - `fk_ba_booking`: `booking_assignments` $\rightarrow$ `bookings` (`DELETE_RULE: RESTRICT`, `UPDATE_RULE: CASCADE`)
  - `fk_bsh_booking`: `booking_status_histories` $\rightarrow$ `bookings` (`DELETE_RULE: RESTRICT`, `UPDATE_RULE: CASCADE`)
  - `fk_payments_booking`: `payments` $\rightarrow$ `bookings` (`DELETE_RULE: RESTRICT`, `UPDATE_RULE: CASCADE`)
  - `fk_reviews_booking`: `reviews` $\rightarrow$ `bookings` (`DELETE_RULE: RESTRICT`, `UPDATE_RULE: CASCADE`)
* **Status:** **PASS**

### 4.6. Database Clean Slate Verification
* Queried row counts for all 21 tables:
  ```text
  users: 0 | user_roles: 0 | customer_profiles: 0 | worker_profiles: 0
  worker_verification_documents: 0 | customer_addresses: 0 | service_categories: 0
  services: 0 | service_pricing: 0 | worker_services: 0 | worker_availability: 0
  worker_availability_exceptions: 0 | bookings: 0 | booking_assignments: 0
  booking_status_histories: 0 | payments: 0 | payment_transactions: 0
  refunds: 0 | reviews: 0 | notifications: 0 | user_devices: 0
  TOTAL APPLICATION ROWS: 0
  ```
* **Status:** **PASS** (Zero unexpected or mock data inserted).

---

## 5. Application & Health Verification

Executed full compilation and test suite against the deployed environment:

1. **Static Typecheck:**
   ```bash
   pnpm --filter @house-boy/api run typecheck
   ```
   *Result:* Passed (0 TypeScript errors).
2. **Production Build:**
   ```bash
   pnpm --filter @house-boy/api run build
   ```
   *Result:* Clean compilation to `apps/api/dist/`.
3. **Jest Test Suite:**
   ```bash
   node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand
   ```
   *Result:* **4 suites passed, 23 tests passed, 0 failed.**
4. **Live Database Health Probes:**
   - `GET /api/v1/health`: HTTP 200 (healthy)
   - `GET /api/v1/health/ready`: HTTP 200 (live MySQL connection verified with low latency)

*(Note: Live external Firebase auth, third-party Razorpay webhooks, and push notifications remain intentionally unconfigured for mock/dev environment and are not claimed as tested).*

---

## 6. Warnings & Unresolved Issues

* **Zero schema drift warnings:** Prisma reports `Database schema is up to date!`.
* **Zero unresolved blockers:** The initial database migration is successfully applied and active on MySQL 8.0.38.

---

*Stage 7.4 is complete. The database has been migrated and verified. Awaiting user review before proceeding to the next stage.*
