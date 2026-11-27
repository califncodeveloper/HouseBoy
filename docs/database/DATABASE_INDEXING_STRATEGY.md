# House Boy — Database Indexing Strategy & Query Optimization

This document outlines the indexing philosophy, concrete index specifications, composite index designs, and query execution optimizations for MySQL 8.0 and Prisma.

---

## 1. Indexing Principles & Guidelines

1. **Leftmost Prefix Rule:** All composite indexes are ordered strictly by:
   - High-cardinality equality filter columns first.
   - Low-cardinality equality filter columns second.
   - Range filters (`BETWEEN`, `>`, `<`) or sort order (`ORDER BY`) columns last.
2. **Covering Indexes:** Where performance is critical (such as customer booking lists or worker availability checks), composite indexes cover the primary filter and sort columns to satisfy queries directly from the B-Tree index without accessing the clustered index page.
3. **Avoid Over-Indexing High-Throughput Write Tables:** Write-heavy append-only tables (like `booking_status_histories` and `notifications`) maintain only the minimum necessary indexes to avoid index rebalancing overhead on every insert.
4. **Enforce Business Constraints via Unique Indexes:** Uniqueness is guaranteed at the storage engine level (e.g., `idempotency_key`, `firebase_uid`, `booking_reference`, `provider_payment_id`, and `(user_id, role)`).

---

## 2. Table-by-Table Index Registry

### 2.1. Identity & Auth Domain

| Table | Index Name | Columns | Index Type | Query / Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `users` | `PRIMARY` | `(id)` | BTREE (Clustered) | Primary Key lookups. |
| `users` | `uq_users_firebase_uid` | `(firebase_uid)` | BTREE (Unique) | Auth token validation on every authenticated request. |
| `users` | `uq_users_email` | `(email)` | BTREE (Unique) | Email login and registration duplicate prevention. |
| `users` | `uq_users_phone` | `(phone)` | BTREE (Unique) | Phone OTP login and registration duplicate prevention. |
| `users` | `idx_users_status` | `(status)` | BTREE | Admin filtering of suspended/pending users. |
| `user_roles` | `PRIMARY` | `(id)` | BTREE (Clustered) | Role assignment record lookup. |
| `user_roles` | `uq_user_roles_user_role`| `(user_id, role)` | BTREE (Unique) | Prevents duplicate role assignment to the same user. |
| `user_roles` | `idx_user_roles_role` | `(role)` | BTREE | Admin role listing (find all workers or all admins). |
| `customer_profiles` | `uq_customer_profiles_user_id` | `(user_id)` | BTREE (Unique) | 1:1 user to customer profile resolution. |
| `worker_profiles` | `uq_worker_profiles_user_id` | `(user_id)` | BTREE (Unique) | 1:1 user to worker profile resolution. |
| `worker_profiles` | `idx_worker_verification` | `(verification_status, is_available)` | BTREE (Composite) | Worker matchmaking pipeline: quickly filters approved and currently available service workers. |
| `worker_profiles` | `idx_worker_rating` | `(average_rating DESC, total_completed_jobs DESC)` | BTREE (Composite) | Worker ranking algorithms and top-rated worker feeds. |
| `worker_verification_documents` | `idx_wvd_worker_status` | `(worker_profile_id, status)` | BTREE (Composite) | Admin review panel loading pending documents per worker. |

---

### 2.2. Catalog & Worker Qualification Domain

| Table | Index Name | Columns | Index Type | Query / Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `service_categories` | `uq_service_categories_slug` | `(slug)` | BTREE (Unique) | URL routing and slug lookups. |
| `service_categories` | `idx_service_categories_active` | `(is_active, display_order ASC)` | BTREE (Composite) | Customer app home screen loading active categories in display order. |
| `services` | `uq_services_slug` | `(slug)` | BTREE (Unique) | Service deep link and API resolution. |
| `services` | `idx_services_category` | `(category_id, is_active)` | BTREE (Composite) | Category service catalog screen. |
| `service_pricing` | `idx_service_pricing_lookup` | `(service_id, is_active, effective_from, effective_to)` | BTREE (Composite) | Fetches the valid price for a given service at a specific timestamp. |
| `worker_services` | `uq_worker_services_pair` | `(worker_profile_id, service_id)` | BTREE (Unique) | Prevents duplicate skill mappings. |
| `worker_services` | `idx_worker_services_service`| `(service_id, is_active, worker_profile_id)` | BTREE (Composite) | Critical dispatch query: find all active workers qualified for a requested service. |

---

### 2.3. Scheduling & Availability Domain

| Table | Index Name | Columns | Index Type | Query / Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `worker_availability` | `idx_wa_worker_day` | `(worker_profile_id, day_of_week, is_active)` | BTREE (Composite) | Fetches weekly shift times for a specific worker on a specific day. |
| `worker_availability_exceptions` | `idx_wae_worker_date` | `(worker_profile_id, exception_date)` | BTREE (Composite) | Checks if a candidate worker has leave or custom hours on a target booking date. |
| `customer_addresses`| `idx_cust_addr_customer` | `(customer_profile_id, is_default, deleted_at)` | BTREE (Composite) | Fast lookup of customer addresses and default selection. |
| `customer_addresses`| `idx_cust_addr_geo` | `(latitude, longitude)` | BTREE (Composite) | Proximity queries and regional boundary mapping. |

---

### 2.4. Booking & Dispatch Domain (High-Traffic Core)

| Table | Index Name | Columns | Index Type | Query / Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `bookings` | `uq_bookings_reference` | `(booking_reference)` | BTREE (Unique) | Public search, SMS tracking links, and customer support lookups. |
| `bookings` | `idx_bookings_customer_history` | `(customer_profile_id, status, scheduled_date DESC)` | BTREE (Composite) | Customer app "My Bookings" screen with status filters (Upcoming vs Completed). |
| `bookings` | `idx_bookings_schedule_conflict`| `(scheduled_date, scheduled_start_time, scheduled_end_time, status)` | BTREE (Composite) | Conflict detection query to check busy timeslots. |
| `bookings` | `idx_bookings_admin_search` | `(status, scheduled_date, service_id)` | BTREE (Composite) | Admin dispatch dashboard filtering by status and service date. |
| `booking_assignments` | `uq_ba_active_booking` | `(active_booking_id)` | BTREE (Unique) | Enforces Constraint A: at most one worker holds an active (`offered` or `accepted`) assignment per booking. |
| `booking_assignments` | `idx_ba_booking_status` | `(booking_id, status)` | BTREE (Composite) | Resolves the current active worker offer for a booking. |
| `booking_assignments` | `idx_ba_worker_schedule`| `(worker_profile_id, status, expires_at)` | BTREE (Composite) | Checks pending job offers waiting for worker acceptance; identifies expired offers. |
| `booking_status_histories` | `idx_bsh_booking_timeline` | `(booking_id, created_at ASC)` | BTREE (Composite) | Renders complete chronological audit trail on booking details screen. |

---

### 2.5. Billing, Payments & Trust Domain

| Table | Index Name | Columns | Index Type | Query / Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `payments` | `uq_payments_booking` | `(booking_id)` | BTREE (Unique) | Guarantees exactly one payment record per booking. |
| `payments` | `idx_payments_customer_status` | `(customer_profile_id, status)` | BTREE (Composite) | Customer invoice and billing history list. |
| `payment_transactions` | `uq_pt_idempotency` | `(idempotency_key)` | BTREE (Unique) | Prevents double billing on duplicate requests. |
| `payment_transactions` | `uq_pt_provider_payment` | `(provider_payment_id)` | BTREE (Unique) | Razorpay webhook verification and settlement reconciliation. |
| `payment_transactions` | `idx_pt_provider_order` | `(provider_order_id)` | BTREE | Webhook order lookup when gateway notifies payment completion. |
| `refunds` | `uq_refunds_provider_ref` | `(provider_refund_id)` | BTREE (Unique) | Razorpay refund webhook processing and duplicate refund prevention. |
| `reviews` | `uq_reviews_booking` | `(booking_id)` | BTREE (Unique) | Guarantees at most one review per completed booking. |
| `reviews` | `idx_reviews_worker` | `(worker_profile_id, is_published, rating)` | BTREE (Composite) | Worker public profile: calculates average rating and lists approved reviews. |
| `notifications` | `idx_notifications_user_unread` | `(user_id, is_read, created_at DESC)` | BTREE (Composite) | Unread notification badge counter and chronological inbox view. |
| `user_devices` | `uq_user_devices_token` | `(fcm_token)` | BTREE (Unique) | Prevents multiple registrations of the same push token. |
| `user_devices` | `idx_user_devices_user` | `(user_id, is_active)` | BTREE (Composite) | Dispatches push notifications to all active devices of a user. |

---

## 3. High-Performance Query Optimization Scenarios

### Scenario A: Worker Availability & Slot Conflict Detection
When a customer requests a service at `2026-12-01 10:00:00 UTC` for `estimated_duration = 120 minutes`:

```sql
-- Step 1: Find candidate workers qualified for service_id with approved status
SELECT ws.worker_profile_id 
FROM worker_services ws
JOIN worker_profiles wp ON ws.worker_profile_id = wp.id
WHERE ws.service_id = :service_id 
  AND ws.is_active = 1
  AND wp.verification_status = 'approved'
  AND wp.is_available = 1

-- Step 2: Filter workers working on that day of week (e.g. Tuesday = 2)
  AND EXISTS (
    SELECT 1 FROM worker_availability wa
    WHERE wa.worker_profile_id = ws.worker_profile_id
      AND wa.day_of_week = 2
      AND wa.is_active = 1
      AND wa.start_time <= '10:00:00'
      AND wa.end_time >= '12:00:00'
  )

-- Step 3: Exclude workers on leave on that date
  AND NOT EXISTS (
    SELECT 1 FROM worker_availability_exceptions wae
    WHERE wae.worker_profile_id = ws.worker_profile_id
      AND wae.exception_date = '2026-12-01'
      AND wae.exception_type IN ('leave', 'unavailable')
  )

-- Step 4: Exclude workers with overlapping active bookings (with 30-min buffer)
  AND NOT EXISTS (
    SELECT 1 
    FROM booking_assignments ba
    JOIN bookings b ON ba.booking_id = b.id
    WHERE ba.worker_profile_id = ws.worker_profile_id
      AND ba.status IN ('offered', 'accepted')
      AND b.status IN ('confirmed', 'assigned', 'accepted', 'in_progress')
      AND b.scheduled_start_time < '2026-12-01 12:30:00'  -- job end + 30m buffer
      AND b.scheduled_end_time > '2026-12-01 09:30:00'    -- job start - 30m buffer
  );
```

**Optimization Impact:**
By leveraging `idx_worker_services_service`, `idx_wa_worker_day`, `idx_wae_worker_date`, and `idx_ba_worker_schedule`, MySQL executes this multi-condition exclusion query using index lookups without full table scans.

---

### Scenario A2: Worker Assignment Concurrency, State Revalidation & Availability Mutation Locking
Every operation affecting a worker's schedule (dispatch, acceptance, reassignment, rescheduling, cancellation, weekly shift changes, or leave creation) locks the worker's record to serialize operations. For assignment dispatch:

```sql
-- Step 1: Lock the booking record first (strict deterministic lock ordering)
SELECT id, status FROM bookings 
WHERE id = :booking_id 
FOR UPDATE;

-- Step 2: Lock the worker profile record (serializes all schedule mutations for this worker)
SELECT id FROM worker_profiles 
WHERE id = :worker_id 
FOR UPDATE;

-- Step 3: Authoritative state revalidation inside the transaction
-- Re-verify booking status (ensure customer did not cancel while waiting for lock)
-- For acceptance: verify assignment is still 'offered' and NOW() <= expires_at

-- Step 4: Verify weekly shifts in worker_availability (IST local working hours)
SELECT id FROM worker_availability
WHERE worker_profile_id = :worker_id
  AND day_of_week = :local_day_of_week
  AND is_active = 1
  AND start_time <= :local_start_time
  AND end_time >= :local_end_time;

-- Step 5: Verify absence of date-specific leaves in worker_availability_exceptions
SELECT id FROM worker_availability_exceptions
WHERE worker_profile_id = :worker_id
  AND exception_date = :scheduled_date
  AND exception_type IN ('leave', 'unavailable');

-- Step 6: Check for any overlapping active bookings for this worker (including 30-min travel buffer)
SELECT b.id, b.scheduled_start_time, b.scheduled_end_time
FROM booking_assignments ba
JOIN bookings b ON ba.booking_id = b.id
WHERE ba.worker_profile_id = :worker_id
  AND ba.status IN ('offered', 'accepted')
  AND b.status IN ('confirmed', 'assigned', 'accepted', 'in_progress')
  AND b.scheduled_start_time < :new_booking_end_plus_buffer
  AND b.scheduled_end_time   > :new_booking_start_minus_buffer;

-- Step 7: If all checks pass, perform atomic mutations:
INSERT INTO booking_assignments (id, booking_id, worker_profile_id, status, expires_at)
VALUES (:assignment_id, :booking_id, :worker_id, 'offered', :expiration_time);

UPDATE bookings SET status = 'assigned' WHERE id = :booking_id;
COMMIT;
```

**Optimization & Concurrency Rationale:**
- `SELECT ... FROM worker_profiles WHERE id = :worker_id FOR UPDATE` locks the primary key index record on InnoDB. Because the worker row always exists, it acts as an in-database mutex.
- Serializes concurrent availability mutations (e.g. worker submitting leave vs dispatch engine dispatching a booking).
- Pre-transaction checks are strictly optimizations; authoritative validation occurs solely after acquiring the lock inside the transaction.
- Concurrent transactions for different workers run 100% in parallel.
- Concurrent transactions for the *same* worker are cleanly queued and serialized, preventing race conditions and double-booking.
- **Deadlock Handling:** If concurrent multi-worker reassignments or secondary-index gap locks trigger a deadlock (MySQL error `1213` / Prisma `P2034`), the application layer catches the error and executes bounded retries with exponential backoff and randomized jitter.
- **Buffer Formula:** The interval query enforces `b.scheduled_start_time < :new_booking_end_plus_buffer AND b.scheduled_end_time > :new_booking_start_minus_buffer`, correctly identifying conflicts including back-to-back jobs and bookings encroaching upon travel buffers.

---

### Scenario B: Payment Idempotency & Webhook Processing
When Razorpay sends a webhook event `payment.captured`:
```sql
-- Safe, idempotent execution
SELECT id, payment_id, status 
FROM payment_transactions 
WHERE provider_payment_id = :razorpay_payment_id 
FOR UPDATE;
```
If the row already exists and is `captured`, the webhook worker immediately returns `HTTP 200` without creating redundant ledger records. The index `uq_pt_provider_payment` guarantees instant index-based locking.

---

## 4. Maintenance & Monitoring Strategy

1. **Unused Index Monitoring:**
   Periodic execution of MySQL Performance Schema queries:
   ```sql
   SELECT OBJECT_SCHEMA, OBJECT_NAME, INDEX_NAME 
   FROM performance_schema.table_io_waits_summary_by_index_usage 
   WHERE count_star = 0 AND OBJECT_SCHEMA = 'houseboy';
   ```
2. **Cardinality Verification:**
   MySQL InnoDB updates index statistics automatically. For high-volume transaction tables (`bookings`, `payment_transactions`), scheduled `ANALYZE TABLE` will run during low-traffic windows to maintain optimal query optimizer execution plans.
