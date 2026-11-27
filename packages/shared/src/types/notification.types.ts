import { NotificationType, DeviceType } from '../enums/notification.enum';

export interface NotificationDto {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType | string;
  metadata?: Record<string, unknown> | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  notifications: NotificationDto[];
  unreadCount: number;
  total: number;
  page: number;
  limit: number;
}

export interface UnreadCountResponse {
  unreadCount: number;
}

export interface UserDeviceDto {
  id: string;
  userId: string;
  fcmToken: string;
  deviceType: DeviceType | string;
  appVersion?: string | null;
  isActive: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export interface RegisterDeviceDto {
  fcmToken: string;
  deviceType: DeviceType | 'ios' | 'android' | 'web';
  appVersion?: string;
}
