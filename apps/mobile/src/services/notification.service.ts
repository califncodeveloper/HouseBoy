import { apiClient } from './apiClient';
import type {
  NotificationDto,
  NotificationListResponse,
  UnreadCountResponse,
  RegisterDeviceDto,
  UserDeviceDto,
} from '@house-boy/shared';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export async function fetchNotifications(params?: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}): Promise<NotificationListResponse> {
  const queryParams = new URLSearchParams();
  if (params?.page) queryParams.append('page', String(params.page));
  if (params?.limit) queryParams.append('limit', String(params.limit));
  if (params?.unreadOnly !== undefined) queryParams.append('unreadOnly', String(params.unreadOnly));

  const qs = queryParams.toString();
  const url = qs ? `/notifications?${qs}` : '/notifications';
  const res = await apiClient.get<ApiEnvelope<NotificationListResponse>>(url);
  return res.data.data;
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const res = await apiClient.get<ApiEnvelope<UnreadCountResponse>>('/notifications/unread-count');
  return res.data?.data?.unreadCount ?? 0;
}

export async function markNotificationAsRead(id: string): Promise<NotificationDto> {
  const res = await apiClient.patch<ApiEnvelope<NotificationDto>>(`/notifications/${encodeURIComponent(id)}/read`);
  return res.data.data;
}

export async function markAllNotificationsAsRead(): Promise<{ count: number }> {
  const res = await apiClient.patch<ApiEnvelope<{ count: number }>>('/notifications/read-all');
  return res.data.data;
}

export async function registerDeviceToken(input: RegisterDeviceDto): Promise<UserDeviceDto> {
  const res = await apiClient.post<ApiEnvelope<UserDeviceDto>>('/devices/register', input);
  return res.data.data;
}

export async function unregisterDevice(deviceId: string): Promise<{ success: boolean }> {
  const res = await apiClient.delete<ApiEnvelope<{ success: boolean }>>(`/devices/${encodeURIComponent(deviceId)}`);
  return res.data.data;
}
