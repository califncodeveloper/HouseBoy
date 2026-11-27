# House Boy — Database Architecture Specification

## 1. Executive Summary & Architectural Vision

House Boy is a dual-sided home-services booking platform connecting residential and commercial customers with vetted service professionals (workers). The platform is modeled after industry-grade on-demand service ecosystems (e.g., Pronto, HomeTriangle, TaskRabbit, Urban Company).

This document establishes the relational data architecture using **MySQL 8.0** and prepares the groundwork for **Prisma ORM** mapping without compromising relational rigor, referential integrity, financial auditability, or horizontal scalability.

### Architectural Core Principles
1. **Financial Immutability & Traceability:** Prices, addresses, and line-item totals captured at booking creation must remain immutable regardless of subsequent updates to master catalogs or customer address books.
2. **Strict Identity Decoupling:** Authentication credentials (Firebase UID) are segregated from business entity personas (Customer and Worker). A single physical person may consume services as a customer and deliver services as an approved worker under a single identity with independent role lifecycles.
3. **Pessimistic Worker Resource Locking & Concurrency Control:** Worker dispatch and booking assignment strictly lock the target `worker_profiles` record (`SELECT ... FOR UPDATE`) to serialize scheduling mutations across concurrent transactions and eliminate double-booking. Locking a booking row alone is recognized as insufficient.
4. **Third-Party Provider Agnosticism:** Payment gateways (Razorpay), notification dispatchers (Firebase Cloud Messaging), and file storage (Firebase Storage) are integrated via provider-tagged transaction and document tables, avoiding deep architectural vendor lock-in.
5. **No Loss of Audit History:** All state mutations (bookings, worker verification, assignments, and payments) are recorded in dedicated, append-only history tables.
6. **Definitive MVP Scope (21 Core Entities):** The initial relational architecture consists of exactly 21 core entities. Advanced constructs such as recurring booking schedules are explicitly planned as post-MVP capabilities.

---

## 2. Technology Stack & Database Standards

| Layer / Concern | Technology / Standard | Justification / Rules |
| :--- | :--- | :--- |
| **RDBMS Engine** | MySQL 8.0.x (InnoDB Engine) | ACID transactions, foreign keys, row-level locking, generated columns, and JSON support. |
| **Character Set & Collation** | `utf8mb4` / `utf8mb4_0900_ai_ci` | Complete multilingual support, emoji compatibility, standard Unicode sorting. |
| **ORM** | Prisma 5.x+ (Node.js / TypeScript) | Type-safe query generation, schema migrations, and declarative relation modeling. |
| **Primary Key (PK) Strategy** | `VARCHAR(36)` (UUID v4) or `VARCHAR(30)` (CUID) | Prevents enumeration attacks across distributed public APIs; compatible with Prisma client-side ID generation. |
| **Monetary Amounts** | `DECIMAL(12, 2)` (e.g., 9999999999.99) | Absolute financial precision. **Never** use `FLOAT` or `DOUBLE` for monetary values. |
| **Geographic Coordinates** | `DECIMAL(10, 7)` for Lat/Long | Precision to ~1.1 cm at the equator; compatible with distance calculations and Prisma without requiring MySQL GIS extensions initially. |
| **Temporal Data** | `DATETIME(3)` stored strictly in **UTC** | Millisecond precision. Timestamps must be recorded in UTC and converted to local time zones (e.g., IST `Asia/Kolkata`) at the presentation layer. |
| **Audit Timestamps** | `created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)`<br>`updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)` | Native database-enforced tracking on all mutable tables. |
| **Soft Deletion** | `deleted_at DATETIME(3) NULL` | Applied to master data (Categories, Services, Addresses, Users). Operational histories and financial transactions are never deleted. |

---

## 3. High-Level Domain Boundaries & Module Topology

The database architecture is partitioned into seven discrete domain modules with clear ownership and foreign key dependency rules.

```
                    +--------------------------------+
                    |    Auth & Identity Domain      |
                    | (User, UserRole, Profiles,     |
                    |  Verification Documents)       |
                    +---------------+----------------+
                                    |
            +-----------------------+-----------------------+
            |                                               |
            v                                               v
+-----------------------+                       +-----------------------+
|  Customer Domain      |                       |  Worker Domain        |
|  - CustomerProfile    |                       |  - WorkerProfile      |
|  - CustomerAddress    |                       |  - WorkerAvailability |
|                       |                       |  - WorkerException    |
+-----------+-----------+                       +-----------+-----------+
            |                                               |
            |       +-------------------------------+       |
            +------>|   Catalog & Pricing Domain    |<------+
                    |   - ServiceCategory           |
                    |   - Service                   |
                    |   - ServicePricing            |
                    |   - WorkerService             |
                    +---------------+---------------+
                                    |
                                    v
                    +-------------------------------+
                    |   Booking & Dispatch Domain   |
                    |   - Booking                   |
                    |   - BookingAssignment         |
                    |   - BookingStatusHistory      |
                    +---------------+---------------+
                                    |
            +-----------------------+-----------------------+
            |                                               |
            v                                               v
+-----------------------+                       +-----------------------+
|  Billing & Payments   |                       |  Trust & Engagement   |
|  - Payment            |                       |  - Review             |
|  - PaymentTransaction |                       |  - Notification       |
|  - Refund             |                       |  - UserDevice         |
+-----------------------+                       +-----------------------+
```

---

## 4. Domain Module Specifications

### 4.1. Auth, Identity & Role Management
- **`users`**: The central identity root. Stores authentication anchoring via `firebase_uid` (indexed and unique), primary contact details (`email`, `phone`), and overall operational state (`active`, `inactive`, `suspended`, `pending`).
- **`user_roles`**: Many-to-many join entity between `users` and available system roles (`customer`, `worker`, `admin`). This prevents brittle bitmasks or CSV columns and allows a user to register as a customer while simultaneously applying to become a service worker.
- **`customer_profiles`**: Holds customer-specific metadata, emergency contacts, and preferences. Directly references `users.id` with a unique 1:1 foreign key.
- **`worker_profiles`**: Holds worker professional details, vetting status (`pending`, `approved`, `rejected`, `suspended`), total experience, bio, current active status, and aggregate rating metrics.
- **`worker_verification_documents`**: Stores audit logs and URLs of worker identity and compliance documents (e.g., Aadhaar, Driving License, Police Clearance Certificate, Trade Certificates) stored in Firebase Storage, along with admin verification notes and approval timestamps.

### 4.2. Catalog, Services & Temporal Pricing
- **`service_categories`**: Hierarchical or flat grouping of services (e.g., "Plumbing", "Home Cleaning", "Electrical"). Supports soft deactivation to prevent breaking historical records.
- **`services`**: Specific offerings within a category (e.g., "Deep Kitchen Cleaning", "Ceiling Fan Repair"). Defines standard duration, minimum booking duration, and active status.
- **`service_pricing`**: Temporal pricing model. Stores base prices, pricing models (`hourly`, `fixed`, `unit`), effective date ranges (`effective_from`, `effective_to`), and status. This guarantees historical price auditing while supporting upcoming price adjustments.
- **`worker_services`**: Many-to-many join table between `worker_profiles` and `services`. Records which approved workers are qualified, equipped, and authorized to fulfill specific service types.

### 4.3. Customer Address Management & Snapshots
- **`customer_addresses`**: Customer's saved address book (e.g., "Home", "Office", "Parents' Place"). Supports geographic coordinates, landmarks, city, postal code, and a single default address flag per customer.
- **Address Immutability Rule:** Changing or deleting a saved address in `customer_addresses` must **never** mutate historical bookings. The `bookings` entity stores a complete, denormalized snapshot of the address at the moment of booking (`address_snapshot_line`, `city`, `postal_code`, `latitude`, `longitude`, `landmark`).

### 4.4. Worker Availability & Scheduling
- **`worker_availability`**: Defines the recurring weekly working schedule for a worker (day of week: 0 for Sunday to 6 for Saturday, `start_time`, `end_time`, and slot active flag).
- **`worker_availability_exceptions`**: Models temporary schedule adjustments, leaves, holidays, sick days, or emergency block-outs for specific calendar dates.
- **Buffer & Travel Times:** Worker booking queries account for configurable buffer times (e.g., 30-45 minutes travel time between consecutive jobs).

### 4.5. Booking Lifecycle, Dispatch & Concurrency Control
- **`bookings`**: The central transactional entity. Connects one customer, one service, scheduled time windows, address snapshot, price snapshot, cancellation terms, and current lifecycle status (`pending`, `confirmed`, `assigned`, `accepted`, `in_progress`, `completed`, `cancelled`).
- **`booking_assignments`**: Represents dispatch attempts to workers. A booking can undergo multiple assignment attempts (e.g., offered to Worker A who rejects or times out, then offered to Worker B).
  - *Constraint A (Single Active Assignment per Booking):* Enforced at schema level via a virtual generated column `active_booking_id` with unique index `uq_ba_active_booking` (recommended for MVP to prevent cross-booking pointer corruption and eliminate circular foreign keys).
  - *Constraint B (Non-Overlapping Worker Assignments):* Enforced transactionally by acquiring an exclusive row lock on `worker_profiles` (`SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE`), serializing all schedule mutations (assignments, weekly shifts, leaves, cancellations) for that worker, followed by authoritative state revalidation and interval overlap checks with travel buffers. Locking the booking alone is insufficient.
- **Authoritative State Revalidation Workflow:** Inside every mutation transaction, locks are acquired in strict deterministic order (`Bookings` $\rightarrow$ `WorkerProfiles`), followed by re-reading the authoritative booking and assignment states from the database. Any pre-transaction check serves strictly as an optimization, never authoritative validation.
- **`booking_status_histories`**: Immutable audit log capturing every state change, the actor initiating the change (Customer, Worker, Admin, or System Cron), the timestamp, and transition remarks.

### 4.6. Payments, Billing & Refunds
- **`payments`**: The parent billing entity for a booking. Tracks the required payable amount, net currency, and composite payment state (`pending`, `processing`, `paid`, `failed`, `refunded`).
- **`payment_transactions`**: Individual payment gateway attempts. Stores Razorpay order IDs, payment IDs, signatures, transaction fee breakdowns, and idempotency keys to eliminate double-charges on network retries.
- **`refunds`**: Detailed breakdown of partial or complete refunds initiated against a successful payment, including Razorpay refund IDs, reason codes, and approval metadata.

### 4.7. Trust, Safety & Engagement
- **`reviews`**: Two-sided or customer-to-worker rating and review record. Strictly bound 1:1 to a completed booking via a unique constraint on `booking_id`.
- **`notifications`**: Persistent operational notifications delivered to users (e.g., booking confirmation, worker en route, payment receipt).
- **`user_devices`**: Device registration tokens (FCM) mapped to users for mobile push notifications.

### 4.8. Future Extensibility & Recurring Bookings (Deferred to Post-MVP)
- **Recurring Bookings Scope:** The initial release (MVP) intentionally excludes recurring bookings to maintain architectural simplicity and eliminate complex subscription state machinery. The MVP schema strictly consists of **21 active entities**.
- **Future Blueprint:** When recurring services are introduced, a parent `RecurringBookingSchedule` template entity will be added to generate individual standard `bookings` records within a rolling 7-day window. Individual generated bookings will remain standard `bookings` rows.

---

## 5. Data Ownership, Boundaries & Foreign Key Cascades

Referential integrity must balance data consistency with historical preservation:

1. **Strict Restrict (`ON DELETE RESTRICT`) for Audit & Financial Nodes:**
   - Deleting a `users` row is restricted if historical `bookings`, `payments`, or `reviews` exist.
   - Deleting a `services` or `service_categories` row is restricted if referenced by historical `bookings` or active `worker_services`.
   - `bookings` enforces `ON DELETE RESTRICT` on all dependent tables (`booking_assignments`, `booking_status_histories`, `payments`, `reviews`) combined with an application-level no-hard-deletion policy. Cancellation is represented strictly by status mutations (`status = 'cancelled'`), preserving all assignment attempts, status transition timelines, payment transactions, and reviews.
   - Master data retirement uses soft deletion (`deleted_at IS NOT NULL`).

2. **Cascaded Deletions (`ON DELETE CASCADE`) for Tightly Bound Sub-Entities:**
   - Removing an unverified/draft worker profile cascades to `worker_verification_documents`, `worker_availability`, and `worker_services`.
   - Removing a user cascades to `user_roles` and `user_devices`.

3. **Snapshots for Point-in-Time Decoupling:**
   - `bookings` does not join `service_pricing` or `customer_addresses` to reconstruct past financial/location details. All rates, line-item totals, customer contact numbers, and delivery addresses are snapshotted into `bookings` columns at creation.

---

## 6. Security, Compliance & PII Protection

1. **PCI-DSS Compliance (Zero Cardholder Data):**
   - The database **never** stores Credit/Debit Card Numbers (PAN), CVVs, Expiry Dates, UPI PINs, or Net Banking credentials.
   - Only gateway-generated tokens (`razorpay_order_id`, `razorpay_payment_id`, `razorpay_refund_id`) and payment method summaries (e.g., `card`, `upi`, `netbanking`, `last4`) are persisted.

2. **PII Protection & Data Privacy (Security Safeguards):**
   - Customer phone numbers, email addresses, and home addresses constitute Personally Identifiable Information (PII).
   - Database connections enforce TLS/SSL in transit (`require_secure_transport=ON`).
   - At-rest encryption (InnoDB tablespace encryption via keyring plugin) must be enabled on production instances. Field-level encryption (AES-256-GCM) is recommended for sensitive document numbers (`WorkerVerificationDocument.documentNumber`).
   - Sensitive worker documents (e.g., national identity cards) are stored in private Firebase Storage buckets with zero public access. The API provides short-lived signed URLs (15-minute expiration) generated dynamically by authorized admin endpoints; the database stores only the bucket path and document hash.
   - Formal legal review must verify jurisdiction-specific document handling and retention mandates prior to production deployment.

3. **Admin Role Isolation:**
   - The `admin` role can never be self-assigned during user registration. Registration endpoints strictly bind users to `customer` or `worker` roles.
   - Admin role assignment requires an authenticated admin mutation or secure backend bootstrap script.
