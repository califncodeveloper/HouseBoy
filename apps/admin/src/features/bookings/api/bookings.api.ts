import { apiClient } from '@/lib/axios';
import type {
  AdminBookingOverviewDto,
  ApiResponse,
  AssignWorkerInput,
  BookingDetailDto,
  BookingStatus,
  BookingSummaryDto,
  EligibleWorkerDto,
  InAppNotificationDto,
  PaginatedApiResponse,
  PaginationMeta,
  ServiceSummary,
  UpdateBookingStatusInput,
} from '@house-boy/shared';

export interface AdminBookingsQueryParams {
  page?: number;
  limit?: number;
  status?: BookingStatus;
  search?: string;
  serviceId?: string;
  date?: string;
}

export interface AdminBookingsListResult {
  items: BookingSummaryDto[];
  pagination: PaginationMeta;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function extractAdminApiError(error: unknown, fallback: string): string {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { code?: string; message?: string };
      };
    };
    message?: string;
  };

  const status = err.response?.status;
  const serverMessage =
    err.response?.data?.error?.message || err.response?.data?.message || err.message;

  if (status === 401) {
    return 'Your admin session has expired. Please sign in again.';
  }
  if (status === 403) {
    return serverMessage || 'You do not have administrator permission for this action.';
  }
  if (status === 404) {
    return serverMessage || 'The requested booking or resource was not found.';
  }
  if (status === 409) {
    return serverMessage || 'A scheduling or state conflict occurred.';
  }

  return serverMessage || fallback;
}

export async function fetchAdminBookingOverview(): Promise<AdminBookingOverviewDto> {
  const res = await apiClient.get<ApiResponse<AdminBookingOverviewDto>>('/bookings/admin/overview');
  return res.data.data as AdminBookingOverviewDto;
}

export async function fetchAdminBookings(
  params: AdminBookingsQueryParams = {}
): Promise<AdminBookingsListResult> {
  const cleanParams: Record<string, string | number> = {
    page: params.page ?? 1,
    limit: params.limit ?? 15,
  };
  if (params.status) cleanParams.status = params.status;
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.serviceId) cleanParams.serviceId = params.serviceId;
  if (params.date) cleanParams.date = params.date;

  const res = await apiClient.get<PaginatedApiResponse<BookingSummaryDto>>('/bookings/admin', {
    params: cleanParams,
  });

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchAdminBookingDetail(bookingId: string): Promise<BookingDetailDto> {
  const res = await apiClient.get<ApiResponse<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}`
  );
  return res.data.data as BookingDetailDto;
}

export async function updateAdminBookingStatus(
  bookingId: string,
  payload: UpdateBookingStatusInput
): Promise<BookingDetailDto> {
  const res = await apiClient.patch<ApiResponse<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/status`,
    payload
  );
  return res.data.data as BookingDetailDto;
}

export async function assignBookingWorker(
  bookingId: string,
  payload: AssignWorkerInput
): Promise<BookingDetailDto> {
  const res = await apiClient.post<ApiResponse<BookingDetailDto>>(
    `/bookings/${encodeURIComponent(bookingId)}/assign`,
    payload
  );
  return res.data.data as BookingDetailDto;
}

export async function fetchEligibleWorkers(
  serviceId: string,
  bookingId?: string
): Promise<EligibleWorkerDto[]> {
  const res = await apiClient.get<ApiResponse<EligibleWorkerDto[]>>(
    '/bookings/admin/eligible-workers',
    {
      params: {
        serviceId,
        ...(bookingId ? { bookingId } : {}),
      },
    }
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function fetchServicesForFilter(): Promise<ServiceSummary[]> {
  const res = await apiClient.get<PaginatedApiResponse<ServiceSummary>>('/services', {
    params: { page: 1, limit: 50 },
  });
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function fetchAdminNotifications(): Promise<InAppNotificationDto[]> {
  const res = await apiClient.get<ApiResponse<InAppNotificationDto[]>>('/notifications');
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function markAdminNotificationRead(
  notificationId: string
): Promise<InAppNotificationDto> {
  const res = await apiClient.patch<ApiResponse<InAppNotificationDto>>(
    `/notifications/${encodeURIComponent(notificationId)}/read`
  );
  return res.data.data as InAppNotificationDto;
}
