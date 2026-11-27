import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  registerDeviceToken,
  unregisterDevice,
} from '../src/services/notification.service';
import { apiClient } from '../src/services/apiClient';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Stage 8.6.4: Mobile Notification & Device Service (Unit)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetchNotifications requests /notifications with pagination', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          notifications: [
            {
              id: 'n-1',
              title: 'Booking Assigned',
              message: 'Assigned to cleaner',
              isRead: false,
              createdAt: '2026-11-26T10:00:00Z',
            },
          ],
          unreadCount: 1,
          total: 1,
          page: 1,
          limit: 10,
        },
      },
    });

    const res = await fetchNotifications({ page: 1, limit: 10, unreadOnly: true });
    expect(res.notifications).toHaveLength(1);
    expect(res.unreadCount).toBe(1);
    expect(apiClient.get).toHaveBeenCalledWith('/notifications?page=1&limit=10&unreadOnly=true');
  });

  it('fetchUnreadNotificationCount requests /notifications/unread-count', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: { unreadCount: 3 },
      },
    });

    const count = await fetchUnreadNotificationCount();
    expect(count).toBe(3);
    expect(apiClient.get).toHaveBeenCalledWith('/notifications/unread-count');
  });

  it('markNotificationAsRead patches /notifications/:id/read', async () => {
    (apiClient.patch as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: { id: 'n-1', isRead: true },
      },
    });

    const res = await markNotificationAsRead('n-1');
    expect(res.isRead).toBe(true);
    expect(apiClient.patch).toHaveBeenCalledWith('/notifications/n-1/read');
  });

  it('markAllNotificationsAsRead patches /notifications/read-all', async () => {
    (apiClient.patch as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: { count: 4 },
      },
    });

    const res = await markAllNotificationsAsRead();
    expect(res.count).toBe(4);
    expect(apiClient.patch).toHaveBeenCalledWith('/notifications/read-all');
  });

  it('registerDeviceToken posts to /devices/register', async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: { id: 'dev-1', isActive: true },
      },
    });

    const res = await registerDeviceToken({
      fcmToken: 'tok-123',
      deviceType: 'android',
      appVersion: '0.1.0',
    });
    expect(res.id).toBe('dev-1');
    expect(apiClient.post).toHaveBeenCalledWith('/devices/register', {
      fcmToken: 'tok-123',
      deviceType: 'android',
      appVersion: '0.1.0',
    });
  });

  it('unregisterDevice sends delete to /devices/:id', async () => {
    (apiClient.delete as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        data: { success: true },
      },
    });

    const res = await unregisterDevice('dev-1');
    expect(res.success).toBe(true);
    expect(apiClient.delete).toHaveBeenCalledWith('/devices/dev-1');
  });
});
