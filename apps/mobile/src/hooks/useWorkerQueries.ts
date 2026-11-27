import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BookingStatus,
  CreateWorkerProfileInput,
  UpdateWorkerProfileInput,
  UploadWorkerDocumentInput,
} from '@house-boy/shared';
import {
  acceptWorkerOffer,
  completeWorkerService,
  createMyWorkerProfile,
  fetchInAppNotifications,
  fetchMyWorkerProfile,
  fetchMyWorkerVerificationStatus,
  fetchWorkerAssignedBookings,
  fetchWorkerBookingDetail,
  fetchWorkerDashboardSummary,
  fetchWorkerJobHistory,
  fetchWorkerJobsList,
  fetchWorkerOffers,
  fetchWorkerTodaySchedule,
  fetchWorkerUpcomingJobs,
  markInAppNotificationRead,
  rejectWorkerOffer,
  startWorkerService,
  updateMyWorkerProfile,
  updateWorkerBookingStatus,
  uploadMyWorkerDocument,
} from '../services/worker.service';

export const workerQueryKeys = {
  profile: ['worker', 'profile'] as const,
  verificationStatus: ['worker', 'verification-status'] as const,
  dashboardSummary: ['worker', 'dashboard-summary'] as const,
  todaySchedule: ['worker', 'today-schedule'] as const,
  upcomingJobs: (limit = 10) => ['worker', 'upcoming-jobs', limit] as const,
  offers: ['worker', 'offers'] as const,
  assignedBookings: (status?: BookingStatus) =>
    ['worker', 'assigned-bookings', status ?? 'all'] as const,
  jobsList: (filter?: string, page = 1) =>
    ['worker', 'jobs-list', filter ?? 'all', page] as const,
  jobHistory: (page = 1) => ['worker', 'job-history', page] as const,
  bookingDetail: (id: string) => ['worker', 'booking-detail', id] as const,
  notifications: ['worker', 'notifications'] as const,
  availability: ['worker', 'availability'] as const,
  exceptions: ['worker', 'exceptions'] as const,
};

function invalidateAllWorkerQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  bookingId?: string
) {
  queryClient.invalidateQueries({ queryKey: workerQueryKeys.dashboardSummary });
  queryClient.invalidateQueries({ queryKey: workerQueryKeys.todaySchedule });
  queryClient.invalidateQueries({ queryKey: ['worker', 'upcoming-jobs'] });
  queryClient.invalidateQueries({ queryKey: workerQueryKeys.offers });
  queryClient.invalidateQueries({ queryKey: ['worker', 'assigned-bookings'] });
  queryClient.invalidateQueries({ queryKey: ['worker', 'jobs-list'] });
  queryClient.invalidateQueries({ queryKey: ['worker', 'job-history'] });
  if (bookingId) {
    queryClient.invalidateQueries({ queryKey: workerQueryKeys.bookingDetail(bookingId) });
  }
  queryClient.invalidateQueries({ queryKey: workerQueryKeys.notifications });
}

export function useWorkerDashboardSummaryQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.dashboardSummary,
    queryFn: () => fetchWorkerDashboardSummary(),
    enabled,
    staleTime: 15_000,
    retry: 1,
  });
}

export function useWorkerTodayScheduleQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.todaySchedule,
    queryFn: () => fetchWorkerTodaySchedule(),
    enabled,
    staleTime: 20_000,
    retry: 1,
  });
}

export function useWorkerUpcomingJobsQuery(limit = 10, enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.upcomingJobs(limit),
    queryFn: () => fetchWorkerUpcomingJobs(limit),
    enabled,
    staleTime: 20_000,
    retry: 1,
  });
}

export function useWorkerJobsListQuery(
  filter?: string,
  status?: BookingStatus,
  page = 1,
  enabled = true
) {
  return useQuery({
    queryKey: workerQueryKeys.jobsList(filter, page),
    queryFn: () => fetchWorkerJobsList(filter, status, page),
    enabled,
    staleTime: 20_000,
    retry: 1,
  });
}

export function useWorkerJobHistoryQuery(page = 1, enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.jobHistory(page),
    queryFn: () => fetchWorkerJobHistory(page),
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useWorkerOffersQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.offers,
    queryFn: () => fetchWorkerOffers(),
    enabled,
    staleTime: 20_000,
    retry: 1,
  });
}

export function useWorkerAssignedBookingsQuery(status?: BookingStatus, enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.assignedBookings(status),
    queryFn: () => fetchWorkerAssignedBookings(status),
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useWorkerBookingDetailQuery(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.bookingDetail(bookingId ?? ''),
    queryFn: () => fetchWorkerBookingDetail(bookingId as string),
    enabled: Boolean(bookingId && enabled),
    staleTime: 20_000,
    retry: 1,
  });
}

export function useUpdateWorkerStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      status,
      reason,
    }: {
      bookingId: string;
      status: BookingStatus.ACCEPTED | BookingStatus.IN_PROGRESS | BookingStatus.COMPLETED;
      reason?: string;
    }) => updateWorkerBookingStatus(bookingId, status, reason),
    onSuccess: (updated) => {
      invalidateAllWorkerQueries(queryClient, updated.id);
    },
  });
}

export function useAcceptWorkerOfferMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => acceptWorkerOffer(bookingId),
    onSuccess: (updated) => {
      invalidateAllWorkerQueries(queryClient, updated.id);
    },
  });
}

export function useRejectWorkerOfferMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason: string }) =>
      rejectWorkerOffer(bookingId, reason),
    onSuccess: (updated) => {
      invalidateAllWorkerQueries(queryClient, updated.id);
    },
  });
}

export function useStartWorkerServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => startWorkerService(bookingId),
    onSuccess: (updated) => {
      invalidateAllWorkerQueries(queryClient, updated.id);
    },
  });
}

export function useCompleteWorkerServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => completeWorkerService(bookingId),
    onSuccess: (updated) => {
      invalidateAllWorkerQueries(queryClient, updated.id);
    },
  });
}

export function useWorkerNotificationsQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.notifications,
    queryFn: fetchInAppNotifications,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useMarkWorkerNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) => markInAppNotificationRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.notifications });
    },
  });
}

export function useWorkerProfileQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.profile,
    queryFn: fetchMyWorkerProfile,
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useWorkerVerificationStatusQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.verificationStatus,
    queryFn: fetchMyWorkerVerificationStatus,
    enabled,
    staleTime: 20_000,
    retry: 1,
  });
}

export function useCreateWorkerProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkerProfileInput) => createMyWorkerProfile(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.verificationStatus });
    },
  });
}

export function useUpdateWorkerProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkerProfileInput) => updateMyWorkerProfile(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.verificationStatus });
    },
  });
}

export function useUploadWorkerDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UploadWorkerDocumentInput) => uploadMyWorkerDocument(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.profile });
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.verificationStatus });
    },
  });
}

// ============================================================================
// Stage 8.6.2: Availability & Scheduling Hooks
// ============================================================================

export function useWorkerWeeklyAvailabilityQuery(enabled = true) {
  return useQuery({
    queryKey: workerQueryKeys.availability,
    queryFn: () => import('../services/worker.service').then((m) => m.fetchMyWeeklyAvailability()),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useUpdateWorkerWeeklyAvailabilityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: import('@house-boy/shared').SetWeeklyAvailabilityInput) =>
      import('../services/worker.service').then((m) => m.updateMyWeeklyAvailability(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.availability });
    },
  });
}

export function useWorkerAvailabilityExceptionsQuery(
  params?: { startDate?: string; endDate?: string },
  enabled = true
) {
  return useQuery({
    queryKey: [...workerQueryKeys.exceptions, params?.startDate, params?.endDate],
    queryFn: () =>
      import('../services/worker.service').then((m) => m.fetchMyAvailabilityExceptions(params)),
    enabled,
    staleTime: 30_000,
    retry: 1,
  });
}

export function useCreateWorkerAvailabilityExceptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: import('@house-boy/shared').CreateAvailabilityExceptionInput) =>
      import('../services/worker.service').then((m) => m.createMyAvailabilityException(input)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.exceptions });
    },
  });
}

export function useDeleteWorkerAvailabilityExceptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exceptionId: string) =>
      import('../services/worker.service').then((m) => m.deleteMyAvailabilityException(exceptionId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workerQueryKeys.exceptions });
    },
  });
}
