# House Boy — Stage 8.6.1: Worker Registration & Profile Management Report

## 1. Existing Architecture Inspected

Before implementing Stage 8.6.1, the following existing components were inspected and reused without modifying the database schema or weakening existing authentication/booking authorization:

- **Database Schema (`apps/api/prisma/schema.prisma`)**:
  - `User` (`fullName`, `email`, `phone`, `avatarUrl`, `status`, `deletedAt`)
  - `UserRole` (`userId`, `role`, `assignedAt`, `assignedBy`)
  - `WorkerProfile` (`id`, `userId`, `verificationStatus`, `bio`, `experienceYears`, `isAvailable`, `isVerified`, `averageRating`, `totalReviews`, `totalCompletedJobs`, `verifiedAt`, `verifiedBy`, `rejectionReason`)
  - `WorkerService` (`id`, `workerProfileId`, `serviceId`, `isActive`)
  - `WorkerVerificationDocument` (`id`, `workerProfileId`, `documentType`, `documentNumber`, `fileUrl`, `status`, `rejectionReason`, `verifiedAt`, `verifiedBy`)
  - `WorkerVerificationStatus` enum (`pending`, `approved`, `rejected`, `suspended`)
  - `WorkerDocumentType` enum (`aadhaar`, `pan_card`, `driving_license`, `police_clearance`, `trade_certificate`, `other`)
  - `WorkerDocumentStatus` enum (`pending`, `verified`, `rejected`)
- **Authentication & Authorization (`apps/api/src/common/middleware/auth.middleware.ts`)**:
  - `authenticate`, `requireAuth`, `requireActiveUser`, `requireAdmin`, and `requireApprovedWorker`.
- **Booking Dispatch & Execution (`apps/api/src/modules/bookings/bookings.service.ts`, `scheduling.utils.ts`)**:
  - `assignWorkerToBooking`, `isWorkerAvailableForSlot`, `updateBookingStatusByWorker`, `acceptWorkerOffer`, `startWorkerService`, `completeWorkerService`.
- **Firebase Configuration (`apps/api/src/config/firebase.ts`, `apps/api/src/config/env.ts`)**:
  - Firebase Admin SDK initialization extended with private Firebase Storage bucket support (`FIREBASE_STORAGE_BUCKET`).
- **Admin & Mobile Foundations**:
  - `apps/admin/src/features/workers/pages/WorkersPage.tsx` (placeholder replaced with full module)
  - `apps/mobile/app/(worker)/index.tsx`, `apps/mobile/app/(auth)/worker-entry.tsx`, `apps/mobile/app/(customer)/(tabs)/profile.tsx`

---

## 2. Worker Onboarding Flow & Mobile Screens

### Implemented Screens & Services
- **Onboarding Wizard**: `apps/mobile/app/(worker)/onboarding.tsx`
  - **Step 1 – Personal Information**: Full name, phone number, read-only verified email from authenticated account, optional profile photo URL.
  - **Step 2 – Professional Information**: Professional summary/bio and years of experience.
  - **Step 3 – Service Skills**: Fetches active service categories and active services from `/api/v1/services/categories` and `/api/v1/services`; supports multi-select; inactive services are excluded.
  - **Step 4 – Working Area (Proposed Chennai Pilot)**: Displays proposed Chennai pilot city (`Tamil Nadu`, `Chennai`) and proposed pilot PIN codes (`600004`, `600005`, `600006`, `600008`, `600010`, `600014`, `600017`, `600018`, `600020`, `600028`, `600030`, `600034`) with an explicit notice that these are **proposed pilot areas only and NOT activated service zones**.
  - **Step 5 – Verification Documents**: Supports selecting document type, optional document number, and file upload (JPEG, PNG, PDF up to 5 MB) with client-side validation.
- **Worker Profile Management**: `apps/mobile/app/(worker)/profile.tsx`
  - Displays derived verification status (`Not Started`, `Draft`, `Submitted`, `Under Review`, `Approved`, `Rejected`, `Suspended`).
  - Shows admin feedback and `rejectionReason` when rejected or suspended.
  - Allows editing personal/professional info, updating active service skills, toggling availability (only when `approved`), and uploading/resubmitting verification documents.
- **Navigation Integration**:
  - `apps/mobile/app/(customer)/(tabs)/profile.tsx`: Added shortcut to `/(worker)/onboarding` or `/(worker)/profile`.
  - `apps/mobile/app/(worker)/index.tsx`: Added `Profile` header button and `Manage Profile & Verification` button on the unapproved/pending state card.
  - `apps/mobile/app/(auth)/worker-entry.tsx`: Updated `Apply Now` to route authenticated users to `/(worker)/onboarding` (or `/(worker)/profile`) and unauthenticated users to `/(auth)/register`.

---

## 3. Backend APIs (`apps/api`)

### Worker Endpoints (`/api/v1/workers/*`, protected by `requireAuth` + `requireActiveUser`)
- `GET /api/v1/workers/profile` — Retrieves authenticated worker's profile, services, masked document metadata, and derived onboarding status.
- `POST /api/v1/workers/profile` — Creates `WorkerProfile` in `pending` status (`isVerified: false`, `isAvailable: false`), assigns `Role.worker` in `UserRole`, validates all `serviceIds` are active services in active categories, and syncs `WorkerService`.
- `PATCH /api/v1/workers/profile` — Updates permitted personal/professional fields and active `serviceIds` with strict ownership derived from `req.dbUser.id`. Prevents non-approved workers from setting `isAvailable: true`.
- `GET /api/v1/workers/verification` — Returns worker verification status, admin feedback, and document metadata.
- `POST /api/v1/workers/verification/documents` — Validates MIME type, magic bytes (JPEG/PNG/PDF), and size (≤ 5 MB), uploads to private Firebase Storage, stores internal object path in `WorkerVerificationDocument.fileUrl`, and resets `rejected` profiles back to `pending` on resubmission.
- `GET /api/v1/workers/verification/status` — Returns lightweight verification status summary.

### Admin Endpoints (`/api/v1/admin/workers/*`, protected by `requireAuth` + `requireAdmin`)
- `GET /api/v1/admin/workers` — Paginated worker listing with search (`fullName`, `email`, `phone`) and filters (`verificationStatus`, `serviceId`, `isAvailable`).
- `GET /api/v1/admin/workers/:id` — Full worker profile, services, latest decision metadata, and verification documents with short-lived signed URLs.
- `GET /api/v1/admin/workers/:id/documents` — Returns verification documents with 5-minute v4 signed URLs.
- `POST /api/v1/admin/workers/:id/approve` — Approves worker (`verificationStatus: 'approved'`, `isVerified: true`), marks pending documents `verified`, creates worker notification, and logs audit event. Requires at least 1 uploaded document.
- `POST /api/v1/admin/workers/:id/reject` — Rejects worker with mandatory `reason` (min 5 chars), sets `isVerified: false`, `isAvailable: false`, creates notification, and logs audit event.
- `POST /api/v1/admin/workers/:id/suspend` — Suspends worker with mandatory `reason` (min 5 chars), sets `isVerified: false`, `isAvailable: false`, creates notification, and logs audit event.

---

## 4. Admin Verification Workflow (`apps/admin`)

- **Workers Listing (`apps/admin/src/features/workers/pages/WorkersPage.tsx`)**:
  - Displays worker name, email/phone, registration date, selected services, verification status, document count, and availability/suspension status.
  - Supports search, verification status filter, service filter, and pagination.
- **Worker Detail & Verification Modal (`apps/admin/src/features/workers/components/WorkerDetailModal.tsx`)**:
  - Displays full profile, bio, experience, selected services, latest verification decision, and documents with 5-minute signed links.
  - Provides Approve, Reject (mandatory reason), and Suspend (mandatory reason) actions.

---

## 5. Document Security & Authorization Rules

- Verification documents are uploaded to private Firebase Storage (`worker-documents/<workerProfileId>/<documentId>.<ext>`) with `public: false` and `cacheControl: 'private, max-age=0, no-store'`.
- Public document URLs are never generated or stored.
- Document numbers are masked (`****1234`) in API responses and never logged.
- File signatures (magic bytes) are verified on the server against declared MIME types (`image/jpeg`, `image/png`, `application/pdf`), and payloads are capped at 5 MB.
- Short-lived signed URLs (300 seconds TTL) are generated on-demand exclusively for authenticated `admin` users.
- Booking authorization (`requireApprovedWorker` and `assignWorkerToBooking`) continues to enforce that only active, approved, verified, available workers with the matching active `WorkerService` can receive or execute bookings.

---

## 6. Proposed Database Schema & Policy Changes (Stopped for Review)

Per Stage 8.6.1 database safety rules, `apps/api/prisma/schema.prisma` was **not modified** and no `prisma db push` or migrations were executed. The following missing fields/models are documented for review and approval:

1. **Proposed `WorkerProfile` & `WorkerVerificationStatus` Extensions**:
   - Add optional professional fields: `headline` (`VarChar(150)`), `previousExperience` (`Text`), `languages` (`Json` or `VarChar(255)`).
   - Optionally expand `WorkerVerificationStatus` enum if `draft` and `under_review` must be persisted server-side (currently derived cleanly from `pending` + document count).
2. **Proposed `WorkerServiceArea` / `ServiceZone` Model (Chennai Pilot)**:
   - To persist Step 4 working area (`state`, `city`, `locality`, `postalCode`, `serviceRadiusKm`) and manage service-zone activation without hardcoding availability:
   ```prisma
   model ServiceZone {
     id         String   @id @default(uuid()) @db.VarChar(36)
     city       String   @db.VarChar(100)
     state      String   @db.VarChar(100)
     postalCode String   @unique @map("postal_code") @db.VarChar(20)
     locality   String?  @db.VarChar(150)
     isActive   Boolean  @default(false) @map("is_active")
     createdAt  DateTime @default(now()) @map("created_at") @db.DateTime(3)
     updatedAt  DateTime @updatedAt @map("updated_at") @db.DateTime(3)
     @@map("service_zones")
   }
   ```
   - Plus a `WorkerServiceArea` table linking `workerProfileId` to `state`, `city`, `locality`, `postalCode`, and `serviceRadiusKm`.
3. **Proposed `WorkerVerificationAudit` Model**:
   - Currently `WorkerProfile` stores only the latest decision (`verifiedAt`, `verifiedBy`, `rejectionReason`), supplemented by `Notification` records and structured logs. A dedicated audit table is proposed for full immutable decision history:
   ```prisma
   model WorkerVerificationAudit {
     id              String                   @id @default(uuid()) @db.VarChar(36)
     workerProfileId String                   @map("worker_profile_id") @db.VarChar(36)
     fromStatus      WorkerVerificationStatus @map("from_status")
     toStatus        WorkerVerificationStatus @map("to_status")
     decidedByUserId String                   @map("decided_by_user_id") @db.VarChar(36)
     reason          String?                  @db.Text
     createdAt       DateTime                 @default(now()) @map("created_at") @db.DateTime(3)
     @@index([workerProfileId, createdAt])
     @@map("worker_verification_audits")
   }
   ```
4. **Proposed Verification Document Policy (For Review)**:
   - No mandatory legal document policy was invented in code. Proposed minimum policy for admin approval review: 1 Government Identity Proof (`aadhaar`, `pan_card`, or `driving_license`) + 1 Address/Background Proof (`police_clearance` or utility/address proof) + Profile Photograph, plus `trade_certificate` for specialized electrical/plumbing categories.

---

## 7. Verification & Test Results

| Check | Command | Result |
| --- | --- | --- |
| Shared Package Build | `pnpm --filter @house-boy/shared run build` | Passed (`tsc`, 0 errors) |
| Backend Typecheck & Build | `pnpm --filter @house-boy/api run typecheck` & `build` | Passed (`tsc`, 0 errors) |
| Backend Test Suite | `pnpm --filter @house-boy/api run test` | Passed (21 suites, 229 tests) |
| Mobile Tests | `pnpm --filter @house-boy/mobile run test` | Passed (14 suites, 124 tests) |
| Mobile Typecheck | `pnpm --filter @house-boy/mobile run typecheck` | Passed (`tsc --noEmit`, 0 errors) |
| Mobile ESLint | `pnpm --filter @house-boy/mobile run lint` | Passed (0 errors) |
| Admin Build & Typecheck | `pnpm --filter @house-boy/admin run build` | Passed (`tsc --noEmit && vite build`) |
| Admin ESLint | `pnpm --filter @house-boy/admin run lint` | Passed (0 errors) |
| Android Expo Export | `npx expo export --platform android` | Passed (1667 modules, `4.7MB` `.hbc`) |

---

## 8. Remaining Limitations

- **Native Mobile Document Picker**: Web file upload (`<input type="file">`) is wired directly; on native iOS/Android, adding `expo-document-picker` / `expo-image-picker` (requires native dependency approval) will enable direct device gallery/file selection from the onboarding and profile screens.
- **Working Area & Audit Persistence**: Working area persistence and immutable multi-decision audit history await approval of the proposed Prisma schema additions in Section 6.
- **Screenshots**: UI verification was performed via automated unit/integration tests and production bundles (`vite build` and `expo export --platform android`).
