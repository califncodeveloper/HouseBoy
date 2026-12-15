import { apiClient } from './apiClient';
import {
  WORKER_ALLOWED_DOCUMENT_MIME_TYPES,
  WORKER_MAX_DOCUMENT_SIZE_BYTES,
  type BookingDetailDto,
  type BookingStatus,
  type BookingSummaryDto,
  type CreateWorkerProfileInput,
  type InAppNotificationDto,
  type PaginationMeta,
  type UpdateWorkerProfileInput,
  type UploadWorkerDocumentInput,
  type WorkerDashboardSummaryDto,
  type WorkerProfileDetailDto,
  type WorkerVerificationDocumentDto,
  type WorkerVerificationStatusDto,
} from '@house-boy/shared';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: { code?: string; message?: string } | null;
}

export interface WorkerBookingsListResult {
  items: BookingSummaryDto[];
  pagination: PaginationMeta;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 50,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function extractWorkerApiError(error: unknown, fallback: string): string {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: {
          code?: string;
          message?: string;
          details?: Record<string, string[]> | string;
        };
      };
    };
    message?: string;
  };
  const status = err.response?.status;
  const errorObj = err.response?.data?.error;
  let serverMessage =
    errorObj?.message || err.response?.data?.message || err.message;

  // If Zod validation errors returned field-level details, extract them for clarity
  if (errorObj?.details) {
    if (typeof errorObj.details === 'object' && !Array.isArray(errorObj.details)) {
      const detailMessages = Object.values(errorObj.details).flat().filter(Boolean);
      if (detailMessages.length > 0) {
        serverMessage = detailMessages.join(', ');
      }
    } else if (typeof errorObj.details === 'string') {
      serverMessage = errorObj.details;
    }
  }

  if (status === 401) {
    return 'Session expired. Please sign in again.';
  }
  if (status === 403) {
    return serverMessage || 'You are not authorized to access or update this booking.';
  }
  if (status === 404) {
    return serverMessage || 'Booking not found.';
  }
  if (status === 409) {
    return serverMessage || 'Booking state conflict occurred.';
  }
  return serverMessage || fallback;
}

export async function fetchWorkerOffers(
  page = 1,
  limit = 50
): Promise<WorkerBookingsListResult> {
  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/bookings/worker/offers',
    { params: { page, limit } }
  );

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchWorkerAssignedBookings(
  status?: BookingStatus,
  page = 1,
  limit = 50
): Promise<WorkerBookingsListResult> {
  const params: Record<string, string | number> = { page, limit };
  if (status) params.status = status;

  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/bookings/worker/assigned',
    { params }
  );

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchWorkerBookingDetail(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.get<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}`
  );
  return res.data.data as BookingDetailDto;
}

export async function updateWorkerBookingStatus(
  bookingId: string,
  status: BookingStatus.ACCEPTED | BookingStatus.IN_PROGRESS | BookingStatus.COMPLETED,
  reason?: string
): Promise<BookingDetailDto> {
  const res = await apiClient.patch<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/worker-status`,
    {
      status,
      ...(reason ? { reason } : {}),
    }
  );
  return res.data.data as BookingDetailDto;
}

/** Confirmed, unassigned bookings this worker may claim. Polled while the alarm is armed. */
export async function fetchOpenJobs(): Promise<BookingSummaryDto[]> {
  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>('/workers/open-jobs');
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

/** First worker to call this wins; others get a JOB_ALREADY_TAKEN error. */
export async function claimOpenJob(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiEnvelope<BookingDetailDto>>(
    `/workers/open-jobs/${encodeURIComponent(bookingId)}/claim`
  );
  return res.data.data as BookingDetailDto;
}

export async function acceptWorkerOffer(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/worker-accept`
  );
  return res.data.data as BookingDetailDto;
}

export async function rejectWorkerOffer(
  bookingId: string,
  reason: string
): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/worker-reject`,
    { reason }
  );
  return res.data.data as BookingDetailDto;
}

export async function startWorkerService(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/worker-start`
  );
  return res.data.data as BookingDetailDto;
}

export async function completeWorkerService(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiEnvelope<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/worker-complete`
  );
  return res.data.data as BookingDetailDto;
}

// ============================================================================
// Stage 8.6.1: Worker Profile & Verification APIs
// ============================================================================

export function validateWorkerDocumentClientSide(params: {
  mimeType: string;
  fileSizeBytes: number;
}): { valid: boolean; error?: string } {
  const allowed = WORKER_ALLOWED_DOCUMENT_MIME_TYPES as readonly string[];
  if (!allowed.includes(params.mimeType)) {
    return {
      valid: false,
      error: 'Unsupported file type. Allowed types: JPEG, PNG, PDF.',
    };
  }
  if (params.fileSizeBytes <= 0) {
    return {
      valid: false,
      error: 'Selected file is empty.',
    };
  }
  if (params.fileSizeBytes > WORKER_MAX_DOCUMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File size must not exceed 5 MB.',
    };
  }
  return { valid: true };
}

export async function fetchMyWorkerProfile(): Promise<WorkerProfileDetailDto> {
  const res = await apiClient.get<ApiEnvelope<WorkerProfileDetailDto>>('/workers/profile');
  return res.data.data as WorkerProfileDetailDto;
}

export async function createMyWorkerProfile(
  input: CreateWorkerProfileInput
): Promise<WorkerProfileDetailDto> {
  const res = await apiClient.post<ApiEnvelope<WorkerProfileDetailDto>>('/workers/profile', input);
  return res.data.data as WorkerProfileDetailDto;
}

export async function updateMyWorkerProfile(
  input: UpdateWorkerProfileInput
): Promise<WorkerProfileDetailDto> {
  const res = await apiClient.patch<ApiEnvelope<WorkerProfileDetailDto>>('/workers/profile', input);
  return res.data.data as WorkerProfileDetailDto;
}

export async function fetchMyWorkerVerification(): Promise<WorkerVerificationStatusDto> {
  const res = await apiClient.get<ApiEnvelope<WorkerVerificationStatusDto>>('/workers/verification');
  return res.data.data as WorkerVerificationStatusDto;
}

export async function fetchMyWorkerVerificationStatus(): Promise<WorkerVerificationStatusDto> {
  const res = await apiClient.get<ApiEnvelope<WorkerVerificationStatusDto>>(
    '/workers/verification/status'
  );
  return res.data.data as WorkerVerificationStatusDto;
}

export async function uploadMyWorkerDocument(
  input: UploadWorkerDocumentInput
): Promise<WorkerVerificationDocumentDto> {
  const validation = validateWorkerDocumentClientSide({
    mimeType: input.mimeType,
    fileSizeBytes: input.fileSizeBytes,
  });
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const res = await apiClient.post<ApiEnvelope<WorkerVerificationDocumentDto>>(
    '/workers/verification/documents',
    input
  );
  return res.data.data as WorkerVerificationDocumentDto;
}

export async function fetchInAppNotifications(): Promise<InAppNotificationDto[]> {
  const res = await apiClient.get<ApiEnvelope<InAppNotificationDto[]>>('/notifications');
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function markInAppNotificationRead(
  notificationId: string
): Promise<InAppNotificationDto> {
  const res = await apiClient.patch<ApiEnvelope<InAppNotificationDto>>(
    `/notifications/${encodeURIComponent(notificationId)}/read`
  );
  return res.data.data as InAppNotificationDto;
}

// ============================================================================
// Stage 8.6.2: Worker Availability & Exceptions APIs
// ============================================================================

export async function fetchMyWeeklyAvailability(): Promise<import('@house-boy/shared').WorkerWeeklyAvailabilityDto> {
  const res = await apiClient.get<ApiEnvelope<import('@house-boy/shared').WorkerWeeklyAvailabilityDto>>(
    '/workers/availability'
  );
  return res.data.data as import('@house-boy/shared').WorkerWeeklyAvailabilityDto;
}

export async function updateMyWeeklyAvailability(
  input: import('@house-boy/shared').SetWeeklyAvailabilityInput
): Promise<import('@house-boy/shared').WorkerWeeklyAvailabilityDto> {
  const res = await apiClient.put<ApiEnvelope<import('@house-boy/shared').WorkerWeeklyAvailabilityDto>>(
    '/workers/availability',
    input
  );
  return res.data.data as import('@house-boy/shared').WorkerWeeklyAvailabilityDto;
}

export async function fetchMyAvailabilityExceptions(params?: {
  startDate?: string;
  endDate?: string;
}): Promise<import('@house-boy/shared').WorkerAvailabilityExceptionDto[]> {
  const res = await apiClient.get<ApiEnvelope<import('@house-boy/shared').WorkerAvailabilityExceptionDto[]>>(
    '/workers/availability/exceptions',
    { params }
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function createMyAvailabilityException(
  input: import('@house-boy/shared').CreateAvailabilityExceptionInput
): Promise<import('@house-boy/shared').WorkerAvailabilityExceptionDto> {
  const res = await apiClient.post<ApiEnvelope<import('@house-boy/shared').WorkerAvailabilityExceptionDto>>(
    '/workers/availability/exceptions',
    input
  );
  return res.data.data as import('@house-boy/shared').WorkerAvailabilityExceptionDto;
}

export async function updateMyAvailabilityException(
  exceptionId: string,
  input: import('@house-boy/shared').UpdateAvailabilityExceptionInput
): Promise<import('@house-boy/shared').WorkerAvailabilityExceptionDto> {
  const res = await apiClient.patch<ApiEnvelope<import('@house-boy/shared').WorkerAvailabilityExceptionDto>>(
    `/workers/availability/exceptions/${encodeURIComponent(exceptionId)}`,
    input
  );
  return res.data.data as import('@house-boy/shared').WorkerAvailabilityExceptionDto;
}

export async function deleteMyAvailabilityException(exceptionId: string): Promise<void> {
  await apiClient.delete(`/workers/availability/exceptions/${encodeURIComponent(exceptionId)}`);
}

// ============================================================================
// Stage 8.6.3: Worker Dashboard & Job Management APIs
// ============================================================================

export async function fetchWorkerDashboardSummary(): Promise<WorkerDashboardSummaryDto> {
  const res = await apiClient.get<ApiEnvelope<WorkerDashboardSummaryDto>>(
    '/workers/dashboard'
  );
  return res.data.data as WorkerDashboardSummaryDto;
}

export async function fetchWorkerTodaySchedule(): Promise<BookingSummaryDto[]> {
  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/workers/dashboard/today'
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function fetchWorkerUpcomingJobs(limit = 10): Promise<BookingSummaryDto[]> {
  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/workers/dashboard/upcoming',
    { params: { limit } }
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function fetchWorkerJobsList(
  filter?: string,
  status?: BookingStatus,
  page = 1,
  limit = 20
): Promise<WorkerBookingsListResult> {
  const params: Record<string, string | number> = { page, limit };
  if (filter) params.filter = filter;
  if (status) params.status = status;

  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/workers/jobs',
    { params }
  );
  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchWorkerJobHistory(
  page = 1,
  limit = 20
): Promise<WorkerBookingsListResult> {
  const res = await apiClient.get<ApiEnvelope<BookingSummaryDto[]>>(
    '/workers/jobs/history',
    { params: { page, limit } }
  );
  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}
