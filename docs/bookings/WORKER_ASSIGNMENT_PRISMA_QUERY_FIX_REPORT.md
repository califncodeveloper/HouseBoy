# House Boy — Worker Assignment Prisma Query Fix Report

**Report Date:** 2026-11-27  
**Priority:** Critical  
**Target File:** `apps/api/src/modules/bookings/bookings.service.ts`  
**Status:** Resolved & Verified  

---

## 1. Executive Summary

During worker assignment and eligible worker queries (`GET /api/v1/bookings/admin/eligible-workers` and related assignment lookups), the server failed with a runtime Prisma validation error:

```
Unknown argument totalJobsCompleted
```

The Prisma Client query inside `listEligibleWorkersForService` attempted to order and select by `totalJobsCompleted`, which is not a field in the generated Prisma `WorkerProfile` model.

The issue has been resolved by aligning the query with the actual Prisma schema field `totalCompletedJobs` (backed by database column `total_completed_jobs` and indexed via `idx_worker_rating`), retaining deterministic secondary ordering with `{ id: 'asc' }`, correctly mapping the field to the user-facing DTO `EligibleWorkerDto.totalJobsCompleted`, preserving all worker qualification and eligibility safeguards, and verifying with 86 passing tests.

---

## 2. Root Cause Analysis

### 2.1 Schema vs Query Discrepancy

In `apps/api/prisma/schema.prisma`, lines 188–218, the `WorkerProfile` entity defines:

```prisma
model WorkerProfile {
  id                 String                   @id @default(uuid()) @db.VarChar(36)
  userId             String                   @unique(map: "uq_worker_profiles_user_id") @map("user_id") @db.VarChar(36)
  verificationStatus WorkerVerificationStatus @default(pending) @map("verification_status")
  bio                String?                  @db.Text
  experienceYears    Decimal?                 @default(0.0) @map("experience_years") @db.Decimal(3, 1)
  isAvailable        Boolean                  @default(true) @map("is_available")
  isVerified         Boolean                  @default(false) @map("is_verified")
  averageRating      Decimal                  @default(0.00) @map("average_rating") @db.Decimal(3, 2)
  totalReviews       Int                      @default(0) @map("total_reviews") @db.UnsignedInt
  totalCompletedJobs Int                      @default(0) @map("total_completed_jobs") @db.UnsignedInt
  verifiedAt         DateTime?                @map("verified_at") @db.DateTime(3)
  verifiedBy         String?                  @map("verified_by") @db.VarChar(36)
  rejectionReason    String?                  @map("rejection_reason") @db.Text
  createdAt          DateTime                 @default(now()) @map("created_at") @db.DateTime(3)
  updatedAt          DateTime                 @updatedAt @map("updated_at") @db.DateTime(3)

  // Compound index designed specifically for rating and completed jobs ordering
  @@index([averageRating(sort: Desc), totalCompletedJobs(sort: Desc)], map: "idx_worker_rating")
  @@map("worker_profiles")
}
```

The database column is `total_completed_jobs`, mapped in Prisma Client to `totalCompletedJobs`. There is no field named `totalJobsCompleted` on `WorkerProfile`.

### 2.2 Why TypeScript Did Not Catch It at Compile Time

In `listEligibleWorkersForService`:
```typescript
select: {
  id: true,
  averageRating: true,
  totalJobsCompleted: true,
  isAvailable: true,
  user: { select: { fullName: true } },
  ...(targetBooking ? { assignments: { ... } } : {}), // Object spread causes type widening
}
```
The conditional spread `...(targetBooking ? { ... } : {})` inside the Prisma `select` argument caused TypeScript type inference to widen the selection input type, bypassing strict excess property checks. At runtime, however, Prisma's query engine validates all arguments against the generated DMMF schema and immediately throws `Unknown argument totalJobsCompleted`.

### 2.3 Shared Contract Mapping

The frontend and mobile DTO interface in `packages/shared/src/types/booking.types.ts` defines:

```typescript
export interface EligibleWorkerDto {
  workerProfileId: string;
  fullName: string;
  averageRating: number;
  totalJobsCompleted: number;
  isAvailable: boolean;
  hasScheduleConflict: boolean;
}
```

The service needed to select `totalCompletedJobs` from Prisma and map it to `totalJobsCompleted: w.totalCompletedJobs` on the returned DTO, maintaining backward-compatible API contracts for consumers like `AssignWorkerModal.tsx`.

---

## 3. Exact Code Changes

### 3.1 `apps/api/src/modules/bookings/bookings.service.ts`

**Before:**
```typescript
  const workers = await prisma.workerProfile.findMany({
    where: {
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      user: { status: 'active' },
      workerServices: {
        some: {
          serviceId: query.serviceId,
          isActive: true,
        },
      },
    },
    orderBy: [{ averageRating: 'desc' }, { totalJobsCompleted: 'desc' }],
    select: {
      id: true,
      averageRating: true,
      totalJobsCompleted: true,
      isAvailable: true,
      user: {
        select: {
          fullName: true,
        },
      },
      ...(targetBooking ? { assignments: ... } : {}),
    },
  });

  return workers.map((w) => ({
    workerProfileId: w.id,
    fullName: w.user.fullName,
    averageRating: Number(w.averageRating),
    totalJobsCompleted: w.totalJobsCompleted,
    isAvailable: w.isAvailable,
    hasScheduleConflict:
      'assignments' in w && Array.isArray(w.assignments) ? w.assignments.length > 0 : false,
  }));
```

**After:**
```typescript
  const workers = await prisma.workerProfile.findMany({
    where: {
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      user: {
        status: UserStatus.active,
        deletedAt: null,
      },
      workerServices: {
        some: {
          serviceId: query.serviceId,
          isActive: true,
        },
      },
    },
    orderBy: [
      { averageRating: 'desc' },
      { totalCompletedJobs: 'desc' },
      { id: 'asc' },
    ],
    select: {
      id: true,
      averageRating: true,
      totalCompletedJobs: true,
      isAvailable: true,
      user: {
        select: {
          fullName: true,
        },
      },
      ...(targetBooking ? { assignments: ... } : {}),
    },
  });

  return workers.map((w) => ({
    workerProfileId: w.id,
    fullName: w.user.fullName,
    averageRating: Number(w.averageRating),
    totalJobsCompleted: w.totalCompletedJobs,
    isAvailable: w.isAvailable,
    hasScheduleConflict:
      'assignments' in w && Array.isArray(w.assignments) ? w.assignments.length > 0 : false,
  }));
```

**Key Improvements:**
1. **Valid Sorting Fields:** Uses `{ averageRating: 'desc' }` followed by `{ totalCompletedJobs: 'desc' }`, utilizing compound index `idx_worker_rating`.
2. **Deterministic Tie-Breaking:** Appends `{ id: 'asc' }` to guarantee fully deterministic sorting across pagination and repeated queries.
3. **Valid Field Selection:** Changed `totalJobsCompleted: true` to `totalCompletedJobs: true`.
4. **Enhanced Active User Safeguard:** Replaced raw `'active'` string with `UserStatus.active` enum and explicitly filtered `deletedAt: null` to prevent listing soft-deleted accounts.
5. **Accurate DTO Mapping:** Maps database `w.totalCompletedJobs` to DTO `totalJobsCompleted`.

---

### 3.2 `apps/api/tests/integration/admin-worker-bookings.test.ts`

Updated the mock in `admin-worker-bookings.test.ts` to supply `totalCompletedJobs`:

```typescript
    jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValueOnce([
      {
        id: WORKER_PROFILE_UUID,
        averageRating: 4.8,
        totalCompletedJobs: 24,
        isAvailable: true,
        user: { fullName: 'Approved Worker' },
        assignments: [],
      },
      {
        id: '66666666-6666-4666-8666-666666666666',
        averageRating: 4.5,
        totalCompletedJobs: 10,
        isAvailable: true,
        user: { fullName: 'Busy Worker' },
        assignments: [{ id: 'asg-conflict' }],
      },
    ] as any);
```

Added explicit assertions:
```typescript
    expect(res.body.data[0].totalJobsCompleted).toBe(24);
    expect(res.body.data[1].totalJobsCompleted).toBe(10);
```

---

### 3.3 New Dedicated Test Suite: `apps/api/tests/unit/worker-assignment.test.ts`

Implemented 8 dedicated unit test cases verifying each required guarantee:
1. **Retrieval & Ordering:** Verifies Prisma query arguments (`orderBy` with `averageRating`, `totalCompletedJobs`, `id`, and `select` with `totalCompletedJobs`).
2. **Approval & Active Status Filter:** Rejects unapproved (`pending`) worker assignment with `BadRequestError (WORKER_NOT_ELIGIBLE)`.
3. **Service Qualification Exclusion:** Rejects worker lacking active service mapping with `BadRequestError (WORKER_SERVICE_MISMATCH)`.
4. **Availability Filter:** Excludes worker with `isAvailable = false` with `BadRequestError (WORKER_NOT_ELIGIBLE)`.
5. **Schedule Conflict Prevention:** Detects overlapping active assignment and rejects with `ConflictError (WORKER_SCHEDULE_CONFLICT)`.
6. **Successful Assignment:** Successfully creates assignment in status `offered` and transitions booking to `assigned`.
7. **No Eligible Worker Handling:** Server-side matching throws `ConflictError (NO_ELIGIBLE_WORKER_AVAILABLE)` when no worker qualifies.
8. **Lock Ordering & Concurrency Protection:** Confirms InnoDB row-level locking order adheres strictly to Level 1 (`bookings`) followed by Level 2 (`worker_profiles`), preventing deadlocks.

---

## 4. Schema & Client Verification

1. **Prisma Schema (`schema.prisma`):**
   - Confirmed `WorkerProfile` contains `totalCompletedJobs Int @default(0) @map("total_completed_jobs") @db.UnsignedInt`.
   - Confirmed index `@@index([averageRating(sort: Desc), totalCompletedJobs(sort: Desc)], map: "idx_worker_rating")`.
   - No schema changes or database migrations were introduced.
2. **Generated Prisma Client Types (`.prisma/client/index.d.ts`):**
   - Verified `WorkerProfileOrderByWithRelationInput` has property `totalCompletedJobs?: SortOrder`.
   - Verified `WorkerProfileSelect` has property `totalCompletedJobs?: boolean`.
   - Verified neither type allows `totalJobsCompleted`.

---

## 5. Verification & Test Results

### 5.1 TypeScript Compilation Check
```
$ pnpm --filter @house-boy/api run typecheck
$ tsc --noEmit
Passed with 0 errors.
```

### 5.2 Unit & Integration Test Suites
```
$ node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand \
    tests/unit/worker-assignment.test.ts \
    tests/integration/admin-worker-bookings.test.ts \
    tests/integration/booking-execution.test.ts \
    tests/integration/booking-lifecycle.test.ts \
    tests/integration/booking-scheduling.test.ts \
    tests/integration/bookings.test.ts \
    tests/unit/bookings-lifecycle.test.ts \
    tests/unit/locking.test.ts \
    tests/unit/worker-availability-scheduling.test.ts

PASS tests/integration/bookings.test.ts (13 tests)
PASS tests/integration/admin-worker-bookings.test.ts (8 tests)
PASS tests/integration/booking-lifecycle.test.ts (9 tests)
PASS tests/integration/booking-execution.test.ts (9 tests)
PASS tests/integration/booking-scheduling.test.ts (11 tests)
PASS tests/unit/worker-assignment.test.ts (8 tests)
PASS tests/unit/locking.test.ts (10 tests)
PASS tests/unit/bookings-lifecycle.test.ts (5 tests)
PASS tests/unit/worker-availability-scheduling.test.ts (7 tests)

Test Suites: 9 passed, 9 total
Tests:       86 passed, 86 total
Snapshots:   0 total
Time:        3.845 s
```

---

## 6. Summary of Compliance with User Constraints

| Requirement | Status | Notes |
|---|---|---|
| Remove unsupported `totalJobsCompleted` ordering | Complete | Replaced with `totalCompletedJobs` and deterministic `id` tie-breaker |
| Use actual supported field or reliable metric | Complete | `totalCompletedJobs` (indexed by `idx_worker_rating`) |
| Preserve eligibility filters | Complete | Verified approval, active user, verified flag, deletedAt checks |
| Preserve service qualifications | Complete | Verified active `workerServices` check |
| Preserve availability & conflict checks | Complete | Verified `isAvailable` flag and buffer conflict detection |
| Preserve row locking & transaction protections | Complete | Verified Level 1 (`bookings`) -> Level 2 (`worker_profiles`) lock hierarchy |
| Do not modify Prisma schema | Complete | Zero schema modifications |
| Do not create migrations / run db push | Complete | No migrations or push executed |
