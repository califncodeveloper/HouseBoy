# Stage 8.6.4: Booking Notifications & Alerts Implementation Report

## Executive Summary

Stage 8.6.4 implements an end-to-end booking notification and alert system across `@house-boy/shared`, `apps/api`, `apps/mobile`, and `apps/admin`. It builds directly upon the existing MySQL schema (`Notification` and `UserDevice`), existing Firebase infrastructure, and existing booking lifecycle services without schema alterations or breaking changes.

The implementation strictly honors transaction safety: database state changes and in-app notifications are committed first within MySQL transactions, and external Firebase Cloud Messaging (FCM) push requests are dispatched asynchronously post-commit. If FCM delivery fails or encounters an invalid token, the core booking transaction remains completely unaffected, and stale device tokens are automatically marked inactive.

---

## 1. Existing Architecture Inspection

### Prisma Models
- **`Notification`**:
  - `id`: UUID (v4)
  - `userId`: Foreign key to `User(id)` with cascading deletion
  - `title`: VarChar(150)
  - `message`: Text
  - `type`: VarChar(50)
  - `metadata`: Json nullable (holds `bookingId`, `bookingReference`, `status`, `idempotencyKey`)
  - `isRead`: Boolean (default `false`)
  - `readAt`: DateTime(3) nullable
  - `createdAt`: DateTime(3) default now
  - Multi-column index: `@@index([userId, isRead, createdAt(sort: Desc)], map: "idx_notifications_user_unread")`
- **`UserDevice`**:
  - `id`: UUID (v4)
  - `userId`: Foreign key to `User(id)`
  - `fcmToken`: VarChar(255) unique
  - `deviceType`: Enum `DeviceType` (`ios`, `android`, `web`)
  - `appVersion`: VarChar(30) nullable
  - `isActive`: Boolean default `true`
  - `lastSeenAt`: DateTime(3)
  - `createdAt`: DateTime(3)

### Firebase Infrastructure
- Backend initialization in `apps/api/src/config/firebase.ts` connects using `admin.credential.cert` with fallback to unconfigured mode in development/testing.
- Extended `firebaseService` with `getFirebaseMessaging()` returning `admin.messaging(firebaseApp)`.
- Client-side in `apps/mobile/src/services/push.service.ts` registers tokens to the backend via authenticated `/api/v1/devices/register` endpoint without trusting client-supplied user IDs.

---

## 2. Notification Events Matrix

| Event | Recipient | In-App Type | Push Notification Title | Idempotency / Trigger Point |
|---|---|---|---|---|
| **Booking Created** | Customer | `booking_created` | "Booking Requested" | Triggered upon customer creating a fixed or unit booking. |
| **Worker Assigned / Offer** | Worker | `worker_assigned` / `worker_offer_assigned` | "New Job Offer" | Admin assigns an approved worker to a booking. |
| **Worker Assigned** | Customer | `worker_assigned` | "Professional Assigned" | Customer alerted that a verified professional was assigned. |
| **Worker Accepted** | Customer | `booking_status_changed` | "Worker Accepted Booking" | Worker accepts offered booking assignment. |
| **Service Started** | Customer | `booking_status_changed` | "Service Started" | Worker transitions booking to `in_progress`. |
| **Service Completed** | Customer | `booking_status_changed` | "Service Completed" | Worker transitions booking to `completed`. |
| **Booking Cancelled** | Customer & Assigned Worker | `booking_cancelled` | "Booking Cancelled" | Customer cancels eligible booking; assigned worker alerted. |
| **Offer Rejected** | Customer | `worker_reassignment_pending` | "Reassigning Professional" | Worker rejects offer; customer reassured of reassignment. |

---

## 3. Backend Architecture & Transaction Safety

### Modular Backend Structure
- `packages/shared/src/enums/notification.enum.ts`: `NotificationType`, `DeviceType`.
- `packages/shared/src/types/notification.types.ts`: `NotificationDto`, `NotificationListResponse`, `UnreadCountResponse`, `RegisterDeviceDto`, `UserDeviceDto`.
- `packages/shared/src/schemas/notification.schema.ts`: Zod validation schemas for query pagination, device registration, and ID route params.
- `apps/api/src/modules/notifications/notifications.service.ts`:
  - `createNotification`: Persists notification in MySQL with optional JSON metadata `idempotencyKey` check. Accepts transactional `Prisma.TransactionClient`.
  - `sendPushNotification`: Queries active user devices from `UserDevice` and calls FCM messaging. Inactivates invalid tokens (`messaging/registration-token-not-registered`, `messaging/invalid-registration-token`).
  - `notifyUser`: Combines DB notification creation with non-blocking post-commit push delivery.
  - `getUserNotifications`: Retrieves paginated in-app alerts with unread count.
  - `getUnreadNotificationCount`: Fast count query for UI badges.
  - `markNotificationAsRead`: Validates ownership and sets `isRead: true` with `readAt` timestamp.
  - `markAllNotificationsAsRead`: Bulk marks unread alerts as read for the authenticated user.
  - `registerUserDevice`: Upserts FCM token and associates it with `req.dbUser.id`.
  - `unregisterUserDevice` & `unregisterDeviceByToken`: Deactivates device records.

### Transaction Safety Implementation
Push notifications are never invoked synchronously inside database transactions.
```typescript
// Example: Lifecycle transition in bookings.service.ts
await tx.booking.update({ where: { id: bookingId }, data: { status: nextStatus } });
await createNotification({ userId, title, message, type }, tx);

// Transaction commits here...
// Post-commit push delivery (push failure does not rollback transaction)
sendPushNotification(customerUserId, { title, body, data }).catch(() => {});
```

---

## 4. REST APIs

All endpoints require Firebase authentication (`requireAuth`) and MySQL active user authorization (`requireActiveUser`):

- **`GET /api/v1/notifications`**: Query params `page`, `limit`, `unreadOnly`. Returns `{ notifications, unreadCount, total, page, limit }`.
- **`GET /api/v1/notifications/unread-count`**: Returns `{ unreadCount }`.
- **`PATCH /api/v1/notifications/:id/read`**: Marks single notification as read. Validates ownership (returns 403 `NOTIFICATION_ACCESS_DENIED` on cross-user attempt).
- **`PATCH /api/v1/notifications/read-all`**: Marks all notifications for user as read.
- **`POST /api/v1/devices/register`**: Registers or updates FCM device token tied strictly to `req.dbUser.id`.
- **`DELETE /api/v1/devices/:id`**: Deactivates registered device token.

---

## 5. Mobile In-App Notification Centre

### Implementation
- **`apps/mobile/src/services/notification.service.ts`**: Typed API client wrapper for notification and device endpoints.
- **`apps/mobile/src/hooks/useNotificationQueries.ts`**: TanStack Query hooks (`useNotificationsQuery`, `useUnreadNotificationCountQuery`, `useMarkNotificationReadMutation`, `useMarkAllNotificationsReadMutation`).
- **`apps/mobile/src/components/NotificationCenterModal.tsx`**: Reusable notification drawer component featuring:
  - Header with unread count subtitle and "Mark all read" action.
  - Read vs unread visual states (subtle blue accent and dot indicator).
  - Pull-to-refresh (`RefreshControl`).
  - Loading, empty, and retry error states.
  - Deep linking navigation on press to relevant booking detail screens.
- **Customer Home Screen (`app/(customer)/(tabs)/index.tsx`)**: Notification bell icon with unread indicator dot opening the `NotificationCenterModal`.
- **Worker Home Screen (`app/(worker)/index.tsx`)**: Notification bell with unread badge counter and drawer integration.

---

## 6. Offer Expiry Reminders Analysis

- Inspection of existing schema and workers module reveals booking assignments have an authoritative server-side timestamp `expiresAt` (e.g. 15 minutes from offer).
- No background queue (such as Redis BullMQ, RabbitMQ, or AWS SQS) or recurring cron scheduler was present in the codebase.
- In accordance with the prompt instructions:
  - No fragile client-side timer was implemented as source of truth.
  - The backend expiry timestamp remains authoritative during offer acceptance.
  - When a reliable scheduler (e.g. BullMQ worker or Cloud Tasks) is added in future infrastructure stages, automated 5-minute reminder notifications can be queued upon assignment creation.

---

## 7. Security and Privacy Controls

1. **Token Protection**: Device tokens are never returned in public profiles or customer/worker listings.
2. **Access Control**: Users can only query or mark their own notifications as read. Cross-user attempts yield 403 `NOTIFICATION_ACCESS_DENIED`.
3. **No Sensitive PII in Push Payloads**: FCM push payloads contain generic notification text ("Booking Requested", "Professional Assigned") and non-sensitive identifiers (`bookingId`, `bookingReference`). No emails, documents, or phone numbers are included.
4. **Token Cleanup**: Stale or invalidated tokens reported by FCM are automatically deactivated.

---

## 8. Verification & Test Results

1. **Shared Build**:
   - `npm --prefix packages/shared run build`: Passed with clean TypeScript declarations.
2. **Backend Unit Tests**:
   - `npm --prefix apps/api test -- --testPathPattern=notifications`: 10/10 tests passed (idempotency, pagination, cross-user isolation, device upsert, FCM token cleanup).
   - Lifecycle unit tests: Passed.
3. **Mobile Tests**:
   - `npm --prefix apps/mobile test -- --testPathPattern=notifications`: 6/6 tests passed.
   - Complete mobile test suite: 16 test suites, 143 tests passed.
4. **Workspace Typechecks**:
   - `packages/shared`: Passed.
   - `apps/api`: Passed (0 errors).
   - `apps/mobile`: Passed (0 errors).
   - `apps/admin`: Passed (0 errors).
5. **Production Builds**:
   - `apps/api`: Built `dist/server.js` successfully.
   - `apps/admin`: Vite production build passed.
   - `apps/mobile`: Expo Android export succeeded (`_expo/static/js/android/entry-...hbc`, 4.8MB).

---

## 9. Conclusion

Stage 8.6.4 is complete. All notification and device management capabilities operate safely with strict transaction isolation, reliable FCM token lifecycle tracking, and responsive in-app notification centres on mobile.
