import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AssignWorkerInput, UpdateBookingStatusInput } from '@house-boy/shared';
import {
  assignBookingWorker,
  fetchAdminBookingDetail,
  fetchAdminBookingOverview,
  fetchAdminBookings,
  fetchAdminNotifications,
  fetchEligibleWorkers,
  fetchServicesForFilter,
  markAdminNotificationRead,
  updateAdminBookingStatus,
  type AdminBookingsQueryParams,
} from '../api/bookings.api';

export const adminBookingQueryKeys = {
  overview: ['admin', 'booking-overview'] as const,
  list: (params: AdminBookingsQueryParams) => ['admin', 'bookings', params] as const,
  detail: (id: string) => ['admin', 'booking-detail', id] as const,
  eligibleWorkers: (serviceId: string, bookingId?: string) =>
    ['admin', 'eligible-workers', serviceId, bookingId ?? ''] as const,
  servicesFilter: ['admin', 'services-filter'] as const,
  notifications: ['admin', 'notifications'] as const,
};

export function useAdminBookingOverviewQuery() {
  return useQuery({
    queryKey: adminBookingQueryKeys.overview,
    queryFn: fetchAdminBookingOverview,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useAdminBookingsQuery(params: AdminBookingsQueryParams) {
  return useQuery({
    queryKey: adminBookingQueryKeys.list(params),
    queryFn: () => fetchAdminBookings(params),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useAdminBookingDetailQuery(bookingId: string | null) {
  return useQuery({
    queryKey: adminBookingQueryKeys.detail(bookingId ?? ''),
    queryFn: () => fetchAdminBookingDetail(bookingId as string),
    enabled: Boolean(bookingId),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useEligibleWorkersQuery(serviceId: string | null, bookingId?: string | null) {
  return useQuery({
    queryKey: adminBookingQueryKeys.eligibleWorkers(serviceId ?? '', bookingId ?? undefined),
    queryFn: () => fetchEligibleWorkers(serviceId as string, bookingId ?? undefined),
    enabled: Boolean(serviceId),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useServicesFilterQuery() {
  return useQuery({
    queryKey: adminBookingQueryKeys.servicesFilter,
    queryFn: fetchServicesForFilter,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useAdminNotificationsQuery(enabled = true) {
  return useQuery({
    queryKey: adminBookingQueryKeys.notifications,
    queryFn: fetchAdminNotifications,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useUpdateBookingStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      payload,
    }: {
      bookingId: string;
      payload: UpdateBookingStatusInput;
    }) => updateAdminBookingStatus(bookingId, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.overview });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.detail(updated.id) });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.notifications });
    },
  });
}

export function useAssignWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      payload,
    }: {
      bookingId: string;
      payload: AssignWorkerInput;
    }) => assignBookingWorker(bookingId, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.overview });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.detail(updated.id) });
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.notifications });
    },
  });
}

export function useMarkAdminNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) => markAdminNotificationRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminBookingQueryKeys.notifications });
    },
  });
}
