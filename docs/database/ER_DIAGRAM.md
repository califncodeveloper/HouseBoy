# House Boy — Entity-Relationship (ER) Diagrams

This document contains the visual data model representations for House Boy. It includes the complete unified entity-relationship diagram and modular sub-diagrams organized by domain.

> [!NOTE] Scope & Entity Count Confirmation
> The Phase 1 MVP schema strictly comprises **21 core entities**. The previously discussed `RecurringBookingSchedule` is explicitly deferred to post-MVP future extensibility and is **not** an active table in this schema. All generated bookings in MVP are standard, independent rows in `bookings`.

---

## 1. Complete System Entity-Relationship Diagram

```mermaid
erDiagram
    %% ==========================================
    %% 1. IDENTITY & USER DOMAIN
    %% ==========================================
    USERS ||--o{ USER_ROLES : "possesses"
    USERS ||--o| CUSTOMER_PROFILES : "acts_as"
    USERS ||--o| WORKER_PROFILES : "acts_as"
    USERS ||--o{ USER_DEVICES : "registers"
    USERS ||--o{ NOTIFICATIONS : "receives"

    WORKER_PROFILES ||--o{ WORKER_VERIFICATION_DOCUMENTS : "submits"
    WORKER_PROFILES ||--o{ WORKER_AVAILABILITY : "maintains"
    WORKER_PROFILES ||--o{ WORKER_AVAILABILITY_EXCEPTIONS : "schedules"
    WORKER_PROFILES ||--o{ WORKER_SERVICES : "qualifies_for"

    CUSTOMER_PROFILES ||--o{ CUSTOMER_ADDRESSES : "saves"

    %% ==========================================
    %% 2. CATALOG & PRICING DOMAIN
    %% ==========================================
    SERVICE_CATEGORIES ||--o{ SERVICES : "categorizes"
    SERVICES ||--o{ SERVICE_PRICING : "priced_by"
    SERVICES ||--o{ WORKER_SERVICES : "fulfilled_by"

    %% ==========================================
    %% 3. BOOKING & DISPATCH DOMAIN
    %% ==========================================
    CUSTOMER_PROFILES ||--o{ BOOKINGS : "places"
    SERVICES ||--o{ BOOKINGS : "ordered_in"

    BOOKINGS ||--o{ BOOKING_ASSIGNMENTS : "dispatched_via"
    WORKER_PROFILES ||--o{ BOOKING_ASSIGNMENTS : "receives_assignment"

    BOOKINGS ||--o{ BOOKING_STATUS_HISTORIES : "tracks_transitions"
    USERS ||--o{ BOOKING_STATUS_HISTORIES : "transitions_recorded_by"

    %% ==========================================
    %% 4. BILLING, PAYMENTS & REFUNDS
    %% ==========================================
    BOOKINGS ||--|| PAYMENTS : "billed_under"
    CUSTOMER_PROFILES ||--o{ PAYMENTS : "incurred_by"
    PAYMENTS ||--o{ PAYMENT_TRANSACTIONS : "attempted_via"
    PAYMENTS ||--o{ REFUNDS : "refunded_via"

    %% ==========================================
    %% 5. TRUST, REVIEWS & REPUTATION
    %% ==========================================
    BOOKINGS ||--o| REVIEWS : "evaluated_in"
    CUSTOMER_PROFILES ||--o{ REVIEWS : "authored_by"
    WORKER_PROFILES ||--o{ REVIEWS : "targets"

    %% ==========================================
    %% ENTITY DEFINITIONS & CORE ATTRIBUTES
    %% ==========================================

    USERS {
        string id PK "UUID"
        string firebase_uid UK "Auth ID"
        string email UK "Primary Email"
        string phone UK "Mobile Number"
        string full_name "Full Name"
        string status "active|inactive|suspended|pending"
        datetime created_at
        datetime updated_at
    }

    USER_ROLES {
        string id PK "UUID"
        string user_id FK "users.id"
        string role "customer|worker|admin"
        datetime assigned_at
    }

    CUSTOMER_PROFILES {
        string id PK "UUID"
        string user_id FK "users.id"
        string preferred_language
        string emergency_contact_name
        string emergency_contact_phone
    }

    WORKER_PROFILES {
        string id PK "UUID"
        string user_id FK "users.id"
        string verification_status "pending|approved|rejected|suspended"
        decimal experience_years
        boolean is_available
        decimal average_rating
        int total_completed_jobs
    }

    WORKER_VERIFICATION_DOCUMENTS {
        string id PK "UUID"
        string worker_profile_id FK "worker_profiles.id"
        string document_type "aadhaar|pan_card|driving_license|etc"
        string file_url "Storage Path"
        string status "pending|verified|rejected"
    }

    CUSTOMER_ADDRESSES {
        string id PK "UUID"
        string customer_profile_id FK "customer_profiles.id"
        string label "Home|Office"
        string recipient_name
        string recipient_phone
        string address_line_1
        string landmark
        string city
        string postal_code
        decimal latitude
        decimal longitude
        boolean is_default
    }

    SERVICE_CATEGORIES {
        string id PK "UUID"
        string slug UK "Unique Slug"
        string name "Category Name"
        boolean is_active
        int display_order
    }

    SERVICES {
        string id PK "UUID"
        string category_id FK "service_categories.id"
        string slug UK "Unique Slug"
        string name "Service Title"
        int estimated_duration_minutes
        int minimum_duration_minutes
        boolean is_active
    }

    SERVICE_PRICING {
        string id PK "UUID"
        string service_id FK "services.id"
        string pricing_model "fixed|hourly|unit_based"
        decimal base_price
        string currency
        decimal tax_rate_percent
        datetime effective_from
        datetime effective_to
        boolean is_active
    }

    WORKER_SERVICES {
        string id PK "UUID"
        string worker_profile_id FK "worker_profiles.id"
        string service_id FK "services.id"
        boolean is_active
    }

    WORKER_AVAILABILITY {
        string id PK "UUID"
        string worker_profile_id FK "worker_profiles.id"
        int day_of_week "0=Sun..6=Sat"
        time start_time
        time end_time
        boolean is_active
    }

    WORKER_AVAILABILITY_EXCEPTIONS {
        string id PK "UUID"
        string worker_profile_id FK "worker_profiles.id"
        date exception_date
        string exception_type "leave|unavailable|custom_hours"
        time start_time
        time end_time
    }

    BOOKINGS {
        string id PK "UUID"
        string booking_reference UK "HB-YYYYMMDD-XXXX"
        string customer_profile_id FK "customer_profiles.id"
        string service_id FK "services.id"
        string status "pending|confirmed|assigned|accepted|in_progress|completed|cancelled"
        date scheduled_date
        datetime scheduled_start_time
        datetime scheduled_end_time
        string address_snapshot_line
        string city
        string postal_code
        decimal base_price
        decimal tax_amount
        decimal total_amount
    }

    BOOKING_ASSIGNMENTS {
        string id PK "UUID"
        string booking_id FK "bookings.id"
        string worker_profile_id FK "worker_profiles.id"
        string status "offered|accepted|rejected|timed_out|cancelled"
        datetime offered_at
        datetime responded_at
        datetime expires_at
        string active_booking_id UK "Generated virtual column"
    }

    BOOKING_STATUS_HISTORIES {
        string id PK "UUID"
        string booking_id FK "bookings.id"
        string from_status
        string to_status
        string changed_by_user_id FK "users.id"
        string reason
        datetime created_at
    }

    PAYMENTS {
        string id PK "UUID"
        string booking_id FK "bookings.id"
        string customer_profile_id FK "customer_profiles.id"
        decimal total_amount
        decimal paid_amount
        decimal refunded_amount
        string currency
        string status "pending|processing|paid|failed|refunded"
    }

    PAYMENT_TRANSACTIONS {
        string id PK "UUID"
        string payment_id FK "payments.id"
        string idempotency_key UK
        string provider "razorpay|cash_on_delivery|wallet"
        string provider_order_id
        string provider_payment_id UK
        decimal amount
        string status "initiated|authorized|captured|failed"
    }

    REFUNDS {
        string id PK "UUID"
        string payment_id FK "payments.id"
        string provider_refund_id UK
        decimal amount
        string status "pending|processed|failed"
        string reason
    }

    REVIEWS {
        string id PK "UUID"
        string booking_id FK "bookings.id"
        string customer_profile_id FK "customer_profiles.id"
        string worker_profile_id FK "worker_profiles.id"
        int rating "1-5"
        string comment
        boolean is_published
    }

    NOTIFICATIONS {
        string id PK "UUID"
        string user_id FK "users.id"
        string title
        string message
        string type
        json metadata
        boolean is_read
    }

    USER_DEVICES {
        string id PK "UUID"
        string user_id FK "users.id"
        string fcm_token UK
        string device_type "ios|android|web"
        boolean is_active
    }
```

---

## 2. Sub-Domain ER Diagrams

### 2.1. Identity, Roles & Worker Onboarding

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : "granted"
    USERS ||--o| CUSTOMER_PROFILES : "has_customer_profile"
    USERS ||--o| WORKER_PROFILES : "has_worker_profile"
    WORKER_PROFILES ||--o{ WORKER_VERIFICATION_DOCUMENTS : "uploads"

    USERS {
        string id PK
        string firebase_uid UK
        string email UK
        string phone UK
        string status
    }
    USER_ROLES {
        string id PK
        string user_id FK
        string role "customer|worker|admin"
    }
    CUSTOMER_PROFILES {
        string id PK
        string user_id FK
    }
    WORKER_PROFILES {
        string id PK
        string user_id FK
        string verification_status
        boolean is_verified
    }
    WORKER_VERIFICATION_DOCUMENTS {
        string id PK
        string worker_profile_id FK
        string document_type
        string file_url
        string status
    }
```

---

### 2.2. Service Catalog, Pricing & Worker Qualifications

```mermaid
erDiagram
    SERVICE_CATEGORIES ||--o{ SERVICES : "contains"
    SERVICES ||--o{ SERVICE_PRICING : "has_pricing_schedule"
    SERVICES ||--o{ WORKER_SERVICES : "mapped_to"
    WORKER_PROFILES ||--o{ WORKER_SERVICES : "operates"

    SERVICE_CATEGORIES {
        string id PK
        string slug UK
        string name
        boolean is_active
    }
    SERVICES {
        string id PK
        string category_id FK
        string slug UK
        string name
        int estimated_duration_minutes
    }
    SERVICE_PRICING {
        string id PK
        string service_id FK
        decimal base_price
        datetime effective_from
        datetime effective_to
    }
    WORKER_SERVICES {
        string id PK
        string worker_profile_id FK
        string service_id FK
        boolean is_active
    }
```

---

### 2.3. Booking Lifecycle, Dispatch & Payments

```mermaid
erDiagram
    CUSTOMER_PROFILES ||--o{ BOOKINGS : "creates"
    SERVICES ||--o{ BOOKINGS : "specifies"
    BOOKINGS ||--o{ BOOKING_ASSIGNMENTS : "offers"
    WORKER_PROFILES ||--o{ BOOKING_ASSIGNMENTS : "receives"
    BOOKINGS ||--|| PAYMENTS : "billed_by"
    PAYMENTS ||--o{ PAYMENT_TRANSACTIONS : "processed_with"
    PAYMENTS ||--o{ REFUNDS : "refunds"
    BOOKINGS ||--o| REVIEWS : "rated_by"

    BOOKINGS {
        string id PK
        string booking_reference UK
        string status
        date scheduled_date
        datetime scheduled_start_time
        decimal total_amount
    }
    BOOKING_ASSIGNMENTS {
        string id PK
        string booking_id FK
        string worker_profile_id FK
        string status
        datetime expires_at
    }
    PAYMENTS {
        string id PK
        string booking_id FK
        decimal total_amount
        string status
    }
    PAYMENT_TRANSACTIONS {
        string id PK
        string payment_id FK
        string idempotency_key UK
        string provider_payment_id
        decimal amount
    }
    REFUNDS {
        string id PK
        string payment_id FK
        decimal amount
        string status
    }
    REVIEWS {
        string id PK
        string booking_id FK
        int rating
    }
```
