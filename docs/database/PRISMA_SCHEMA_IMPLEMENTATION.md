# House Boy — Stage 7.1: Prisma Schema Implementation Report

**Document Status:** Complete & Validated  
**Prisma Version:** `6.19.3` (`@prisma/client` / `prisma` `^6.4.1` resolved to `6.19.3`)  
**Target RDBMS:** MySQL 8.0 (InnoDB Engine)  
**Schema Path:** `apps/api/prisma/schema.prisma`  
**TypeScript Typecheck:** Passed (`tsc --noEmit` cleanly succeeded)  

---

## 1. Executive Summary

This report documents the definitive implementation of the Prisma ORM schema for the House Boy home-services platform in accordance with the Stage 6 approved architecture specifications (`DATABASE_ARCHITECTURE.md`, `ENTITY_RELATIONSHIPS.md`, `DATABASE_INDEXING_STRATEGY.md`, and `DATABASE_DECISIONS.md`).

All **21 approved MVP entities** and **14 enums** have been modeled with exact types, nullabilities, precision qualifiers, unique constraints, foreign-key referential actions (`ON DELETE` / `ON UPDATE`), and composite indexes. The schema enforces financial immutability, audit trail isolation, and database-level active assignment constraints.

---

## 2. Models Implemented (21 Core Entities)

| # | Model Name | Database Table | Domain Module | Primary Purpose |
| :- | :--- | :--- | :--- | :--- |
| 1 | `User` | `users` | Auth & Identity | Central identity anchor referencing Firebase UID. |
| 2 | `UserRole` | `user_roles` | Auth & Identity | Multi-role join entity (`customer`, `worker`, `admin`). |
| 3 | `CustomerProfile` | `customer_profiles` | Customer Domain | Customer contact metadata, preferences, and instructions (1:1 with `User`). |
| 4 | `WorkerProfile` | `worker_profiles` | Worker Domain | Worker credentials, ratings, vetting status, and metrics (1:1 with `User`). |
| 5 | `WorkerVerificationDocument` | `worker_verification_documents` | Worker Domain | Worker identity documents uploaded to Firebase Storage and reviewed by admins. |
| 6 | `CustomerAddress` | `customer_addresses` | Customer Domain | Customer saved address book with geo-coordinates and default flags. |
| 7 | `ServiceCategory` | `service_categories` | Catalog & Pricing | Top-level service category hierarchy with display ordering. |
| 8 | `Service` | `services` | Catalog & Pricing | Specific bookable service offerings. |
| 9 | `ServicePricing` | `service_pricing` | Catalog & Pricing | Temporal, effective-dated pricing definitions. |
| 10 | `WorkerService` | `worker_services` | Catalog & Pricing | M:N join entity mapping verified workers to authorized services. |
| 11 | `WorkerAvailability` | `worker_availability` | Availability & Scheduling | Recurring weekly shift schedule by day of week (0=Sun..6=Sat). |
| 12 | `WorkerAvailabilityException` | `worker_availability_exceptions` | Availability & Scheduling | Specific-date calendar leaves, sick days, or custom hours. |
| 13 | `Booking` | `bookings` | Booking & Dispatch | Central transactional entity with immutable address and price snapshots. |
| 14 | `BookingAssignment` | `booking_assignments` | Booking & Dispatch | Dispatch offers, timeouts, acceptances, and active assignment locking. |
| 15 | `BookingStatusHistory` | `booking_status_histories` | Booking & Dispatch | Append-only immutable state transition log. |
| 16 | `Payment` | `payments` | Billing & Payments | Parent billing entity bound 1:1 to a completed booking. |
| 17 | `PaymentTransaction` | `payment_transactions` | Billing & Payments | Idempotent payment gateway execution attempts (Razorpay). |
| 18 | `Refund` | `refunds` | Billing & Payments | Itemized refunds associated with payments and processed by admins. |
| 19 | `Review` | `reviews` | Trust & Safety | Customer ratings and reviews strictly bound 1:1 to completed bookings. |
| 20 | `Notification` | `notifications` | Trust & Safety | In-app notification log with JSON payloads for deep linking. |
| 21 | `UserDevice` | `user_devices` | Trust & Safety | FCM mobile device registration tokens. |

---

## 3. Enums Implemented (14 System Enums)

| Enum Name | Values | Default Value | Usage |
| :--- | :--- | :--- | :--- |
| `UserStatus` | `active`, `inactive`, `suspended`, `pending` | `pending` | Global user account state |
| `Role` | `customer`, `worker`, `admin` | *None* | System authorization role |
| `WorkerVerificationStatus` | `pending`, `approved`, `rejected`, `suspended` | `pending` | Worker background vetting lifecycle |
| `WorkerDocumentType` | `aadhaar`, `pan_card`, `driving_license`, `police_clearance`, `trade_certificate`, `other` | *None* | KYC document categorization |
| `WorkerDocumentStatus` | `pending`, `verified`, `rejected` | `pending` | Individual document approval state |
| `PricingModel` | `fixed`, `hourly`, `unit_based` | `fixed` | Billing model applied |
| `AvailabilityExceptionType` | `leave`, `unavailable`, `custom_hours` | `leave` | Schedule override classification |
| `BookingStatus` | `pending`, `confirmed`, `assigned`, `accepted`, `in_progress`, `completed`, `cancelled` | `pending` | Booking lifecycle status |
| `AssignmentStatus` | `offered`, `accepted`, `rejected`, `timed_out`, `cancelled` | `offered` | Worker dispatch attempt state |
| `PaymentStatus` | `pending`, `processing`, `paid`, `failed`, `refunded` | `pending` | Booking invoice aggregate state |
| `PaymentProvider` | `razorpay`, `cash_on_delivery`, `wallet` | `razorpay` | Supported payment channels |
| `TransactionStatus` | `initiated`, `authorized`, `captured`, `failed` | `initiated` | Gateway attempt status |
| `RefundStatus` | `pending`, `processed`, `failed` | `pending` | Gateway refund lifecycle |
| `DeviceType` | `ios`, `android`, `web` | *None* | Push notification target platform |

---

## 4. Key Relationships & Referential Integrity Matrix

All foreign keys are explicitly named and configure the approved referential actions:

| Relationship / Foreign Key | Parent Model | Child Model | `ON DELETE` | `ON UPDATE` | Constraint Name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| User $\rightarrow$ Roles | `User` | `UserRole` | `CASCADE` | `CASCADE` | `fk_user_roles_user` |
| Admin $\rightarrow$ Assigned Roles | `User` | `UserRole` | `SET NULL` | `CASCADE` | `fk_user_roles_assigned_by` |
| User $\rightarrow$ Customer Profile | `User` | `CustomerProfile` | `CASCADE` | `CASCADE` | `fk_customer_profiles_user` |
| User $\rightarrow$ Worker Profile | `User` | `WorkerProfile` | `CASCADE` | `CASCADE` | `fk_worker_profiles_user` |
| Admin $\rightarrow$ Verified Worker | `User` | `WorkerProfile` | `SET NULL` | `CASCADE` | `fk_worker_profiles_verified_by` |
| Worker $\rightarrow$ Verification Docs | `WorkerProfile` | `WorkerVerificationDocument` | `CASCADE` | `CASCADE` | `fk_wvd_worker` |
| Admin $\rightarrow$ Verified Docs | `User` | `WorkerVerificationDocument` | `SET NULL` | `CASCADE` | `fk_wvd_verified_by` |
| Customer $\rightarrow$ Addresses | `CustomerProfile` | `CustomerAddress` | `CASCADE` | `CASCADE` | `fk_cust_addr_customer` |
| Category $\rightarrow$ Services | `ServiceCategory` | `Service` | `RESTRICT` | `CASCADE` | `fk_services_category` |
| Service $\rightarrow$ Pricing | `Service` | `ServicePricing` | `RESTRICT` | `CASCADE` | `fk_service_pricing_service` |
| Worker $\rightarrow$ WorkerServices | `WorkerProfile` | `WorkerService` | `CASCADE` | `CASCADE` | `fk_ws_worker` |
| Service $\rightarrow$ WorkerServices | `Service` | `WorkerService` | `RESTRICT` | `CASCADE` | `fk_ws_service` |
| Worker $\rightarrow$ Availability | `WorkerProfile` | `WorkerAvailability` | `CASCADE` | `CASCADE` | `fk_wa_worker` |
| Worker $\rightarrow$ Exceptions | `WorkerProfile` | `WorkerAvailabilityException` | `CASCADE` | `CASCADE` | `fk_wae_worker` |
| Customer $\rightarrow$ Bookings | `CustomerProfile` | `Booking` | `RESTRICT` | `CASCADE` | `fk_bookings_customer` |
| Service $\rightarrow$ Bookings | `Service` | `Booking` | `RESTRICT` | `CASCADE` | `fk_bookings_service` |
| User $\rightarrow$ Cancelled Bookings | `User` | `Booking` | `SET NULL` | `CASCADE` | `fk_bookings_cancelled_by` |
| Booking $\rightarrow$ Assignments | `Booking` | `BookingAssignment` | `RESTRICT` | `CASCADE` | `fk_ba_booking` |
| Worker $\rightarrow$ Assignments | `WorkerProfile` | `BookingAssignment` | `RESTRICT` | `CASCADE` | `fk_ba_worker` |
| Booking $\rightarrow$ Status Histories | `Booking` | `BookingStatusHistory` | `RESTRICT` | `CASCADE` | `fk_bsh_booking` |
| User $\rightarrow$ Status Histories | `User` | `BookingStatusHistory` | `SET NULL` | `CASCADE` | `fk_bsh_user` |
| Booking $\rightarrow$ Payment | `Booking` | `Payment` | `RESTRICT` | `CASCADE` | `fk_payments_booking` |
| Customer $\rightarrow$ Payments | `CustomerProfile` | `Payment` | `RESTRICT` | `CASCADE` | `fk_payments_customer` |
| Payment $\rightarrow$ Transactions | `Payment` | `PaymentTransaction` | `RESTRICT` | `CASCADE` | `fk_pt_payment` |
| Payment $\rightarrow$ Refunds | `Payment` | `Refund` | `RESTRICT` | `CASCADE` | `fk_refunds_payment` |
| User $\rightarrow$ Initiated Refunds | `User` | `Refund` | `RESTRICT` | `CASCADE` | `fk_refunds_initiated_by` |
| Booking $\rightarrow$ Review | `Booking` | `Review` | `RESTRICT` | `CASCADE` | `fk_reviews_booking` |
| Customer $\rightarrow$ Reviews | `CustomerProfile` | `Review` | `RESTRICT` | `CASCADE` | `fk_reviews_customer` |
| Worker $\rightarrow$ Reviews | `WorkerProfile` | `Review` | `RESTRICT` | `CASCADE` | `fk_reviews_worker` |
| User $\rightarrow$ Notifications | `User` | `Notification` | `CASCADE` | `CASCADE` | `fk_notifications_user` |
| User $\rightarrow$ Devices | `User` | `UserDevice` | `CASCADE` | `CASCADE` | `fk_user_devices_user` |

---

## 5. Unique Constraints and Indexes Registry

All indexes specified in `DATABASE_INDEXING_STRATEGY.md` and `ENTITY_RELATIONSHIPS.md` are encoded:

| Table | Index Name | Columns / Properties | Type |
| :--- | :--- | :--- | :--- |
| `users` | `PRIMARY` | `(id)` | Clustered PK |
| `users` | `uq_users_firebase_uid` | `(firebase_uid)` | Unique |
| `users` | `uq_users_email` | `(email)` | Unique |
| `users` | `uq_users_phone` | `(phone)` | Unique |
| `users` | `idx_users_status` | `(status)` | B-Tree |
| `user_roles` | `PRIMARY` | `(id)` | Clustered PK |
| `user_roles` | `uq_user_roles_user_role` | `(user_id, role)` | Unique |
| `user_roles` | `idx_user_roles_role` | `(role)` | B-Tree |
| `customer_profiles` | `uq_customer_profiles_user_id` | `(user_id)` | Unique |
| `worker_profiles` | `uq_worker_profiles_user_id` | `(user_id)` | Unique |
| `worker_profiles` | `idx_worker_verification` | `(verification_status, is_available)` | Composite |
| `worker_profiles` | `idx_worker_rating` | `(average_rating DESC, total_completed_jobs DESC)` | Composite Sorted |
| `worker_verification_documents` | `idx_wvd_worker_status` | `(worker_profile_id, status)` | Composite |
| `customer_addresses` | `idx_cust_addr_customer` | `(customer_profile_id, is_default, deleted_at)` | Composite |
| `customer_addresses` | `idx_cust_addr_geo` | `(latitude, longitude)` | Composite |
| `service_categories` | `uq_service_categories_slug` | `(slug)` | Unique |
| `service_categories` | `idx_service_categories_active` | `(is_active, display_order ASC)` | Composite |
| `services` | `uq_services_slug` | `(slug)` | Unique |
| `services` | `idx_services_category` | `(category_id, is_active)` | Composite |
| `service_pricing` | `idx_service_pricing_lookup` | `(service_id, is_active, effective_from, effective_to)` | Composite |
| `worker_services` | `uq_worker_services_pair` | `(worker_profile_id, service_id)` | Unique |
| `worker_services` | `idx_worker_services_service` | `(service_id, is_active, worker_profile_id)` | Composite |
| `worker_availability` | `idx_wa_worker_day` | `(worker_profile_id, day_of_week, is_active)` | Composite |
| `worker_availability_exceptions` | `idx_wae_worker_date` | `(worker_profile_id, exception_date)` | Composite |
| `bookings` | `uq_bookings_reference` | `(booking_reference)` | Unique |
| `bookings` | `idx_bookings_customer_history` | `(customer_profile_id, status, scheduled_date DESC)` | Composite Sorted |
| `bookings` | `idx_bookings_schedule_conflict`| `(scheduled_date, scheduled_start_time, scheduled_end_time, status)` | Composite |
| `bookings` | `idx_bookings_admin_search` | `(status, scheduled_date, service_id)` | Composite |
| `bookings` | `idx_bookings_service` | `(service_id, status)` | Composite |
| `booking_assignments` | `uq_ba_active_booking` | `(active_booking_id)` | Unique (Virtual Generated) |
| `booking_assignments` | `idx_ba_booking_status` | `(booking_id, status)` | Composite |
| `booking_assignments` | `idx_ba_worker_schedule`| `(worker_profile_id, status, expires_at)` | Composite |
| `booking_assignments` | `idx_ba_worker_status` | `(worker_profile_id, status, offered_at)` | Composite |
| `booking_status_histories` | `idx_bsh_booking_timeline` | `(booking_id, created_at ASC)` | Composite Sorted |
| `payments` | `uq_payments_booking` | `(booking_id)` | Unique |
| `payments` | `idx_payments_customer_status` | `(customer_profile_id, status)` | Composite |
| `payment_transactions` | `uq_pt_idempotency` | `(idempotency_key)` | Unique |
| `payment_transactions` | `uq_pt_provider_payment` | `(provider_payment_id)` | Unique |
| `payment_transactions` | `idx_pt_payment` | `(payment_id, status)` | Composite |
| `payment_transactions` | `idx_pt_provider_order` | `(provider_order_id)` | B-Tree |
| `refunds` | `uq_refunds_provider_ref` | `(provider_refund_id)` | Unique |
| `refunds` | `idx_refunds_payment` | `(payment_id, status)` | Composite |
| `reviews` | `uq_reviews_booking` | `(booking_id)` | Unique |
| `reviews` | `idx_reviews_worker` | `(worker_profile_id, is_published, rating)` | Composite |
| `reviews` | `idx_reviews_customer` | `(customer_profile_id)` | B-Tree |
| `notifications` | `idx_notifications_user_unread` | `(user_id, is_read, created_at DESC)` | Composite Sorted |
| `user_devices` | `uq_user_devices_token` | `(fcm_token)` | Unique |
| `user_devices` | `idx_user_devices_user` | `(user_id, is_active)` | Composite |

---

## 6. Active Assignment Constraint & Custom SQL Integration

### 6.1. The Relational Requirement (Constraint A)
The platform must guarantee at the database engine level that **at most one active assignment (`status` IN ('offered', 'accepted')) exists per booking**. Multiple historical records (`rejected`, `timed_out`, `cancelled`) are permitted.

### 6.2. MySQL 8.0 DDL
```sql
ALTER TABLE `booking_assignments`
ADD COLUMN `active_booking_id` VARCHAR(36)
GENERATED ALWAYS AS (
  IF(`status` IN ('offered', 'accepted'), `booking_id`, NULL)
) VIRTUAL;

CREATE UNIQUE INDEX `uq_ba_active_booking`
ON `booking_assignments` (`active_booking_id`);
```

### 6.3. Prisma ORM Coexistence Strategy
Prisma Schema Language does not support `GENERATED ALWAYS AS ... VIRTUAL` natively in PSL syntax. To support this:
1. In `apps/api/prisma/schema.prisma`, the virtual column and unique index are declared with the `@ignore` attribute:
   ```prisma
   activeBookingId String? @unique(map: "uq_ba_active_booking") @map("active_booking_id") @db.VarChar(36) @ignore
   ```
2. The `@ignore` attribute excludes `activeBookingId` from the generated Prisma Client, ensuring that application code cannot attempt write operations (`create` / `update`) against the virtual column.
3. In production and development migrations, the initial migration must be generated using `prisma migrate dev --create-only`. The generated `migration.sql` file will be edited to replace standard column creation with the approved `GENERATED ALWAYS AS ... VIRTUAL` SQL above before application.

---

## 7. Unsupported Prisma Features & Engine-Level Workarounds

| Feature | MySQL 8.0 Requirement | Prisma Support Status | Solution / Workaround |
| :--- | :--- | :--- | :--- |
| **Virtual Generated Columns** | `active_booking_id VARCHAR(36) GENERATED ALWAYS AS ... VIRTUAL` | Not declarable in PSL syntax | Declared with `@ignore` + `@unique` in `schema.prisma`. Implemented via custom SQL migration (`--create-only`). Excluded from Prisma Client mutation types. |
| **Check Constraints** | `CHECK (rating BETWEEN 1 AND 5)`, `CHECK (day_of_week BETWEEN 0 AND 6)`, `CHECK (end_time > start_time)` | Prisma schema does not support `@check` directives | Enforced via application-level validation (Zod schemas) and added to initial migration SQL for engine-level enforcement. |
| **Pessimistic Worker Row Locking** | `SELECT ... FROM worker_profiles WHERE id = :id FOR UPDATE` | Prisma Client does not have native `.findUnique({ lock: 'pessimistic' })` | Executed via Prisma interactive transactions with typed raw SQL: `tx.$queryRaw(Prisma.sql`SELECT id FROM worker_profiles WHERE id = ${workerId} FOR UPDATE`)`. |

---

## 8. Validation Command Results

| Command | Working Directory | Result | Notes |
| :--- | :--- | :--- | :--- |
| `prisma format` | `apps/api` | **SUCCESS** (34ms) | Auto-formatted schema adhering to standard formatting rules. |
| `prisma validate` | `apps/api` | **SUCCESS** | Confirmed valid PSL syntax, relation symmetric names, attributes, and indexes. |
| `prisma generate` | `apps/api` | **SUCCESS** (211ms) | Successfully generated Prisma Client v6.19.3. |
| `tsc --noEmit` | `apps/api` | **SUCCESS** | API package TypeScript typecheck passed with zero compile errors. |
| `tsc` (build) | `apps/api` | **SUCCESS** | API build compiled successfully into `apps/api/dist`. |

---

## 9. Deviations from Approved Database Documents

**Zero unauthorized deviations.**  
- Exactly 21 MVP models implemented.
- Recurring booking models deferred to post-MVP as dictated by Section 4.8 of `DATABASE_ARCHITECTURE.md`.
- All monetary fields use `Decimal` (`@db.Decimal(12, 2)`).
- All temporal fields use millisecond precision (`@db.DateTime(3)`) where specified.
- Snapshots on `Booking` (`address_*`, `pricing_*`) preserve complete historical immutability.
- All 14 enums match the database data dictionary.

---

## 10. Stage 7.2.1: Final Integrity, Locking & Security Architecture Audit

### 10.1. Booking Hard-Deletion Policy & Audit Preservation
- **Relational Reality of `ON DELETE RESTRICT`:** Setting `ON DELETE RESTRICT` on child tables (`booking_assignments`, `booking_status_histories`, `payments`, `reviews`) instructs MySQL InnoDB to reject `DELETE FROM bookings WHERE id = :id` **only if matching child rows exist**. It does **not** inherently mandate or guarantee that child rows exist for every booking (e.g. before initial child rows are committed, or if an orphaned row existed).
- **Strict Dual-Layer No-Hard-Deletion Policy:**
  1. *Database Engine Layer:* All child relationships (`fk_ba_booking`, `fk_bsh_booking`, `fk_payments_booking`, `fk_reviews_booking`) enforce `ON DELETE RESTRICT ON UPDATE CASCADE`.
  2. *Atomic Inception Invariant:* In application code, every booking insertion must be wrapped in an atomic transaction that commits an initial `BookingStatusHistory` record (`to_status: pending`) in the exact same transaction. Once committed, the booking can never be deleted at the database engine level.
  3. *Application Ban on Hard Deletions:* Backend repositories, services, and API controllers are strictly forbidden from exposing or invoking `prisma.booking.delete()` or raw `DELETE FROM bookings`.
  4. *Lifecycle State Mutation:* Booking cancellation is exclusively represented by mutating `bookings.status = 'cancelled'`, updating `cancellation_reason`, `cancelled_by`, and `cancelled_at`, and appending an immutable record to `booking_status_histories`.
  5. *Indelible Historical Preservation:* The entire lifecycle graph—dispatch offer/rejection/timeout histories, state transition audit trails, payment transactions, refund ledgers, and customer reviews—remains permanently intact for financial reconciliation, dispute settlement, and audit compliance.

### 10.2. Real MySQL 8.0 Row-Level Locking & Deterministic Ordering
- **Why `findUniqueOrThrow()` Fails as a Lock:** In MySQL InnoDB under `REPEATABLE READ`, a standard `findUnique()` or `findUniqueOrThrow()` issues a non-locking snapshot read (`SELECT ... FROM ... WHERE id = ?`). It acquires zero row locks (`X` locks). If two concurrent transactions read the same booking simultaneously, both see the same state and execute conflicting mutations.
- **Mandatory Typed Raw Locking:** Exclusive locks must be acquired using `FOR UPDATE` via Prisma typed SQL inside interactive transactions:
  ```typescript
  await tx.$queryRaw(Prisma.sql`SELECT id FROM bookings WHERE id = ${bookingId} FOR UPDATE`);
  ```
- **Deterministic Global Lock Hierarchy:** Whenever multiple resources are locked in a single transaction, locks must be acquired in strict ascending hierarchy order:
  - **Level 1:** `bookings` (`SELECT id FROM bookings WHERE id = :booking_id FOR UPDATE`)
  - **Level 2:** `worker_profiles` (`SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE`)
  - **Level 3:** `payments` (`SELECT id FROM payments WHERE id = :payment_id FOR UPDATE`)
  - **Level 4:** `customer_profiles` (`SELECT id FROM customer_profiles WHERE id = :customer_id FOR UPDATE`)
  This deterministic hierarchy mathematically eliminates deadlock cycles between concurrent dispatch, payment, review, or worker schedule updates.
- **Authoritative Post-Lock State Reads:** Immediately after acquiring the lock, the authoritative row state must be re-queried inside the transaction (do not trust pre-transaction cached or request data).
- **Production Helpers:** Implemented in `apps/api/src/common/utils/locking.ts` (`lockBookingRow`, `lockWorkerProfileRow`, `lockPaymentRow`, `lockBookingAndWorker`, `validateAndDerivePaymentInput`, `validateAndDeriveReviewInput`).

### 10.3. Generated Column Migration Strategy (`BookingAssignment.activeBookingId`)
- **Preserved Design:**
  ```prisma
  activeBookingId String? @unique(map: "uq_ba_active_booking") @map("active_booking_id") @ignore @db.VarChar(36)
  ```
- **Prisma Behavioral Reality:** Prisma Migrate treats `active_booking_id` as an ordinary nullable column; `@ignore` affects only Prisma Client types. Prisma does **not** understand or automatically preserve generated column expressions.
- **Strict Prohibition of `prisma db push`:** `prisma db push` compares the PSL schema with the live database. Because PSL has no concept of `GENERATED ALWAYS AS`, running `db push` will attempt to drop the generated expression or alter the column into an ordinary column. `prisma db push` is strictly prohibited.
- **Exact Custom Migration SQL:** In the generated `migration.sql` from `prisma migrate dev --create-only`, replace the column definition:
  ```sql
  -- Inside CREATE TABLE `booking_assignments`:
  `active_booking_id` VARCHAR(36) GENERATED ALWAYS AS (
    IF(`status` IN ('offered', 'accepted'), `booking_id`, NULL)
  ) VIRTUAL,
  UNIQUE INDEX `uq_ba_active_booking`(`active_booking_id`),
  ```
- **Preservation in Future Migrations:** When future migrations modify other columns, Prisma generates targeted `ALTER TABLE` statements for those specific columns. However, every future migration must be reviewed in `--create-only` mode to confirm `active_booking_id` is not modified.
- **Verification Procedure via MySQL Information Schema:**
  Execute immediately after applying the migration:
  ```sql
  -- 1. Verify virtual generated column expression
  SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, EXTRA, GENERATION_EXPRESSION
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'booking_assignments'
    AND COLUMN_NAME = 'active_booking_id';
  -- Expected: EXTRA = 'VIRTUAL GENERATED', GENERATION_EXPRESSION contains status IN ('offered', 'accepted')

  -- 2. Verify unique index
  SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, COLUMN_NAME
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'booking_assignments'
    AND INDEX_NAME = 'uq_ba_active_booking';
  -- Expected: NON_UNIQUE = 0, COLUMN_NAME = 'active_booking_id'
  ```

### 10.4. Payment and Review Ownership Integrity
- **Why Independent Foreign Keys Are Insufficient:** `Payment` has independent foreign keys to `Booking` and `CustomerProfile`. `Review` has independent foreign keys to `Booking`, `CustomerProfile`, and `WorkerProfile`. Independent foreign keys only guarantee that referenced records exist; they cannot prevent cross-customer or cross-worker ownership mismatches.
- **Why Composite Foreign Keys Cannot Fully Solve This:** `Booking` has no `worker_profile_id` column because assignments are M:N dispatch attempts. A composite foreign key cannot link `Review.workerProfileId` to the booking's worker without introducing duplicate mutable state into `Booking`.
- **Authoritative Validation & Derivation Rules (Inside Transaction):**
  1. *Payment Creation:*
     - Lock `bookings` row (`SELECT ... FOR UPDATE`).
     - Verify authenticated customer owns the booking (`booking.customerProfileId === authCustomerId`).
     - Verify booking is not cancelled.
     - Verify requested payment amount matches authoritative `booking.totalAmount`.
     - Derive `customerProfileId` directly from `booking.customerProfileId` (never from user input).
  2. *Review Creation:*
     - Lock `bookings` row (`SELECT ... FOR UPDATE`).
     - Verify `booking.status === 'completed'`.
     - Verify authenticated customer owns the booking (`booking.customerProfileId === authCustomerId`).
     - Query `booking_assignments` where `booking_id = booking.id AND status = 'accepted'`.
     - Verify an accepted assignment exists and its `workerProfileId` matches the reviewed worker.
     - Verify no existing review exists (`uq_reviews_booking` + application check).
     - Derive `customerProfileId` and `workerProfileId` directly from the validated booking and accepted assignment.

### 10.5. KYC & Sensitive Data Protection Architecture
- **Distinction Between Legal Requirements and Security Recommendations:**
  - *Legally Verified Scope:* Compliance with the general data minimization, storage limitation, and purpose specification principles of applicable privacy frameworks (such as the Digital Personal Data Protection Act 2023). Formal legal counsel must verify jurisdiction-specific requirements for identity documents (such as Aadhaar storage guidelines) prior to commercial launch.
  - *Security Recommendations & Architectural Safeguards:*
    1. **At-Rest Field Encryption:** Document numbers (`WorkerVerificationDocument.documentNumber`) must be encrypted at rest (AES-256-GCM) with application-level envelope encryption.
    2. **Strict Masking:** Ordinary user interfaces and API responses must only display masked representations (e.g., retaining only the last 4 characters: `•••• •••• 1234`). Full document numbers are never returned in public or customer APIs.
    3. **Private Object Storage:** Identity document files uploaded to Firebase Storage must reside in private, non-public buckets (`kyc/workers/{workerId}/...`) with all public read access blocked.
    4. **Short-Lived Signed URLs:** Download/view access is granted exclusively via dynamic, short-lived signed URLs (15-minute expiration) generated by an authenticated admin service.
    5. **Role-Based Access Control (RBAC):** `WorkerVerificationDocument` records must never be joined or exposed to customer-facing endpoints. Access is restricted to authorized admin reviewers and the document owner (masked view only).
    6. **Audit Logging & Retention:** Every access event to view or verify a document must be recorded in administrative audit logs. Documents must be scheduled for deletion/anonymization following worker offboarding or rejected applications past the appeal window.

### 10.6. Customer Default Address Single-Active Strategy
- **Requirement:** A customer can maintain multiple saved addresses, but at most one active address (`deleted_at IS NULL`) can have `is_default = true`.
- **Enforcement Strategy:**
  1. *Primary Pattern (Application Interactive Transaction):*
     ```typescript
     await prisma.$transaction(async (tx) => {
       await tx.customerAddress.updateMany({
         where: { customerProfileId, isDefault: true, deletedAt: null },
         data: { isDefault: false },
       });
       await tx.customerAddress.update({
         where: { id: targetAddressId },
         data: { isDefault: true },
       });
     });
     ```
  2. *Database Constraint Option (MySQL 8.0 Virtual Column):*
     ```sql
     ALTER TABLE `customer_addresses`
     ADD COLUMN `active_default_customer_id` VARCHAR(36)
     GENERATED ALWAYS AS (
       IF(`is_default` = 1 AND `deleted_at` IS NULL, `customer_profile_id`, NULL)
     ) VIRTUAL;

     CREATE UNIQUE INDEX `uq_cust_addr_active_default`
     ON `customer_addresses` (`active_default_customer_id`);
     ```

---

## 11. Custom Migration SQL & Verified CHECK Constraints

When approved to generate the initial database migration, the following exact SQL must be used to customize `migration.sql`:

```sql
-- ==============================================================================
-- 1. Virtual Generated Column for Active Assignment Constraint (Constraint A)
-- ==============================================================================
-- Inside CREATE TABLE `booking_assignments`, replace:
--   `active_booking_id` VARCHAR(36) NULL,
-- with:
--   `active_booking_id` VARCHAR(36) GENERATED ALWAYS AS (
--     IF(`status` IN ('offered', 'accepted'), `booking_id`, NULL)
--   ) VIRTUAL,

-- ==============================================================================
-- 2. MySQL 8.0 CHECK Constraints (Verified Against Prisma Schema Mappings)
-- ==============================================================================

-- Trust & Safety: Review rating must be an integer between 1 and 5
ALTER TABLE `reviews` 
ADD CONSTRAINT `chk_reviews_rating` CHECK (`rating` BETWEEN 1 AND 5);

-- Worker Availability: day_of_week between 0 (Sunday) and 6 (Saturday)
ALTER TABLE `worker_availability` 
ADD CONSTRAINT `chk_wa_day_of_week` CHECK (`day_of_week` BETWEEN 0 AND 6);

-- Worker Availability: Recurring shift end time must be greater than start time
ALTER TABLE `worker_availability` 
ADD CONSTRAINT `chk_wa_time_order` CHECK (`end_time` > `start_time`);

-- Worker Availability Exceptions:
-- Full-day leave/unavailable (both NULL) OR custom hours (both NOT NULL and end > start)
ALTER TABLE `worker_availability_exceptions` 
ADD CONSTRAINT `chk_wae_time_order` CHECK (
  (
    `exception_type` IN ('leave', 'unavailable')
    AND `start_time` IS NULL
    AND `end_time` IS NULL
  )
  OR
  (
    `exception_type` = 'custom_hours'
    AND `start_time` IS NOT NULL
    AND `end_time` IS NOT NULL
    AND `end_time` > `start_time`
  )
);

-- Catalog Services: Positive minimum and estimated durations
ALTER TABLE `services` 
ADD CONSTRAINT `chk_services_durations` CHECK (
  `estimated_duration_minutes` > 0 AND 
  `minimum_duration_minutes` > 0
);

-- Service Pricing: Non-negative rates and valid temporal ranges
ALTER TABLE `service_pricing` 
ADD CONSTRAINT `chk_sp_base_price` CHECK (`base_price` >= 0);

ALTER TABLE `service_pricing` 
ADD CONSTRAINT `chk_sp_tax_rate` CHECK (`tax_rate_percent` >= 0 AND `tax_rate_percent` <= 100);

ALTER TABLE `service_pricing` 
ADD CONSTRAINT `chk_sp_dates` CHECK (`effective_to` IS NULL OR `effective_to` > `effective_from`);

-- Bookings: Scheduled timeline ordering and non-negative financial snapshots
ALTER TABLE `bookings` 
ADD CONSTRAINT `chk_bookings_time_order` CHECK (`scheduled_end_time` > `scheduled_start_time`);

ALTER TABLE `bookings` 
ADD CONSTRAINT `chk_bookings_duration` CHECK (`estimated_duration_minutes` > 0);

ALTER TABLE `bookings` 
ADD CONSTRAINT `chk_bookings_amounts` CHECK (
  `base_price` >= 0 AND 
  `tax_amount` >= 0 AND 
  `discount_amount` >= 0 AND 
  `total_amount` >= 0
);

-- Payments: Non-negative values and refunded amount cannot exceed paid amount
ALTER TABLE `payments` 
ADD CONSTRAINT `chk_payments_amounts` CHECK (
  `total_amount` >= 0 AND 
  `paid_amount` >= 0 AND 
  `refunded_amount` >= 0 AND 
  `refunded_amount` <= `paid_amount`
);

-- Payment Transactions & Refunds: Strictly positive transaction amounts
ALTER TABLE `payment_transactions` 
ADD CONSTRAINT `chk_pt_amount` CHECK (`amount` > 0);

ALTER TABLE `refunds` 
ADD CONSTRAINT `chk_refunds_amount` CHECK (`amount` > 0);
```

---

## 12. Migration Execution Instructions

When authorized to proceed with Stage 7.3:
1. Run:
   ```bash
   pnpm --filter @house-boy/api exec prisma migrate dev --create-only --name init_mvp_schema
   ```
2. Open `apps/api/prisma/migrations/<timestamp>_init_mvp_schema/migration.sql`.
3. In `CREATE TABLE booking_assignments`, replace `` `active_booking_id` VARCHAR(36) NULL `` with the virtual generated column expression defined above.
4. Append the CHECK constraints defined in Section 11 to the end of `migration.sql`.
5. Execute the verification procedure against MySQL `information_schema` immediately after migration deployment.
