# House Boy — Entity Relationships & Schema Specification

This document provides the definitive data dictionary, field specifications, constraints, and relational cardinalities for MySQL 8.0 and Prisma ORM compatibility.

> [!NOTE] Scope & Entity Count Confirmation
> The Phase 1 MVP schema strictly comprises **21 core entities**. The previously discussed `RecurringBookingSchedule` is explicitly deferred to post-MVP future extensibility and is **not** an active table in this schema. All generated bookings in MVP are standard, independent rows in `bookings`.

---

## 1. Identity, Roles & User Profiles

### 1.1. `users`
Central identity anchor for all authenticated personas.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `firebase_uid` | `VARCHAR(128)` | No | | Unique Firebase Auth identifier (`UNIQUE`) |
| `email` | `VARCHAR(255)` | No | | Primary email (`UNIQUE`) |
| `phone` | `VARCHAR(20)` | Yes | `NULL` | Primary phone in E.164 format (`UNIQUE`) |
| `full_name` | `VARCHAR(100)` | No | | Legal or display full name |
| `avatar_url` | `VARCHAR(512)` | Yes | `NULL` | Profile photo storage path / CDN URL |
| `status` | `ENUM('active', 'inactive', 'suspended', 'pending')` | No | `'pending'` | Global account status |
| `email_verified` | `TINYINT(1)` | No | `0` | Email verification flag from Firebase |
| `phone_verified` | `TINYINT(1)` | No | `0` | Phone OTP verification flag |
| `deleted_at` | `DATETIME(3)` | Yes | `NULL` | Soft delete timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_users_firebase_uid (firebase_uid)`
- `UNIQUE INDEX uq_users_email (email)`
- `UNIQUE INDEX uq_users_phone (phone)`
- `INDEX idx_users_status (status)`

---

### 1.2. `user_roles`
Normalized join table supporting multi-role assignment (e.g., a customer can also register as a service worker; admin is restricted).

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `user_id` | `VARCHAR(36)` | No | | Foreign Key -> `users.id` |
| `role` | `ENUM('customer', 'worker', 'admin')` | No | | System role identifier |
| `assigned_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Role grant timestamp |
| `assigned_by` | `VARCHAR(36)` | Yes | `NULL` | User ID of admin granting role (`NULL` for self-registered customer/worker) |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_user_roles_user_role (user_id, role)`
- `CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`
- `CONSTRAINT fk_user_roles_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE`

---

### 1.3. `customer_profiles`
Dedicated customer operational data (1:1 with `users`).

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `user_id` | `VARCHAR(36)` | No | | Foreign Key -> `users.id` (`UNIQUE`) |
| `preferred_language` | `VARCHAR(10)` | No | `'en'` | ISO-639-1 language code |
| `emergency_contact_name` | `VARCHAR(100)` | Yes | `NULL` | Optional emergency contact name |
| `emergency_contact_phone`| `VARCHAR(20)` | Yes | `NULL` | Optional emergency phone |
| `special_instructions` | `TEXT` | Yes | `NULL` | General preferences (e.g. "Ring bell twice") |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Last update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_customer_profiles_user_id (user_id)`
- `CONSTRAINT fk_customer_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

### 1.4. `worker_profiles`
Professional credentials, aggregate ratings, and vetting state (1:1 with `users`).

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `user_id` | `VARCHAR(36)` | No | | Foreign Key -> `users.id` (`UNIQUE`) |
| `verification_status` | `ENUM('pending', 'approved', 'rejected', 'suspended')` | No | `'pending'` | Admin vetting state |
| `bio` | `TEXT` | Yes | `NULL` | Worker description & experience summary |
| `experience_years` | `DECIMAL(3, 1)` | Yes | `0.0` | Verified years of field experience |
| `is_available` | `TINYINT(1)` | No | `1` | Global availability toggle by worker |
| `is_verified` | `TINYINT(1)` | No | `0` | Boolean verification flag for fast index filtering |
| `average_rating` | `DECIMAL(3, 2)` | No | `0.00` | Aggregate rating (0.00 to 5.00) |
| `total_reviews` | `INT UNSIGNED` | No | `0` | Count of reviews completed |
| `total_completed_jobs`| `INT UNSIGNED` | No | `0` | Number of successfully completed bookings |
| `verified_at` | `DATETIME(3)` | Yes | `NULL` | Admin approval timestamp |
| `verified_by` | `VARCHAR(36)` | Yes | `NULL` | Admin `users.id` who approved profile |
| `rejection_reason` | `TEXT` | Yes | `NULL` | Notes if rejected by admin |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Last update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_worker_profiles_user_id (user_id)`
- `INDEX idx_worker_verification (verification_status, is_available)`
- `INDEX idx_worker_rating (average_rating DESC)`
- `CONSTRAINT fk_worker_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`
- `CONSTRAINT fk_worker_profiles_verified_by FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE`

---

### 1.5. `worker_verification_documents`
Verification identity documents uploaded by workers to Firebase Storage and reviewed by admins.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `document_type` | `ENUM('aadhaar', 'pan_card', 'driving_license', 'police_clearance', 'trade_certificate', 'other')` | No | | Standard document category |
| `document_number` | `VARCHAR(100)` | Yes | `NULL` | Identifier string (e.g. DL/PAN number) |
| `file_url` | `VARCHAR(512)` | No | | Firebase Storage path or private CDN URI |
| `status` | `ENUM('pending', 'verified', 'rejected')` | No | `'pending'` | Per-document verification state |
| `rejection_reason` | `VARCHAR(255)` | Yes | `NULL` | Reason code/comment if rejected |
| `verified_at` | `DATETIME(3)` | Yes | `NULL` | Verification timestamp |
| `verified_by` | `VARCHAR(36)` | Yes | `NULL` | Admin `users.id` who approved document |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_wvd_worker_status (worker_profile_id, status)`
- `CONSTRAINT fk_wvd_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE`
- `CONSTRAINT fk_wvd_verified_by FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE`

---

## 2. Customer Addresses

### 2.1. `customer_addresses`
Customer address book entries.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `customer_profile_id`| `VARCHAR(36)` | No | | Foreign Key -> `customer_profiles.id` |
| `label` | `VARCHAR(50)` | No | `'Home'` | e.g. "Home", "Office", "Villa" |
| `recipient_name` | `VARCHAR(100)` | No | | Name of contact person on site |
| `recipient_phone` | `VARCHAR(20)` | No | | Contact phone number for service day |
| `address_line_1` | `VARCHAR(255)` | No | | House/Flat #, Building, Street |
| `address_line_2` | `VARCHAR(255)` | Yes | `NULL` | Colony, Area, Sub-locality |
| `landmark` | `VARCHAR(150)` | Yes | `NULL` | Nearby reference point |
| `city` | `VARCHAR(100)` | No | | City name |
| `state` | `VARCHAR(100)` | No | | State or province |
| `postal_code` | `VARCHAR(20)` | No | | PIN or postal code |
| `country_code` | `VARCHAR(2)` | No | `'IN'` | ISO-3166-1 alpha-2 code |
| `latitude` | `DECIMAL(10, 7)` | Yes | `NULL` | Precision up to ~11mm |
| `longitude` | `DECIMAL(10, 7)` | Yes | `NULL` | Precision up to ~11mm |
| `is_default` | `TINYINT(1)` | No | `0` | Boolean indicator for default selection |
| `deleted_at` | `DATETIME(3)` | Yes | `NULL` | Soft delete timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_cust_addr_customer (customer_profile_id, is_default)`
- `INDEX idx_cust_addr_geo (latitude, longitude)`
- `CONSTRAINT fk_cust_addr_customer FOREIGN KEY (customer_profile_id) REFERENCES customer_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

## 3. Catalog, Services & Pricing

### 3.1. `service_categories`
Parent groupings of home services.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `slug` | `VARCHAR(60)` | No | | URL/API identifier (e.g. "plumbing", "cleaning") (`UNIQUE`) |
| `name` | `VARCHAR(100)` | No | | Display name (e.g. "Plumbing Services") |
| `description` | `TEXT` | Yes | `NULL` | Category overview |
| `icon_url` | `VARCHAR(512)` | Yes | `NULL` | Category icon / asset URL |
| `display_order` | `INT` | No | `0` | Visual display ordering in UI |
| `is_active` | `TINYINT(1)` | No | `1` | Category visibility toggle |
| `deleted_at` | `DATETIME(3)` | Yes | `NULL` | Soft delete timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Record update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_service_categories_slug (slug)`
- `INDEX idx_service_categories_active (is_active, display_order)`

---

### 3.2. `services`
Specific bookable offerings.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `category_id` | `VARCHAR(36)` | No | | Foreign Key -> `service_categories.id` |
| `slug` | `VARCHAR(80)` | No | | Unique service slug (`UNIQUE`) |
| `name` | `VARCHAR(150)` | No | | Service name (e.g. "Bathroom Deep Cleaning") |
| `short_description` | `VARCHAR(300)` | Yes | `NULL` | Card summary for mobile display |
| `description` | `TEXT` | Yes | `NULL` | In-depth description & deliverables |
| `estimated_duration_minutes` | `INT UNSIGNED` | No | `60` | Estimated task duration |
| `minimum_duration_minutes` | `INT UNSIGNED` | No | `60` | Minimum billable or slot duration |
| `is_active` | `TINYINT(1)` | No | `1` | Active availability status |
| `deleted_at` | `DATETIME(3)` | Yes | `NULL` | Soft delete timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_services_slug (slug)`
- `INDEX idx_services_category (category_id, is_active)`
- `CONSTRAINT fk_services_category FOREIGN KEY (category_id) REFERENCES service_categories(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 3.3. `service_pricing`
Temporal, auditable pricing rules for services.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `service_id` | `VARCHAR(36)` | No | | Foreign Key -> `services.id` |
| `pricing_model` | `ENUM('fixed', 'hourly', 'unit_based')` | No | `'fixed'` | Model of billing |
| `base_price` | `DECIMAL(12, 2)` | No | | Base rate (flat fee or base hourly rate) |
| `currency` | `VARCHAR(3)` | No | `'INR'` | ISO-4217 Currency Code |
| `tax_rate_percent` | `DECIMAL(5, 2)` | No | `18.00` | Applicable GST / service tax percentage |
| `effective_from` | `DATETIME(3)` | No | | Start timestamp of pricing validity |
| `effective_to` | `DATETIME(3)` | Yes | `NULL` | End timestamp (`NULL` indicates current active price) |
| `is_active` | `TINYINT(1)` | No | `1` | Manual pricing override toggle |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_service_pricing_lookup (service_id, is_active, effective_from, effective_to)`
- `CONSTRAINT fk_service_pricing_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 3.4. `worker_services`
Many-to-many relationship defining which verified workers are qualified to perform specific services.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `service_id` | `VARCHAR(36)` | No | | Foreign Key -> `services.id` |
| `is_active` | `TINYINT(1)` | No | `1` | Worker-service assignment state |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_worker_services_pair (worker_profile_id, service_id)`
- `INDEX idx_worker_services_service (service_id, is_active)`
- `CONSTRAINT fk_ws_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE`
- `CONSTRAINT fk_ws_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

## 4. Worker Availability & Scheduling

### 4.1. `worker_availability`
Recurring weekly standard shift schedule.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `day_of_week` | `TINYINT UNSIGNED` | No | | 0 = Sunday, 1 = Monday, ..., 6 = Saturday |
| `start_time` | `TIME` | No | | Working window start time (e.g. `09:00:00`) |
| `end_time` | `TIME` | No | | Working window end time (e.g. `18:00:00`) |
| `is_active` | `TINYINT(1)` | No | `1` | Slot toggle |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_wa_worker_day (worker_profile_id, day_of_week, is_active)`
- `CONSTRAINT chk_wa_day_of_week CHECK (day_of_week BETWEEN 0 AND 6)`
- `CONSTRAINT chk_wa_time_order CHECK (end_time > start_time)`
- `CONSTRAINT fk_wa_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

### 4.2. `worker_availability_exceptions`
Specific-date overrides (leaves, sick days, holiday blocks, or temporary overtime shifts).

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `exception_date` | `DATE` | No | | Target calendar date |
| `exception_type` | `ENUM('leave', 'unavailable', 'custom_hours')` | No | `'leave'` | Nature of schedule override |
| `start_time` | `TIME` | Yes | `NULL` | Applicable if `custom_hours` |
| `end_time` | `TIME` | Yes | `NULL` | Applicable if `custom_hours` |
| `reason` | `VARCHAR(255)` | Yes | `NULL` | Worker or admin reason note |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_wae_worker_date (worker_profile_id, exception_date)`
- `CONSTRAINT fk_wae_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

## 5. Bookings & Lifecycle Management

### 5.1. `bookings`
The central transaction record holding snapshots of price, address, and dispatch state.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `booking_reference` | `VARCHAR(20)` | No | | Human-friendly booking code (e.g. `HB-20261123-A7K9`) (`UNIQUE`) |
| `customer_profile_id`| `VARCHAR(36)` | No | | Foreign Key -> `customer_profiles.id` |
| `service_id` | `VARCHAR(36)` | No | | Foreign Key -> `services.id` |
| `status` | `ENUM('pending', 'confirmed', 'assigned', 'accepted', 'in_progress', 'completed', 'cancelled')` | No | `'pending'` | Lifecycle state |
| `scheduled_date` | `DATE` | No | | Scheduled service date |
| `scheduled_start_time`| `DATETIME(3)` | No | | Scheduled start timestamp (UTC) |
| `scheduled_end_time` | `DATETIME(3)` | No | | Scheduled end timestamp (UTC) |
| `estimated_duration_minutes` | `INT UNSIGNED` | No | | Service duration snapshot |
| `actual_start_time` | `DATETIME(3)` | Yes | `NULL` | Real start timestamp recorded on site |
| `actual_end_time` | `DATETIME(3)` | Yes | `NULL` | Real completion timestamp recorded on site |
| **Address Snapshot** | | | | *(Preserved forever; independent of customer address edits)* |
| `address_label` | `VARCHAR(50)` | No | | e.g. "Home" |
| `recipient_name` | `VARCHAR(100)` | No | | Recipient name at booking time |
| `recipient_phone` | `VARCHAR(20)` | No | | Recipient phone at booking time |
| `address_line_1` | `VARCHAR(255)` | No | | Street / Building / House |
| `address_line_2` | `VARCHAR(255)` | Yes | `NULL` | Area / Locality |
| `landmark` | `VARCHAR(150)` | Yes | `NULL` | Reference landmark |
| `city` | `VARCHAR(100)` | No | | City snapshot |
| `state` | `VARCHAR(100)` | No | | State snapshot |
| `postal_code` | `VARCHAR(20)` | No | | Postal code snapshot |
| `latitude` | `DECIMAL(10, 7)` | Yes | `NULL` | Geospatial latitude |
| `longitude` | `DECIMAL(10, 7)` | Yes | `NULL` | Geospatial longitude |
| **Pricing Snapshot** | | | | *(Guarantees financial auditability)* |
| `pricing_model` | `ENUM('fixed', 'hourly', 'unit_based')` | No | | Model applied at booking |
| `base_price` | `DECIMAL(12, 2)` | No | | Base rate applied |
| `tax_amount` | `DECIMAL(12, 2)` | No | `0.00` | Calculated tax component |
| `discount_amount` | `DECIMAL(12, 2)` | No | `0.00` | Promo or voucher discount applied |
| `total_amount` | `DECIMAL(12, 2)` | No | | Final payable amount |
| `currency` | `VARCHAR(3)` | No | `'INR'` | Currency code |
| **Instructions & Cancellation** | | | | |
| `customer_instructions`| `TEXT` | Yes | `NULL` | Specific user notes for the technician |
| `cancellation_reason`| `VARCHAR(500)` | Yes | `NULL` | Reason if booking was aborted |
| `cancelled_by` | `VARCHAR(36)` | Yes | `NULL` | User ID of party cancelling |
| `cancelled_at` | `DATETIME(3)` | Yes | `NULL` | Cancellation timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Booking creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Last update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_bookings_reference (booking_reference)`
- `INDEX idx_bookings_customer_status (customer_profile_id, status, scheduled_date)`
- `INDEX idx_bookings_schedule (scheduled_date, scheduled_start_time, status)`
- `INDEX idx_bookings_service (service_id, status)`
- `CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_profile_id) REFERENCES customer_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_bookings_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_bookings_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE`

---

### 5.2. `booking_assignments`
Tracks dispatch attempts and worker allocations. Allows full audit of worker offers, rejections, timeouts, and active allocations.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `booking_id` | `VARCHAR(36)` | No | | Foreign Key -> `bookings.id` |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `status` | `ENUM('offered', 'accepted', 'rejected', 'timed_out', 'cancelled')` | No | `'offered'` | Assignment dispatch state |
| `rejection_reason` | `VARCHAR(255)` | Yes | `NULL` | Reason provided if rejected by worker |
| `offered_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Offer timestamp |
| `responded_at` | `DATETIME(3)` | Yes | `NULL` | Worker acceptance/rejection timestamp |
| `expires_at` | `DATETIME(3)` | No | | Expiration deadline for worker response |
| `active_booking_id`| `VARCHAR(36)` | Yes | *Generated* | Virtual column: `IF(status IN ('offered', 'accepted'), booking_id, NULL)` |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Assignment Constraints & Concurrency Controls:**
1. **Constraint A (Single Active Assignment per Booking):**
   - Enforced at the schema level by MySQL 8.0:
     `active_booking_id VARCHAR(36) GENERATED ALWAYS AS (IF(status IN ('offered', 'accepted'), booking_id, NULL)) VIRTUAL`
     `UNIQUE INDEX uq_ba_active_booking (active_booking_id)`
   - Allows multiple historical rows with `rejected`, `timed_out`, or `cancelled` for a booking, while guaranteeing at most one worker has an active (`offered` or `accepted`) assignment.
   - *Design Selection:* Officially selected for MVP over `bookings.active_assignment_id` because it guarantees referential containment within the same booking (eliminating cross-booking pointer corruption) and avoids circular composite foreign keys. Deployed via standard Prisma custom migration (`prisma migrate dev --create-only`).
2. **Constraint B (One Worker Having No Overlapping Bookings):**
   - Enforced transactionally by obtaining an exclusive row lock on `worker_profiles` (`SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE`) across all schedule and availability mutations (assignment, acceptance, shift updates, leaves, cancellations).
   - *Authoritative State Revalidation:* Authoritative booking and assignment states are re-read from the database after acquiring locks inside the transaction. Any pre-transaction check serves strictly as an optimization. Validation checks 30-minute travel buffers against active bookings. Locking the booking alone is insufficient.

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_ba_active_booking (active_booking_id)`
- `INDEX idx_ba_booking_status (booking_id, status)`
- `INDEX idx_ba_worker_status (worker_profile_id, status, offered_at)`
- `CONSTRAINT fk_ba_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_ba_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 5.3. `booking_status_histories`
Immutable audit log of all booking lifecycle transitions.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `booking_id` | `VARCHAR(36)` | No | | Foreign Key -> `bookings.id` |
| `from_status` | `ENUM('pending', 'confirmed', 'assigned', 'accepted', 'in_progress', 'completed', 'cancelled')` | Yes | `NULL` | Previous status (`NULL` on initial creation) |
| `to_status` | `ENUM('pending', 'confirmed', 'assigned', 'accepted', 'in_progress', 'completed', 'cancelled')` | No | | New status |
| `changed_by_user_id`| `VARCHAR(36)` | Yes | `NULL` | Foreign Key -> `users.id` (`NULL` if automated system cron) |
| `reason` | `VARCHAR(255)` | Yes | `NULL` | Transition remark or system event |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Event timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_bsh_booking_timeline (booking_id, created_at ASC)`
- `CONSTRAINT fk_bsh_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_bsh_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE`

---

## 6. Billing, Payments & Refunds

### 6.1. `payments`
Parent billing record for a booking.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `booking_id` | `VARCHAR(36)` | No | | Foreign Key -> `bookings.id` (`UNIQUE`) |
| `customer_profile_id`| `VARCHAR(36)` | No | | Foreign Key -> `customer_profiles.id` |
| `total_amount` | `DECIMAL(12, 2)` | No | | Total amount payable |
| `paid_amount` | `DECIMAL(12, 2)` | No | `0.00` | Net settled amount |
| `refunded_amount`| `DECIMAL(12, 2)` | No | `0.00` | Net refunded amount |
| `currency` | `VARCHAR(3)` | No | `'INR'` | Currency code |
| `status` | `ENUM('pending', 'processing', 'paid', 'failed', 'refunded')` | No | `'pending'` | Overall payment status |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_payments_booking (booking_id)`
- `INDEX idx_payments_customer_status (customer_profile_id, status)`
- `CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_payments_customer FOREIGN KEY (customer_profile_id) REFERENCES customer_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 6.2. `payment_transactions`
Individual payment attempts executed against payment gateways (Razorpay, etc.).

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `payment_id` | `VARCHAR(36)` | No | | Foreign Key -> `payments.id` |
| `idempotency_key` | `VARCHAR(100)` | No | | Client/API idempotency token (`UNIQUE`) |
| `provider` | `ENUM('razorpay', 'cash_on_delivery', 'wallet')` | No | `'razorpay'` | Payment provider |
| `provider_order_id`| `VARCHAR(128)` | Yes | `NULL` | e.g. Razorpay Order ID (`order_...`) |
| `provider_payment_id`| `VARCHAR(128)`| Yes | `NULL` | e.g. Razorpay Payment ID (`pay_...`) (`UNIQUE`) |
| `provider_signature` | `VARCHAR(255)` | Yes | `NULL` | Webhook verification signature |
| `amount` | `DECIMAL(12, 2)` | No | | Attempt amount |
| `currency` | `VARCHAR(3)` | No | `'INR'` | Currency code |
| `status` | `ENUM('initiated', 'authorized', 'captured', 'failed')` | No | `'initiated'` | Transaction attempt status |
| `payment_method` | `VARCHAR(50)` | Yes | `NULL` | e.g. `card`, `upi`, `netbanking` |
| `error_code` | `VARCHAR(100)` | Yes | `NULL` | Gateway error code |
| `error_description`| `TEXT` | Yes | `NULL` | Gateway error message |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_pt_idempotency (idempotency_key)`
- `UNIQUE INDEX uq_pt_provider_payment (provider_payment_id)`
- `INDEX idx_pt_payment (payment_id, status)`
- `INDEX idx_pt_provider_order (provider_order_id)`
- `CONSTRAINT fk_pt_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 6.3. `refunds`
Auditable record of refunds issued against a completed payment.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `payment_id` | `VARCHAR(36)` | No | | Foreign Key -> `payments.id` |
| `amount` | `DECIMAL(12, 2)` | No | | Refund amount |
| `currency` | `VARCHAR(3)` | No | `'INR'` | Currency code |
| `provider_refund_id`| `VARCHAR(128)` | Yes | `NULL` | Razorpay Refund ID (`rfnd_...`) (`UNIQUE`) |
| `status` | `ENUM('pending', 'processed', 'failed')` | No | `'pending'` | Gateway refund state |
| `reason` | `VARCHAR(255)` | No | | Cancellation / dissatisfaction reason |
| `initiated_by` | `VARCHAR(36)` | No | | Admin or User `users.id` initiating refund |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_refunds_provider_ref (provider_refund_id)`
- `INDEX idx_refunds_payment (payment_id, status)`
- `CONSTRAINT fk_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_refunds_initiated_by FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

## 7. Trust, Safety & Notifications

### 7.1. `reviews`
Verified feedback left by a customer after job completion.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `booking_id` | `VARCHAR(36)` | No | | Foreign Key -> `bookings.id` (`UNIQUE`) |
| `customer_profile_id`| `VARCHAR(36)` | No | | Foreign Key -> `customer_profiles.id` |
| `worker_profile_id` | `VARCHAR(36)` | No | | Foreign Key -> `worker_profiles.id` |
| `rating` | `TINYINT UNSIGNED` | No | | Star rating (1 to 5) |
| `comment` | `TEXT` | Yes | `NULL` | Customer review text |
| `is_published` | `TINYINT(1)` | No | `1` | Admin moderation toggle |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |
| `updated_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Update timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_reviews_booking (booking_id)`
- `INDEX idx_reviews_worker (worker_profile_id, is_published, rating)`
- `INDEX idx_reviews_customer (customer_profile_id)`
- `CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)`
- `CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_reviews_customer FOREIGN KEY (customer_profile_id) REFERENCES customer_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE`
- `CONSTRAINT fk_reviews_worker FOREIGN KEY (worker_profile_id) REFERENCES worker_profiles(id) ON DELETE RESTRICT ON UPDATE CASCADE`

---

### 7.2. `notifications`
In-app and push notification log for users.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `user_id` | `VARCHAR(36)` | No | | Foreign Key -> `users.id` |
| `title` | `VARCHAR(150)` | No | | Notification title |
| `message` | `TEXT` | No | | Notification body text |
| `type` | `VARCHAR(50)` | No | | Category (e.g. `BOOKING_ACCEPTED`, `PAYMENT_SUCCESS`) |
| `metadata` | `JSON` | Yes | `NULL` | Deep link payload (e.g. `{"bookingId": "..."}`) |
| `is_read` | `TINYINT(1)` | No | `0` | Read flag |
| `read_at` | `DATETIME(3)` | Yes | `NULL` | Read timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Dispatch timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `INDEX idx_notifications_user_read (user_id, is_read, created_at DESC)`
- `CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

### 7.3. `user_devices`
FCM device push tokens for iOS and Android apps.

| Column | Type | Nullable | Default | Description / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(36)` | No | | Primary Key (UUID v4) |
| `user_id` | `VARCHAR(36)` | No | | Foreign Key -> `users.id` |
| `fcm_token` | `VARCHAR(255)` | No | | Firebase Cloud Messaging device token (`UNIQUE`) |
| `device_type` | `ENUM('ios', 'android', 'web')`| No | | Platform operating system |
| `app_version` | `VARCHAR(30)` | Yes | `NULL` | Mobile build version |
| `is_active` | `TINYINT(1)` | No | `1` | Token validity status |
| `last_seen_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Last interaction timestamp |
| `created_at` | `DATETIME(3)` | No | `CURRENT_TIMESTAMP(3)` | Creation timestamp |

**Indexes & Constraints:**
- `PRIMARY KEY (id)`
- `UNIQUE INDEX uq_user_devices_token (fcm_token)`
- `INDEX idx_user_devices_user (user_id, is_active)`
- `CONSTRAINT fk_user_devices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE`

---

## 8. Relational Cardinalities Matrix

| Parent Entity | Child Entity | Cardinality | Business Semantics |
| :--- | :--- | :--- | :--- |
| `users` | `user_roles` | 1 : N | One user can possess multiple roles (Customer, Worker, Admin). |
| `users` | `customer_profiles` | 1 : 1 (0..1) | A user can optionally maintain an active customer persona. |
| `users` | `worker_profiles` | 1 : 1 (0..1) | A user can optionally maintain an active worker persona. |
| `users` | `user_devices` | 1 : N | A user can have multiple mobile devices/tablets registered. |
| `users` | `notifications` | 1 : N | Operational alerts directed to a user. |
| `worker_profiles` | `worker_verification_documents` | 1 : N | Multiple identity and qualification proofs per worker. |
| `worker_profiles` | `worker_availability` | 1 : N | Standard weekly working slots for a worker. |
| `worker_profiles` | `worker_availability_exceptions`| 1 : N | Ad-hoc calendar day blocks, leaves, or shift exceptions. |
| `worker_profiles` | `worker_services` | 1 : N | M:N resolution between workers and qualified services. |
| `services` | `worker_services` | 1 : N | M:N resolution between services and qualified workers. |
| `service_categories` | `services` | 1 : N | Each service belongs to exactly one category. |
| `services` | `service_pricing` | 1 : N | Temporal pricing history and active rate per service. |
| `customer_profiles` | `customer_addresses` | 1 : N | Customer's saved address book. |
| `customer_profiles` | `bookings` | 1 : N | A customer can book multiple home services over time. |
| `services` | `bookings` | 1 : N | A service can be booked across many booking transactions. |
| `bookings` | `booking_assignments` | 1 : N | A booking can undergo multiple dispatch/acceptance attempts. |
| `bookings` | `booking_status_histories` | 1 : N | Full append-only lifecycle audit trail for every booking. |
| `bookings` | `payments` | 1 : 1 | Exactly one billing record per booking. |
| `payments` | `payment_transactions` | 1 : N | Multiple payment attempts (retries, gateway failures, successes). |
| `payments` | `refunds` | 1 : N | Zero, one, or multiple partial/full refund records. |
| `bookings` | `reviews` | 1 : 1 (0..1) | Customer can write at most one review per completed booking. |
