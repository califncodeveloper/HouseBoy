import { apiClient } from './apiClient';
import type {
  AvailableSlotsResult,
  BookingDetail,
  BookingFilterTab,
  BookingReviewData,
  BookingsListResult,
  BookingSummary,
  CreateBookingPayload,
  CreateCustomerAddressPayload,
  CreateReviewPayload,
  CustomerAddress,
  PaginationMeta,
  ServiceAvailabilityDatesResult,
  ValidateBookingSchedulePayload,
  WorkerReviewsResult,
} from '../types/customer.types';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: { code?: string; message?: string } | null;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function extractApiErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { message?: string; error?: { message?: string } } };
    message?: string;
  };
  return (
    err.response?.data?.error?.message ||
    err.response?.data?.message ||
    err.message ||
    fallback
  );
}

export async function fetchAvailableDates(
  serviceId: string,
  days = 14,
  addressId?: string
): Promise<ServiceAvailabilityDatesResult> {
  const res = await apiClient.get<ApiEnvelope<ServiceAvailabilityDatesResult>>(
    '/bookings/available-dates',
    { params: { serviceId, days, ...(addressId ? { addressId } : {}) } }
  );
  return res.data.data as ServiceAvailabilityDatesResult;
}

export async function fetchAvailableSlots(
  serviceId: string,
  date: string,
  addressId?: string,
  quantity?: number
): Promise<AvailableSlotsResult> {
  const res = await apiClient.get<ApiEnvelope<AvailableSlotsResult>>(
    '/bookings/available-slots',
    {
      params: {
        serviceId,
        date,
        ...(addressId ? { addressId } : {}),
        ...(quantity ? { quantity } : {}),
      },
    }
  );
  return res.data.data as AvailableSlotsResult;
}

export async function validateBookingSchedule(
  payload: ValidateBookingSchedulePayload
): Promise<BookingReviewData> {
  const res = await apiClient.post<ApiEnvelope<BookingReviewData>>(
    '/bookings/validate-schedule',
    payload
  );
  return res.data.data as BookingReviewData;
}

export async function fetchBookingReview(
  payload: ValidateBookingSchedulePayload
): Promise<BookingReviewData> {
  const res = await apiClient.get<ApiEnvelope<BookingReviewData>>(
    '/bookings/review',
    { params: payload }
  );
  return res.data.data as BookingReviewData;
}

export async function createBooking(payload: CreateBookingPayload): Promise<BookingDetail> {
  const res = await apiClient.post<ApiEnvelope<BookingDetail>>('/bookings', payload);
  return res.data.data as BookingDetail;
}

export async function fetchBookings(
  filter: BookingFilterTab = 'all',
  page = 1,
  limit = 20
): Promise<BookingsListResult> {
  const res = await apiClient.get<ApiEnvelope<BookingSummary[]>>('/bookings', {
    params: { filter, page, limit },
  });
  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchBookingById(bookingId: string): Promise<BookingDetail> {
  const res = await apiClient.get<ApiEnvelope<BookingDetail>>(
    `/bookings/${encodeURIComponent(bookingId)}`
  );
  return res.data.data as BookingDetail;
}

export async function cancelBooking(
  bookingId: string,
  reason?: string
): Promise<BookingDetail> {
  const method = typeof apiClient.patch === 'function' ? apiClient.patch : apiClient.post;
  const res = await method<ApiEnvelope<BookingDetail>>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    reason ? { reason } : {}
  );
  return res.data.data as BookingDetail;
}

export async function rescheduleBooking(
  bookingId: string,
  payload: {
    scheduledDate: string;
    scheduledTimeSlot: string;
    reason?: string;
  }
): Promise<BookingDetail> {
  const res = await apiClient.post<ApiEnvelope<BookingDetail>>(
    `/bookings/${encodeURIComponent(bookingId)}/reschedule`,
    payload
  );
  return res.data.data as BookingDetail;
}

export async function fetchCustomerAddressById(
  addressId: string
): Promise<CustomerAddress> {
  const res = await apiClient.get<ApiEnvelope<CustomerAddress>>(
    `/customers/addresses/${encodeURIComponent(addressId)}`
  );
  return res.data.data as CustomerAddress;
}

export async function createCustomerAddress(
  payload: CreateCustomerAddressPayload
): Promise<CustomerAddress> {
  const res = await apiClient.post<ApiEnvelope<CustomerAddress>>(
    '/customers/addresses',
    payload
  );
  return res.data.data as CustomerAddress;
}

export async function updateCustomerAddress(
  addressId: string,
  payload: Partial<CreateCustomerAddressPayload>
): Promise<CustomerAddress> {
  const res = await apiClient.patch<ApiEnvelope<CustomerAddress>>(
    `/customers/addresses/${encodeURIComponent(addressId)}`,
    payload
  );
  return res.data.data as CustomerAddress;
}

export async function deleteCustomerAddress(
  addressId: string
): Promise<{ id: string }> {
  const res = await apiClient.delete<ApiEnvelope<{ id: string }>>(
    `/customers/addresses/${encodeURIComponent(addressId)}`
  );
  return (res.data.data ?? { id: addressId }) as { id: string };
}

export async function setDefaultCustomerAddress(
  addressId: string
): Promise<CustomerAddress> {
  const res = await apiClient.patch<ApiEnvelope<CustomerAddress>>(
    `/customers/addresses/${encodeURIComponent(addressId)}/default`
  );
  return res.data.data as CustomerAddress;
}

export async function submitReview(
  payload: CreateReviewPayload
): Promise<ApiEnvelope<unknown>> {
  const res = await apiClient.post<ApiEnvelope<unknown>>('/reviews', payload);
  return res.data;
}

export async function fetchWorkerReviews(
  workerId: string,
  page = 1,
  limit = 20
): Promise<WorkerReviewsResult> {
  const res = await apiClient.get<ApiEnvelope<WorkerReviewsResult>>(
    `/reviews/worker/${encodeURIComponent(workerId)}`,
    { params: { page, limit } }
  );
  return res.data.data as WorkerReviewsResult;
}

export async function fetchBookingReviewEligibility(
  bookingId: string
): Promise<{
  bookingId: string;
  isCompleted: boolean;
  hasAssignedWorker: boolean;
  canReview: boolean;
  hasReview: boolean;
  existingReview: { id: string; rating: number; comment: string | null; createdAt: string } | null;
}> {
  const res = await apiClient.get<
    ApiEnvelope<{
      bookingId: string;
      isCompleted: boolean;
      hasAssignedWorker: boolean;
      canReview: boolean;
      hasReview: boolean;
      existingReview: { id: string; rating: number; comment: string | null; createdAt: string } | null;
    }>
  >(`/reviews/booking/${encodeURIComponent(bookingId)}`);
  return res.data.data!;
}

