import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { NotificationType, DeviceType } from '@house-boy/shared';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';
import {
  createNotification,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  registerUserDevice,
  unregisterUserDevice,
  sendPushNotification,
} from '../../src/modules/notifications/notifications.service.js';

describe('Stage 8.6.4: Backend Notification & Device Service (Unit)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createNotification & Idempotency', () => {
    it('creates notification and skips duplicate when idempotencyKey matches', async () => {
      jest.spyOn(prisma.notification, 'findFirst').mockResolvedValueOnce({
        id: 'notif-1',
        userId: 'user-1',
      } as any);
      const createSpy = jest.spyOn(prisma.notification, 'create');

      const res = await createNotification({
        userId: 'user-1',
        title: 'Booking Alert',
        message: 'Your booking is confirmed',
        type: NotificationType.BOOKING_CREATED,
        idempotencyKey: 'idem-booking-1',
      });

      expect(res.isDuplicate).toBe(true);
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('persists in-app notification record when no duplicate exists', async () => {
      jest.spyOn(prisma.notification, 'findFirst').mockResolvedValueOnce(null);
      jest.spyOn(prisma.notification, 'create').mockResolvedValueOnce({
        id: 'notif-2',
        userId: 'user-1',
      } as any);

      const res = await createNotification({
        userId: 'user-1',
        title: 'Booking Alert',
        message: 'Your booking is confirmed',
        type: NotificationType.BOOKING_CREATED,
        idempotencyKey: 'idem-booking-2',
      });

      expect(res.isDuplicate).toBe(false);
      expect(res.id).toBe('notif-2');
      expect(prisma.notification.create).toHaveBeenCalled();
    });
  });

  describe('getUserNotifications & Pagination', () => {
    it('returns paginated notifications and accurate unreadCount', async () => {
      jest.spyOn(prisma.notification, 'findMany').mockResolvedValueOnce([
        {
          id: 'notif-1',
          userId: 'user-1',
          title: 'Alert 1',
          message: 'Message 1',
          type: 'booking_created',
          metadata: { bookingId: 'b-1' },
          isRead: false,
          readAt: null,
          createdAt: new Date('2026-11-26T10:00:00Z'),
        },
      ] as any);
      jest.spyOn(prisma.notification, 'count')
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1); // unreadCount

      const res = await getUserNotifications('user-1', { page: 1, limit: 10 });
      expect(res.notifications).toHaveLength(1);
      expect(res.total).toBe(1);
      expect(res.unreadCount).toBe(1);
      expect(res.page).toBe(1);
    });
  });

  describe('markNotificationAsRead authorization', () => {
    it('throws NOTIFICATION_ACCESS_DENIED when attempting to mark another user notification as read', async () => {
      jest.spyOn(prisma.notification, 'findFirst').mockResolvedValueOnce({
        id: 'notif-1',
        userId: 'other-user',
        readAt: null,
      } as any);

      await expect(
        markNotificationAsRead('user-1', 'notif-1')
      ).rejects.toThrow('Access to this notification is denied');
    });

    it('successfully marks user notification as read', async () => {
      const now = new Date();
      jest.spyOn(prisma.notification, 'findFirst').mockResolvedValueOnce({
        id: 'notif-1',
        userId: 'user-1',
        readAt: null,
      } as any);
      jest.spyOn(prisma.notification, 'update').mockResolvedValueOnce({
        id: 'notif-1',
        userId: 'user-1',
        title: 'Title',
        message: 'Msg',
        type: 'test',
        metadata: {},
        isRead: true,
        readAt: now,
        createdAt: now,
      } as any);

      const res = await markNotificationAsRead('user-1', 'notif-1');
      expect(res.isRead).toBe(true);
      expect(prisma.notification.update).toHaveBeenCalled();
    });
  });

  describe('markAllNotificationsAsRead', () => {
    it('updates all unread notifications for authenticated user', async () => {
      jest.spyOn(prisma.notification, 'updateMany').mockResolvedValueOnce({ count: 5 } as any);

      const res = await markAllNotificationsAsRead('user-1');
      expect(res.count).toBe(5);
      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
        data: { isRead: true, readAt: expect.any(Date) },
      });
    });
  });

  describe('Device Registration & FCM Token Lifecycle', () => {
    it('upserts device token for authenticated user', async () => {
      const now = new Date();
      jest.spyOn(prisma.userDevice, 'upsert').mockResolvedValueOnce({
        id: 'dev-1',
        userId: 'user-1',
        deviceType: DeviceType.ANDROID,
        appVersion: '0.1.0',
        isActive: true,
        lastSeenAt: now,
        createdAt: now,
      } as any);

      const res = await registerUserDevice({
        userId: 'user-1',
        fcmToken: 'valid_token_123',
        deviceType: DeviceType.ANDROID as any,
        appVersion: '0.1.0',
      });

      expect(res.id).toBe('dev-1');
      expect(res.isActive).toBe(true);
      expect(prisma.userDevice.upsert).toHaveBeenCalled();
    });

    it('rejects unregistering another user device', async () => {
      jest.spyOn(prisma.userDevice, 'findFirst').mockResolvedValueOnce({
        id: 'dev-2',
        userId: 'another-user',
      } as any);

      await expect(
        unregisterUserDevice('user-1', 'dev-2')
      ).rejects.toThrow('Access to this device registration is denied');
    });

    it('unregisters device successfully by deactivating record', async () => {
      jest.spyOn(prisma.userDevice, 'findFirst').mockResolvedValueOnce({
        id: 'dev-1',
        userId: 'user-1',
      } as any);
      jest.spyOn(prisma.userDevice, 'update').mockResolvedValueOnce({
        id: 'dev-1',
        isActive: false,
      } as any);

      const res = await unregisterUserDevice('user-1', 'dev-1');
      expect(res.success).toBe(true);
      expect(prisma.userDevice.update).toHaveBeenCalledWith({
        where: { id: 'dev-1' },
        data: { isActive: false },
      });
    });
  });

  describe('Push Notification Delivery Safety & Invalidation', () => {
    it('deactivates invalid/unregistered FCM tokens when Firebase returns invalid token error', async () => {
      jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
      jest.spyOn(prisma.userDevice, 'findMany').mockResolvedValueOnce([
        { id: 'dev-1', fcmToken: 'token-invalid' },
      ] as any);

      const mockSend = jest.fn().mockRejectedValueOnce({
        code: 'messaging/registration-token-not-registered',
      });
      jest.spyOn(firebaseService, 'getFirebaseMessaging').mockReturnValueOnce({
        send: mockSend,
      } as any);
      const updateManySpy = jest.spyOn(prisma.userDevice, 'updateMany').mockResolvedValueOnce({ count: 1 } as any);

      const res = await sendPushNotification('user-1', {
        title: 'Test',
        body: 'Msg',
      });

      expect(res.sentCount).toBe(0);
      expect(res.failedCount).toBe(1);
      expect(updateManySpy).toHaveBeenCalledWith({
        where: { id: { in: ['dev-1'] } },
        data: { isActive: false },
      });
    });
  });
});
