# House Boy — Database Decisions, Trade-Offs & Business Questions

This document records the architectural rationale, alternatives considered, trade-offs, concurrency handling strategies, and critical open business decisions for the House Boy database design.

---

## 1. Architectural Decisions & Alternatives Considered

### Decision 1: Multi-Role Modeling (`user_roles` Table vs. Enum Column vs. Bitmask)
- **Selected Design:** Separate normalized join table `user_roles` linking `user_id` to an `ENUM('customer', 'worker', 'admin')`.
- **Alternatives Considered:**
  1. *Single Enum Column on `users` (`role ENUM`)*: Only permits one active role at a time. If a customer wants to register as a service worker, they would be forced to create a second account with a different email/phone, breaking user experience and data consistency.
  2. *Bitmask / Array in `users` (`roles INT` or `JSON`)*: Hard to index cleanly, prone to bitwise errors, incompatible with foreign key constraints, and poorly supported by standard Prisma relation queries.
- **Rationale & Trade-offs:**
  - *Advantages:* Full relational purity; allows a single authenticated user to hold both `customer` and `worker` roles simultaneously; admin role can be securely granted without touching the public signup flow; audit column `assigned_by` tracks which admin elevated the privileges.
  - *Trade-off:* Requires an additional join when authenticating and building the user's permission session. Mitigated by indexing `(user_id, role)` and caching the role array in the JWT/session.

---

### Decision 2: Historical Immutability (Snapshot Fields in `bookings` vs. Foreign Key Temporal Traversal)
- **Selected Design:** Direct snapshot columns on `bookings` for both Address (`address_line_1`, `city`, `postal_code`, `lat/long`, etc.) and Pricing (`pricing_model`, `base_price`, `tax_amount`, `discount_amount`, `total_amount`).
- **Alternatives Considered:**
  1. *Strict Foreign Key Reference to `customer_addresses` and `service_pricing`*: Historical bookings point to live foreign keys. If a customer edits their home address or an admin increases plumbing rates, past completed bookings and invoice printouts would retroactively mutate, violating legal and financial audit standards.
  2. *Immutable Address History Table (`customer_address_versions`)*: Creates versioned copies of addresses. Adds substantial joining complexity without tangible benefit over direct row snapshots.
- **Rationale & Trade-offs:**
  - *Advantages:* 100% guarantee that past bookings, invoices, and tax filings remain historically frozen. A customer can freely edit or delete their saved addresses from their address book without affecting ongoing or completed bookings.
  - *Trade-off:* Slight column denormalization in `bookings`. The storage footprint of ~15 extra columns is negligible compared to the architectural safety and zero-join read performance for booking receipts.

---

### Decision 3: Worker Availability (Dynamic Weekly Template + Exceptions vs. Pre-Generated Timeslot Rows)
- **Selected Design:** Hybrid model combining a weekly shift template (`worker_availability`) and calendar-date overrides (`worker_availability_exceptions`), evaluated dynamically against active `bookings` and `booking_assignments`.
- **Alternatives Considered:**
  1. *Pre-Generated Concrete Timeslot Table*: Generating explicit 30-minute rows (e.g. 100,000 slots per month) in a `slots` table.
     - *Flaw:* Massive table bloat, high write contention, severe batch job maintenance requirements when workers alter their availability or when service durations vary between 45 minutes and 4 hours.
- **Rationale & Trade-offs:**
  - *Advantages:* Infinitely scalable storage; worker updates to recurring shifts apply immediately; easily accommodates variable job durations (e.g., 90-minute vs 180-minute tasks).
  - *Trade-off:* Slot availability checking requires a compound SQL query (checking shift window + checking absence of leave + checking absence of conflicting bookings). As proven in the indexing strategy, proper composite indexes resolve this in single-digit milliseconds.

---

### Decision 4: Concurrency, Double-Booking Prevention & Worker Resource Locking

A common failure mode in on-demand service platforms is attempting to prevent worker schedule conflicts by locking only the target booking row or relying solely on querying the bookings table with `FOR UPDATE`.

#### Why Locking the Booking Row Alone Fails:
Consider the following real-world scenario:
- **Worker W** is requested for **Booking 1** (10:00 to 12:00 UTC).
- Simultaneously, another customer or dispatch worker attempts to assign **Worker W** to **Booking 2** (11:00 to 13:00 UTC).
- If Transaction 1 locks `Booking 1` (`SELECT ... FROM bookings WHERE id = 1 FOR UPDATE`) and Transaction 2 locks `Booking 2` (`SELECT ... FROM bookings WHERE id = 2 FOR UPDATE`), **neither transaction blocks the other**. Both query for existing bookings for Worker W. Because neither booking has been committed yet, both transactions see Worker W as completely free. Both insert assignments, resulting in a **catastrophic double-booking conflict**.
- Furthermore, if Worker W has no prior bookings in the database, a query like `SELECT id FROM bookings WHERE worker_id = W ... FOR UPDATE` matches **zero rows**, meaning MySQL InnoDB locks **no index records at all**, providing zero mutual exclusion.

---

#### The Correct MySQL 8.0 & Prisma Concurrency Strategy:
To guarantee complete isolation, House Boy uses a **Worker Resource Lock** combined with a **Strict Lock Ordering Hierarchy** and **Authoritative State Revalidation**:

```
+--------------------------------------------------------------------------+
|                 AUTHORITATIVE STATE REVALIDATION WORKFLOW                |
+--------------------------------------------------------------------------+
|                                                                          |
|  1. BEGIN TRANSACTION (Isolation Level: REPEATABLE READ)                 |
|                                                                          |
|  2. ACQUIRE LOCKS IN DETERMINISTIC ORDER:                                |
|     - SELECT id, status FROM bookings WHERE id = :booking_id FOR UPDATE;  |
|       (Prevents concurrent reassignments or race conditions on booking)  |
|     - SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE;   |
|       (Acts as exclusive in-database mutex for this worker's schedule)   |
|                                                                          |
|  3. AUTHORITATIVE STATE READ (Inside Transaction):                       |
|     - Re-read current booking row (status, scheduled times).             |
|     - Re-read current assignment rows for this booking.                  |
|     - [CRITICAL] Any early check performed outside the transaction was   |
|       only an optimization. Authoritative validation happens HERE.       |
|                                                                          |
|  4. VERIFY OPERATION VALIDITY:                                           |
|     - Verify booking status is still eligible for this transition        |
|       (e.g., customer did not cancel while transaction waited for lock). |
|     - For acceptance: verify assignment status is still 'offered'.       |
|                                                                          |
|  5. VERIFY OFFER EXPIRATION:                                             |
|     - Verify NOW() <= expires_at (offer countdown has not elapsed).      |
|                                                                          |
|  6. VERIFY WORKER AVAILABILITY & INTERVAL CONFLICTS:                     |
|     - Verify weekly working shifts (worker_availability).                |
|     - Verify absence of leaves/blocks (worker_availability_exceptions).  |
|     - Verify absence of overlapping active bookings + travel buffer:     |
|         existing_start < new_end + buffer AND                            |
|         existing_end   > new_start - buffer                              |
|                                                                          |
|  7. EVALUATION & ATOMIC MUTATION:                                        |
|     - IF invalid or conflict detected:                                   |
|         ROLLBACK;                                                        |
|         Raise WorkerScheduleConflictError / InvalidStateError;           |
|         Dispatch engine cascades to next candidate worker.               |
|     - IF ALL checks pass:                                                |
|         INSERT / UPDATE booking_assignments ...                          |
|         UPDATE bookings SET status = ... WHERE id = :booking_id;         |
|         INSERT INTO booking_status_histories ...                         |
|         COMMIT;                                                          |
+--------------------------------------------------------------------------+
```

---

#### Universal Worker Locking Across ALL Schedule & Availability Operations:
Every single operation that modifies, reserves, or frees a worker's schedule or working capacity must acquire an exclusive row lock on the **same `worker_profiles` row** (`SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE`) inside the **exact same transaction** as its validation and mutation:

1. **Weekly Availability Creation & Updates (`worker_availability`):**
   - *Scenario:* Worker updates recurring working hours (e.g. reducing Monday hours from 09:00–18:00 to 09:00–13:00).
   - *Locking:* Lock `worker_profiles` row exclusively.
   - *Validation:* Check that no confirmed or assigned bookings exist on that day of week outside the newly proposed hours.
   - *Mutation:* Update `worker_availability` and commit.
2. **Worker Leave Creation & Cancellation (`worker_availability_exceptions`):**
   - *Scenario:* Worker applies for sick leave or vacation on a specific calendar date $D$.
   - *Locking:* Lock `worker_profiles` row exclusively.
   - *Validation:* Check if any active bookings (`confirmed`, `assigned`, `accepted`, `in_progress`) exist on date $D$. If active bookings exist, reject the leave request or trigger admin reassignment alerts before permitting the leave block.
   - *Mutation:* Insert exception into `worker_availability_exceptions` and commit.
   - *Cancellation:* When cancelling an approved leave, lock `worker_profiles` row, delete/update the exception, and commit.
3. **Availability Exception Creation & Updates (`worker_availability_exceptions`):**
   - Any ad-hoc shift modification (e.g., overtime hours on a specific date) locks `worker_profiles` row to prevent concurrent assignment while hours are being adjusted.
4. **Assignment Creation (Offer Dispatch):**
   - Lock `bookings` row $\rightarrow$ Lock candidate `worker_profiles` row $\rightarrow$ Validate shift & interval conflicts $\rightarrow$ Insert `booking_assignments` (`offered`).
5. **Assignment Acceptance:**
   - Worker clicks "Accept" $\rightarrow$ Lock `bookings` row $\rightarrow$ Lock assigned `worker_profiles` row $\rightarrow$ Re-read authoritative assignment state $\rightarrow$ Verify status is still `offered` and `NOW() <= expires_at` $\rightarrow$ Verify no intervening assignments $\rightarrow$ Update assignment to `accepted` and booking to `accepted`.
6. **Reassignment (Decline / Timeout / Admin Reassign):**
   - Lock `bookings` row $\rightarrow$ Lock current `worker_profiles` row (transition assignment to `rejected`, `timed_out`, or `cancelled`) $\rightarrow$ Lock new candidate `worker_profiles` row $\rightarrow$ Validate availability $\rightarrow$ Insert new assignment (`offered`).
7. **Rescheduling:**
   - Customer/Admin updates booking date/time $\rightarrow$ Lock `bookings` row $\rightarrow$ Lock assigned `worker_profiles` row $\rightarrow$ Validate new $[S_N, E_N]$ interval with travel buffer against worker shifts and active jobs $\rightarrow$ Update `scheduled_date`, `scheduled_start_time`, `scheduled_end_time`.
8. **Cancellation & Assignment Release:**
   - Customer/Admin cancels booking $\rightarrow$ Lock `bookings` row $\rightarrow$ Lock assigned `worker_profiles` row $\rightarrow$ Update assignment status to `cancelled` $\rightarrow$ Update booking status to `cancelled`. This atomically frees the worker's schedule for future dispatch.

#### How Concurrent Availability Changes and Assignment Requests are Serialized:
Consider the classic race condition:
- Worker W applies for leave on Dec 1st at the exact millisecond the platform dispatch engine attempts to assign a Dec 1st booking to Worker W.
- **Without Worker Locking:** The leave check sees no booking; the dispatch check sees no leave. Both commit. Worker W is assigned a booking while on leave!
- **With Universal Worker Locking:**
  1. Both transactions issue `SELECT id FROM worker_profiles WHERE id = :worker_id FOR UPDATE`.
  2. Transaction 1 (e.g., Worker Leave) wins the lock first on InnoDB's clustered index record.
  3. Transaction 2 (Dispatch Engine) is blocked and waits in InnoDB's lock wait queue.
  4. Transaction 1 verifies no existing confirmed bookings on Dec 1st, inserts the leave exception, and commits, releasing the lock.
  5. Transaction 2 unblocks, acquires the lock on Worker W, and performs the **authoritative state read** inside its transaction.
  6. Transaction 2 queries `worker_availability_exceptions` for Dec 1st, detects the newly committed leave, determines Worker W is unavailable, and immediately aborts the assignment attempt.
  7. Worker W is never assigned a job on a leave date. Race conditions are completely serialized at the database engine level.

---

#### Prisma Interactive Transaction Implementation:
```typescript
await prisma.$transaction(
  async (tx) => {
    // 1. Lock Booking row first (strict deterministic lock ordering)
    const [booking] = await tx.$queryRaw<Array<{ id: string; status: string }>>(
      Prisma.sql`SELECT id, status FROM bookings WHERE id = ${bookingId} FOR UPDATE`
    );

    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    // 2. Lock Worker row second (in-database mutex for this worker's schedule)
    const [worker] = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT id FROM worker_profiles WHERE id = ${workerId} FOR UPDATE`
    );

    if (!worker) {
      throw new NotFoundError('Worker not found');
    }

    // 3. Authoritative state revalidation: verify booking is still eligible
    if (booking.status !== 'confirmed' && booking.status !== 'pending') {
      throw new InvalidStateError(`Booking status is ${booking.status}, cannot assign`);
    }

    // 4. Verify worker weekly shift availability (in local IST time)
    const shiftValid = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id FROM worker_availability
        WHERE worker_profile_id = ${workerId}
          AND day_of_week = ${localDayOfWeek}
          AND is_active = 1
          AND start_time <= ${localStartTime}
          AND end_time >= ${localEndTime}
      `
    );
    if (shiftValid.length === 0) {
      throw new WorkerScheduleConflictError('Booking falls outside worker working hours');
    }

    // 5. Verify absence of date-specific leave exceptions
    const leaveConflict = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT id FROM worker_availability_exceptions
        WHERE worker_profile_id = ${workerId}
          AND exception_date = ${scheduledDate}
          AND exception_type IN ('leave', 'unavailable')
      `
    );
    if (leaveConflict.length > 0) {
      throw new WorkerScheduleConflictError('Worker is on leave on this date');
    }

    // 6. Check for overlapping active assignments (incorporating 30m travel buffer)
    const conflicts = await tx.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        SELECT b.id
        FROM booking_assignments ba
        JOIN bookings b ON ba.booking_id = b.id
        WHERE ba.worker_profile_id = ${workerId}
          AND ba.status IN ('offered', 'accepted')
          AND b.status IN ('confirmed', 'assigned', 'accepted', 'in_progress')
          AND b.scheduled_start_time < ${newBookingEndWithBuffer}
          AND b.scheduled_end_time > ${newBookingStartWithBuffer}
      `
    );

    if (conflicts.length > 0) {
      throw new WorkerScheduleConflictError('Worker has an overlapping assignment');
    }

    // 7. Perform atomic mutations
    await tx.bookingAssignment.create({
      data: {
        bookingId,
        workerProfileId: workerId,
        status: 'offered',
        expiresAt: expirationDate,
      },
    });

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: 'assigned' },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status as any,
        toStatus: 'assigned',
        reason: 'Dispatched to worker',
      },
    });
  },
  {
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    timeout: 10000, // 10s maximum transaction duration
  }
);
```

---

#### Deadlock Mechanics, Error Handling & Retries:

> [!WARNING] Realistic Deadlock Guarantees
> Consistent lock acquisition ordering (`Bookings` $\rightarrow$ `WorkerProfiles`) **significantly minimizes** lock-order inversion deadlocks. However, **no relational database architecture can guarantee complete elimination of deadlocks**. Deadlocks may still arise due to:
> - Next-key and gap locks on secondary indexes (`idx_ba_worker_schedule`, `idx_bookings_schedule_conflict`) under InnoDB `REPEATABLE READ`.
> - Concurrent reassignments between two bookings involving swapped workers (e.g., Booking 1 moving Worker A $\rightarrow$ B, while Booking 2 moves Worker B $\rightarrow$ A).
> - Race conditions between background cleanup crons (e.g. timeout sweep) and worker actions.

**Deadlock Detection & Resolution Strategy:**
1. **InnoDB Deadlock Detection:** MySQL automatically detects circular lock-wait graphs via its background engine thread, chooses the transaction with the fewest modified rows as the victim, rolls it back, and returns:
   - MySQL Error Code: `1213: ER_LOCK_DEADLOCK` (`Deadlock found when trying to get lock; try restarting transaction`).
2. **Prisma Error Mapping:** Prisma surfaces transactional deadlocks or write conflicts as:
   - Error code `P2034`: *"Transaction failed due to a write conflict or a deadlock. Please retry your transaction."*
   - Raw query exceptions with native error code `1213`.
3. **Bounded Retries with Exponential Backoff & Jitter:**
   The dispatch service wraps assignment operations in a retry handler:
   ```typescript
   async function executeWithRetry<T>(
     fn: () => Promise<T>,
     maxRetries = 3,
     baseDelayMs = 50
   ): Promise<T> {
     let attempt = 0;
     while (attempt < maxRetries) {
       try {
         return await fn();
       } catch (error: any) {
         attempt++;
         const isDeadlock =
           error?.code === 'P2034' ||
           error?.meta?.code === 1213 ||
           error?.message?.includes('Deadlock');

         if (!isDeadlock || attempt >= maxRetries) {
           throw error;
         }

         // Randomized jitter: base * 2^attempt +/- jitter
         const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 25;
         await new Promise((resolve) => setTimeout(resolve, delay));
       }
     }
     throw new Error('Transaction retries exhausted');
   }
   ```
4. **Idempotency Safeguard:**
   Before acquiring locks, the dispatch service checks whether the booking or assignment has already reached the desired state (e.g., if a worker double-clicks "Accept", the second request observes `status === 'accepted'` and returns success immediately without acquiring redundant locks). Any early state check outside the transaction serves strictly as an optimization to bypass unnecessary lock overhead, never as authoritative validation.

---

### Decision 4B: Active Assignment Enforcement: Comparative Analysis & Architectural Recommendation

There are two candidate relational strategies to enforce **Constraint A (at most one active worker assignment per booking)**:

#### Approach 1: Virtual Generated Column + Unique Index on `booking_assignments` (Recommended for MVP)
```sql
ALTER TABLE booking_assignments 
ADD COLUMN active_booking_id VARCHAR(36) 
GENERATED ALWAYS AS (IF(status IN ('offered', 'accepted'), booking_id, NULL)) VIRTUAL;

CREATE UNIQUE INDEX uq_ba_active_booking ON booking_assignments (active_booking_id);
```
- **Referential Integrity Guarantee:**
  - `active_booking_id` is derived strictly from its own row's `booking_id`.
  - It is **physically impossible** for an assignment to reference or corrupt another booking's state.
  - No circular foreign keys exist. `booking_assignments` simply references `bookings.id`.
- **Unique Constraint Behavior:**
  - In MySQL, multiple `NULL` values do not collide (`NULL != NULL`).
  - Historical rows with `status IN ('rejected', 'timed_out', 'cancelled')` evaluate to `NULL`.
  - Only active rows (`offered` or `accepted`) evaluate to `booking_id`.
  - The unique index strictly guarantees that no two rows for the same `booking_id` can simultaneously be active.
- **Prisma Integration Trade-off:**
  - Prisma Schema Language (PSL) cannot declare `GENERATED ALWAYS AS` natively.
  - Requires a single custom migration step via `prisma migrate dev --create-only`, appending the DDL above.
  - In `schema.prisma`, `active_booking_id` is annotated with `@ignore` or omitted from client mutation types to prevent writes to the virtual column.

---

#### Approach 2: Pointer Column on `bookings` (`bookings.active_assignment_id`)
```prisma
model Booking {
  id                 String              @id @default(uuid()) @db.VarChar(36)
  activeAssignmentId String?             @unique @db.VarChar(36)
  activeAssignment   BookingAssignment?  @relation("ActiveAssignment", fields: [activeAssignmentId], references: [id])
  assignments        BookingAssignment[] @relation("AllAssignments")
}
```
- **Referential Integrity Vulnerability (Cross-Booking Pointer Bug):**
  - A standard foreign key on `bookings.active_assignment_id` references `booking_assignments.id`.
  - **Critical Flaw:** A standard foreign key **cannot verify** that the referenced assignment actually belongs to that booking! It is possible for `Booking B1` to accidentally point to an assignment belonging to `Booking B2` unless guarded by complex application logic.
  - *Attempted Schema Fix (Composite Foreign Key):*
    To enforce containment at the schema level, `booking_assignments` would require a unique index on `(id, booking_id)`, and `bookings` would require a composite foreign key:
    `FOREIGN KEY (active_assignment_id, id) REFERENCES booking_assignments(id, booking_id)`.
  - *Why Composite Circular FK Fails in Practice:*
    This introduces a **circular composite foreign key** between `bookings` and `booking_assignments`. Circular foreign keys severely complicate record insertion (neither record can be inserted without disabling foreign key checks or deferring constraints), cause cascade delete deadlocks, and are poorly supported by Prisma ORM.

---

#### Definitive Architectural Recommendation for MVP:

> [!IMPORTANT] Recommendation: Adopt Approach 1 (Virtual Generated Column)
> House Boy officially selects **Approach 1 (Virtual Generated Column + Unique Index on `booking_assignments`)** as the database standard:
> 1. **Air-Tight Referential Integrity:** Guarantees that active assignment exclusivity is scoped strictly to its own booking with zero possibility of cross-booking reference bugs.
> 2. **Eliminates Circular Dependencies:** `booking_assignments` references `bookings` in a clean, one-directional parent-child hierarchy.
> 3. **Zero Runtime Overhead:** Virtual column takes zero bytes of table storage.
> 4. **Prisma Standard Practice:** Using `prisma migrate dev --create-only` for advanced engine constraints is an industry-standard, fully supported Prisma workflow.

---

---

### Decision 4C: Formal Time Overlap & Buffer Rules

#### Mathematical Definition:
Let an existing confirmed booking $E$ have interval $[S_E, E_E]$ and a proposed booking $N$ have interval $[S_N, E_N]$, where $S$ and $E$ are UTC timestamps and $E > S$. Let $B_{travel}$ be the required travel buffer (e.g., 30 minutes).

Two bookings do **not conflict** if and only if one completes and provides sufficient travel buffer before the other starts:
$$E_E + B_{travel} \le S_N \quad \text{OR} \quad E_N + B_{travel} \le S_E$$

Applying De Morgan's Law, the **conflict condition** (when bookings overlap or violate buffer) is:
$$\mathbf{S_N < E_E + B_{travel}} \quad \land \quad \mathbf{S_E < E_N + B_{travel}}$$
Or equivalently:
$$\mathbf{S_N - B_{travel} < E_E} \quad \land \quad \mathbf{E_N + B_{travel} > S_E}$$

#### Edge Case Validation:

| Scenario | Interval Parameters ($B_{travel} = 30\text{m}$) | Conflict Check Result | Rationale |
| :--- | :--- | :--- | :--- |
| **1. Back-to-Back (Zero Gap)** | $E_1 = 12:00$, $S_2 = 12:00$ | **CONFLICT** | $S_2 (12:00) < E_1 + 30\text{m} (12:30)$ is TRUE. Worker cannot instantly teleport between locations. |
| **2. Booking During Buffer** | $E_1 = 12:00$, $S_2 = 12:15$ | **CONFLICT** | $S_2 (12:15) < E_1 + 30\text{m} (12:30)$ is TRUE. Proposed booking starts during worker's transit window. |
| **3. Exact Buffer Boundary** | $E_1 = 12:00$, $S_2 = 12:30$ | **NO CONFLICT (Valid)** | $S_2 (12:30) < E_1 + 30\text{m} (12:30)$ is FALSE. Transit window exactly satisfied. |
| **4. Prior Booking Buffer Boundary** | $S_2 = 14:00$, $E_1 = 13:30$ | **NO CONFLICT (Valid)** | $E_1 (13:30) \le S_2 - 30\text{m} (13:30)$. Transit window before proposed job is satisfied. |
| **5. Cancelled Booking** | $E_1 = 12:00$ (`status = 'cancelled'`) | **NO CONFLICT (Ignored)** | Active conflict queries filter: `b.status IN ('confirmed', 'assigned', 'accepted', 'in_progress')` and `ba.status IN ('offered', 'accepted')`. Cancelled jobs release the time slot immediately. |
| **6. Rescheduled Booking** | Booking shifts from 10:00 to 15:00 | **RE-VALIDATED** | Old time slot is released, and the new slot $[15:00, 17:00]$ is checked against worker's shift and other bookings. |
| **7. Time Zone Conversion** | UTC Storage vs. IST Display | **PRESERVED** | Storage is strictly UTC (`DATETIME(3)`). Weekly shift definitions (`worker_availability.start_time`, `end_time`) and `day_of_week` represent local working hours (IST, UTC+05:30). The API converts UTC times to IST prior to matching shift availability windows (e.g. `2026-12-01 21:00:00 UTC` = `2026-12-02 02:30:00 IST`, shifting `day_of_week` from Tuesday to Wednesday). |

---

### Decision 5: Financial Precision & Payment Idempotency
- **Selected Design:** `DECIMAL(12, 2)` for all monetary fields, coupled with unique `idempotency_key` on `payment_transactions`.
- **Rationale:** Floating-point numbers (`FLOAT`/`DOUBLE`) introduce binary rounding errors (e.g., $19.9999997) that compound over ledger transactions. `DECIMAL(12, 2)` provides exact base-10 arithmetic up to 9,999,999,999.99 INR.
- **Idempotency:** When the mobile client or web frontend triggers payment creation or retries after a network timeout, it transmits an `Idempotency-Key` header. The database unique constraint `uq_pt_idempotency` rejects duplicate inserts, preventing double-debits.

---

## 2. Future Extensibility: Recurring Bookings (Deferred to Post-MVP)

### Clarification on Recurring Booking Schedule Entity
- **Status in MVP:** The entity `RecurringBookingSchedule` is **explicitly deferred to post-MVP**. It is **not** included in the core 21-entity schema for Stage 6.
- All bookings in the MVP schema are normal, individual `bookings` records.
- In the future, when recurring bookings are introduced:
  1. A parent template entity (`recurring_booking_schedules`) will be created to store recurring frequencies (daily, weekly, monthly) and recurrence rules.
  2. Concrete individual bookings will continue to be generated as standard rows in `bookings` (optionally storing a nullable `recurring_schedule_id` foreign key).
  3. Pre-generating infinite future bookings will be avoided; instead, an automated scheduler will instantiate bookings 7 days in advance.

---

## 3. MVP Business Rules – Proposed

> [!IMPORTANT]
> The following rules represent **proposed working assumptions** for the Phase 1 MVP data model. They are documented here to provide deterministic constraints for schema design, but remain subject to formal stakeholder sign-off:

1. **Worker Allocation per Booking:**
   - Exactly **one worker per booking** for the initial launch. Bookings requiring teams of multiple workers are deferred to a future phase or modeled as separate sub-service bookings.
2. **Dispatch Mechanism:**
   - **Centralized sequential worker offers** (Uber/Urban Company style). The dispatch algorithm selects the best qualified, available worker and issues an offer with a finite expiration deadline (e.g. 60 seconds). If rejected or timed out, the system sequentially dispatches to the next candidate worker.
3. **Service Duration & Billing:**
   - Services support either **fixed duration** or **customer-selected hourly bookings**, configured per service in `service_pricing` and `services`.
4. **Cancellation Policy:**
   - **No customer-initiated cancellation after service starts** (`in_progress`). Once work commences, cancellations can only be executed by an Admin with mandatory audit logging and reason codes.
5. **Payment Method at Launch:**
   - **Online prepaid payments only** (Razorpay integration). Cash on Delivery (COD) and offline cash collections are deferred to post-MVP to eliminate worker settlement and commission clawback complexity at launch.
6. **Recurring Bookings:**
   - **Explicitly deferred to post-MVP**. All bookings at launch are one-time scheduled home services.

---

## 4. Important Business Questions & Architectural Impact

The following operational questions remain open for formal stakeholder confirmation:

### Question 1: Post-Job Variable Billing vs. Upfront Authorization
- *Context:* If hourly services extend beyond estimated duration, should the system support post-completion balance capture, or must customers book additional hours via an add-on booking?
- *Architectural Impact:* Post-completion balance capture requires payment authorization-and-capture support in `payment_transactions`.

### Question 2: Grace Period & Worker Arrival Timeout
- *Context:* If an assigned worker does not arrive on site within 30 minutes of scheduled start time, does the system auto-cancel or auto-reassign?
- *Architectural Impact:* Dictates cron jobs querying `bookings` where `status = 'accepted'` and `scheduled_start_time < NOW() - INTERVAL 30 MINUTE`.

### Question 3: Minimum Rescheduling Notice Window
- *Context:* How many hours before the scheduled time can a customer reschedule without penalty?
- *Architectural Impact:* Handled in booking update mutation logic; does not require schema changes.

### Question 4: Payment Model: Prepaid Online vs. Cash on Delivery (COD)
- *Current Model:* `payment_transactions.provider` supports `razorpay` and `cash_on_delivery`.
- *Open Decision:* Will Cash on Delivery (paying the worker in cash upon job completion) be permitted at launch?
- *Architectural Impact:* With COD, the platform must track worker cash collections as a platform liability and deduct the platform commission from the worker's subsequent online payouts (worker settlement ledger).

### Question 5: Dispatch Mechanism: Centralized Dispatch vs. Open Marketplace
- *Current Model:* `booking_assignments` supports sequential single-worker offers (`offered`, `accepted`, `rejected`, `timed_out`).
- *Open Decision:* Does the system use:
  - **Option A (Centralized Dispatch - Uber/Urban Company model):** Algorithmically selects the best worker, sends a direct offer with a 60-second expiration countdown. If rejected or timed out, cascades to the next worker.
  - **Option B (Open Marketplace - TaskRabbit model):** Broadcasts available jobs to all eligible workers within a 10 km radius; first worker to accept claims the job.
- *Architectural Impact:* Option A matches the current `booking_assignments` design with sequential offers. Option B would require concurrent broadcast offers with atomic claim locking (`UPDATE booking_assignments SET status = 'accepted' WHERE booking_id = ? AND status = 'broadcast' LIMIT 1`).
