import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/notification.service';
import type { NotificationListResponse } from '@house-boy/shared';

export const notificationQueryKeys = {
  all: ['notifications'] as const,
  list: (page = 1, unreadOnly?: boolean) => ['notifications', 'list', page, unreadOnly] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
};

export function useNotificationsQuery(params?: { page?: number; limit?: number; unreadOnly?: boolean }, enabled = true) {
  const page = params?.page ?? 1;
  const unreadOnly = params?.unreadOnly;

  return useQuery<NotificationListResponse>({
    queryKey: notificationQueryKeys.list(page, unreadOnly),
    queryFn: () => fetchNotifications(params),
    enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useUnreadNotificationCountQuery(enabled = true) {
  return useQuery<number>({
    queryKey: notificationQueryKeys.unreadCount,
    queryFn: fetchUnreadNotificationCount,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => markNotificationAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ['worker', 'notifications'] });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: ['worker', 'notifications'] });
    },
  });
}
