import type { Prisma, DeviceType } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { logger } from '../../common/utils/logger.js';
import { NotFoundError, AppError } from '../../common/errors/app-error.js';
import { firebaseService } from '../../config/firebase.js';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: string;
  metadata?: Record<string, unknown>;
  idempotencyKey?: string; // Optional deduplication key in metadata
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
  /** Loud, urgent alert (new job offer): dedicated alarm channel + sound, delivered immediately. */
  alarm?: boolean;
}

export interface NotificationQueryParams {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}

export interface RegisterDeviceInput {
  userId: string;
  fcmToken: string;
  deviceType: DeviceType;
  appVersion?: string;
}

/**
 * Persists an in-app notification record in MySQL.
 * Deduplicates if an idempotencyKey is provided and a notification with matching
 * userId, type, and metadata.idempotencyKey already exists.
 * Does NOT call FCM push within this method to preserve transaction isolation.
 */
export async function createNotification(
  input: CreateNotificationInput,
  tx?: Prisma.TransactionClient
): Promise<{ id: string; userId: string; isDuplicate: boolean }> {
  const client = tx ?? prisma;

  // Check idempotency if idempotencyKey is supplied
  if (input.idempotencyKey) {
    const existing = await client.notification.findFirst({
      where: {
        userId: input.userId,
        type: input.type,
        metadata: {
          path: '$.idempotencyKey',
          equals: input.idempotencyKey,
        },
      },
      select: { id: true, userId: true },
    });

    if (existing) {
      logger.info(
        { userId: input.userId, type: input.type, idempotencyKey: input.idempotencyKey },
        'Notification creation skipped: duplicate idempotencyKey found'
      );
      return { id: existing.id, userId: existing.userId, isDuplicate: true };
    }
  }

  const metadataObj = {
    ...(input.metadata ?? {}),
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
  };

  try {
    const created = await client.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        message: input.message,
        type: input.type,
        metadata: metadataObj as Prisma.InputJsonValue,
      },
      select: { id: true, userId: true },
    });

    return { id: created.id, userId: created.userId, isDuplicate: false };
  } catch (err) {
    logger.warn(
      { err, userId: input.userId, type: input.type },
      'Failed to persist in-app notification'
    );
    return { id: '', userId: input.userId, isDuplicate: false };
  }
}

/**
 * Sends a push notification to all active devices registered to a user.
 * Must be called OUTSIDE database transactions.
 * Handles invalid / unregistered FCM tokens gracefully by deactivating or removing them.
 */
export async function sendPushNotification(
  userId: string,
  payload: PushNotificationPayload
): Promise<{ sentCount: number; failedCount: number }> {
  try {
    if (!firebaseService.isConfigured()) {
      logger.debug(
        { userId },
        'Push notification skipped: Firebase Admin is not configured or in test mode'
      );
      return { sentCount: 0, failedCount: 0 };
    }

    const devices = await prisma.userDevice.findMany({
      where: {
        userId,
        isActive: true,
      },
      select: {
        id: true,
        fcmToken: true,
      },
    });

    if (devices.length === 0) {
      return { sentCount: 0, failedCount: 0 };
    }

    const messaging = firebaseService.getFirebaseMessaging();

    let sentCount = 0;
    let failedCount = 0;
    const invalidDeviceIds: string[] = [];

    // Send push individually to catch per-token errors accurately
    for (const device of devices) {
      try {
        await messaging.send({
          token: device.fcmToken,
          notification: {
            title: payload.title,
            body: payload.body,
          },
          data: payload.data ?? {},
          android: {
            priority: 'high',
            ...(payload.alarm ? { ttl: 120_000 } : {}),
            notification: {
              channelId: payload.alarm ? 'hb_job_alarm' : 'hb_booking_alerts',
              priority: payload.alarm ? 'max' : 'high',
              ...(payload.alarm ? { sound: 'job_alarm' } : { defaultSound: true }),
            },
          },
          ...(payload.alarm
            ? {
                apns: {
                  headers: { 'apns-priority': '10' },
                  payload: {
                    aps: { sound: 'job_alarm.wav', customData: { 'interruption-level': 'time-sensitive' } },
                  },
                },
              }
            : {}),
        });
        sentCount++;
      } catch (fcmError: any) {
        failedCount++;
        const errorCode = fcmError?.code || fcmError?.errorInfo?.code;
        // Check for token invalidation error codes
        if (
          errorCode === 'messaging/invalid-registration-token' ||
          errorCode === 'messaging/registration-token-not-registered' ||
          errorCode === 'messaging/mismatched-credential'
        ) {
          invalidDeviceIds.push(device.id);
        } else {
          logger.warn(
            { userId, deviceId: device.id, errorCode },
            'FCM delivery failed for device'
          );
        }
      }
    }

    // Clean up or deactivate invalid devices
    if (invalidDeviceIds.length > 0) {
      await prisma.userDevice.updateMany({
        where: { id: { in: invalidDeviceIds } },
        data: { isActive: false },
      });
      logger.info(
        { userId, count: invalidDeviceIds.length },
        'Deactivated invalid FCM device tokens'
      );
    }

    return { sentCount, failedCount };
  } catch (error) {
    // Non-fatal: Push delivery failure must never crash or throw to caller
    logger.warn({ error, userId }, 'Unhandled error in push notification delivery');
    return { sentCount: 0, failedCount: 0 };
  }
}

/**
 * Dispatches an in-app notification and then asynchronously triggers FCM push delivery.
 * If called inside a transaction, tx is passed for the DB record, but push should be called post-commit.
 */
export async function notifyUser(params: {
  userId: string;
  title: string;
  message: string;
  type: string;
  metadata?: Record<string, unknown>;
  idempotencyKey?: string;
  pushPayload?: {
    title?: string;
    body?: string;
    data?: Record<string, string>;
    alarm?: boolean;
  };
}): Promise<void> {
  const result = await createNotification({
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    metadata: params.metadata,
    idempotencyKey: params.idempotencyKey,
  });

  if (result.isDuplicate) {
    return;
  }

  // Sanitize data dictionary for FCM push (strings only, no sensitive info)
  const pushData: Record<string, string> = {
    type: params.type,
    ...(params.pushPayload?.data ?? {}),
  };
  if (params.metadata?.bookingId) {
    pushData.bookingId = String(params.metadata.bookingId);
  }
  if (params.metadata?.bookingReference) {
    pushData.bookingReference = String(params.metadata.bookingReference);
  }

  // Trigger push in background, non-blocking
  sendPushNotification(params.userId, {
    title: params.pushPayload?.title ?? params.title,
    body: params.pushPayload?.body ?? params.message,
    data: pushData,
    alarm: params.pushPayload?.alarm,
  }).catch((err) => {
    logger.warn({ err, userId: params.userId }, 'Failed background push delivery');
  });
}

/**
 * Retrieves paginated notifications for an authenticated user with unread count.
 */
export async function getUserNotifications(
  userId: string,
  query: NotificationQueryParams = {}
) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const skip = (page - 1) * limit;

  const whereClause: Prisma.NotificationWhereInput = {
    userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        userId: true,
        title: true,
        message: true,
        type: true,
        metadata: true,
        isRead: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: whereClause }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    notifications: notifications.map((n) => ({
      ...n,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
      metadata: (n.metadata ?? {}) as Record<string, unknown>,
    })),
    unreadCount,
    total,
    page,
    limit,
  };
}

/**
 * Gets just the unread notifications count for badge display.
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: {
      userId,
      isRead: false,
    },
  });
}

/**
 * Marks a single notification as read, ensuring strict ownership.
 */
export async function markNotificationAsRead(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId },
  });

  if (!existing) {
    throw new NotFoundError('Notification not found', 'NOTIFICATION_NOT_FOUND');
  }

  // Cross-user authorization check
  if (existing.userId !== userId) {
    throw new AppError(403, 'Access to this notification is denied', 'NOTIFICATION_ACCESS_DENIED');
  }

  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: existing.readAt ?? new Date(),
    },
    select: {
      id: true,
      userId: true,
      title: true,
      message: true,
      type: true,
      metadata: true,
      isRead: true,
      readAt: true,
      createdAt: true,
    },
  });

  return {
    ...updated,
    readAt: updated.readAt ? updated.readAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
    metadata: (updated.metadata ?? {}) as Record<string, unknown>,
  };
}

/**
 * Marks all notifications for a user as read.
 */
export async function markAllNotificationsAsRead(userId: string): Promise<{ count: number }> {
  const now = new Date();
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: now,
    },
  });

  return { count: result.count };
}

/**
 * Registers or updates a device FCM token for an authenticated user.
 */
export async function registerUserDevice(input: RegisterDeviceInput) {
  const now = new Date();

  // If this token was previously bound to another user or inactive, rebind it to current user
  const device = await prisma.userDevice.upsert({
    where: { fcmToken: input.fcmToken },
    create: {
      userId: input.userId,
      fcmToken: input.fcmToken,
      deviceType: input.deviceType,
      appVersion: input.appVersion,
      isActive: true,
      lastSeenAt: now,
    },
    update: {
      userId: input.userId,
      deviceType: input.deviceType,
      appVersion: input.appVersion ?? undefined,
      isActive: true,
      lastSeenAt: now,
    },
    select: {
      id: true,
      userId: true,
      deviceType: true,
      appVersion: true,
      isActive: true,
      lastSeenAt: true,
      createdAt: true,
    },
  });

  return {
    id: device.id,
    deviceType: device.deviceType,
    appVersion: device.appVersion,
    isActive: device.isActive,
    lastSeenAt: device.lastSeenAt.toISOString(),
    createdAt: device.createdAt.toISOString(),
  };
}

/**
 * Unregisters a user device (e.g. on logout or token revocation).
 */
export async function unregisterUserDevice(userId: string, deviceId: string) {
  const existing = await prisma.userDevice.findFirst({
    where: { id: deviceId },
  });

  if (!existing) {
    throw new NotFoundError('Device not found', 'DEVICE_NOT_FOUND');
  }

  if (existing.userId !== userId) {
    throw new AppError(403, 'Access to this device registration is denied', 'DEVICE_ACCESS_DENIED');
  }

  await prisma.userDevice.update({
    where: { id: deviceId },
    data: { isActive: false },
  });

  return { success: true };
}

/**
 * Unregisters a device by FCM token (convenient during mobile logout).
 */
export async function unregisterDeviceByToken(userId: string, fcmToken: string) {
  await prisma.userDevice.updateMany({
    where: {
      userId,
      fcmToken,
    },
    data: { isActive: false },
  });

  return { success: true };
}
