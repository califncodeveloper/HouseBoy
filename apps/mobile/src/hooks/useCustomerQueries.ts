import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchServiceCategories,
  fetchPopularServices,
  fetchServices,
  fetchServiceById,
  fetchUpcomingBookings,
  fetchCustomerAddresses,
} from '../services/catalog.service';
import {
  cancelBooking,
  createBooking,
  createCustomerAddress,
  fetchAvailableDates,
  fetchAvailableSlots,
  fetchBookingById,
  fetchBookingReview,
  fetchBookings,
  fetchCustomerAddressById,
  rescheduleBooking,
  updateCustomerAddress,
  deleteCustomerAddress,
  setDefaultCustomerAddress,
  validateBookingSchedule,
  submitReview,
  fetchWorkerReviews,
  fetchBookingReviewEligibility,
} from '../services/booking.service';
import type {
  BookingFilterTab,
  CreateBookingPayload,
  CreateCustomerAddressPayload,
  CreateReviewPayload,
  ProcessDemoPaymentPayload,
  VerifyRazorpayPaymentPayload,
  ServicesQueryParams,
  ValidateBookingSchedulePayload,
  UpdateCustomerProfileInput,
  UploadCustomerPhotoInput,
  UpdateCustomerPreferencesInput,
  CustomerAccountDeletionRequestInput,
} from '../types/customer.types';
import {
  fetchCustomerProfile,
  updateCustomerProfile,
  uploadCustomerPhoto,
  fetchCustomerPreferences,
  updateCustomerPreferences,
  requestAccountDeletion,
} from '../services/customer.service';
import {
  fetchBookingPayment,
  fetchPaymentConfig,
  initiatePayment,
  processDemoPayment,
  verifyRazorpayPayment,
} from '../services/payment.service';

export const customerQueryKeys = {
  categories: ['customer', 'categories'] as const,
  popularServices: ['customer', 'popular-services'] as const,
  services: (params: ServicesQueryParams = {}) => ['customer', 'services', params] as const,
  serviceDetail: (idOrSlug: string) => ['customer', 'service-detail', idOrSlug] as const,
  upcomingBookings: ['customer', 'upcoming-bookings'] as const,
  bookings: (filter: BookingFilterTab = 'all') => ['customer', 'bookings', filter] as const,
  bookingDetail: (id: string) => ['customer', 'booking-detail', id] as const,
  workerReviews: (workerId: string) => ['worker', 'reviews', workerId] as const,
  bookingReviewEligibility: (bookingId: string) => ['booking', 'review-eligibility', bookingId] as const,
  availableDates: (serviceId: string, days = 14, addressId?: string) =>
    ['customer', 'available-dates', serviceId, days, addressId ?? ''] as const,
  availableSlots: (serviceId: string, date: string, addressId?: string, quantity?: number) =>
    ['customer', 'available-slots', serviceId, date, addressId ?? '', quantity ?? 1] as const,
  addresses: ['customer', 'addresses'] as const,
  addressDetail: (id: string) => ['customer', 'address-detail', id] as const,
  profile: ['customer', 'profile'] as const,
  preferences: ['customer', 'preferences'] as const,
};

export function useServiceCategoriesQuery() {
  return useQuery({
    queryKey: customerQueryKeys.categories,
    queryFn: fetchServiceCategories,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function usePopularServicesQuery(limit = 6) {
  return useQuery({
    queryKey: customerQueryKeys.popularServices,
    queryFn: () => fetchPopularServices(limit),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function useServicesQuery(params: ServicesQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: customerQueryKeys.services(params),
    queryFn: () => fetchServices(params),
    staleTime: 1000 * 60 * 5,
    retry: 1,
    enabled,
  });
}

export function useServiceDetailQuery(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: customerQueryKeys.serviceDetail(idOrSlug ?? ''),
    queryFn: () => fetchServiceById(idOrSlug as string),
    staleTime: 1000 * 60 * 5,
    retry: 1,
    enabled: Boolean(idOrSlug),
  });
}

export function useUpcomingBookingsQuery() {
  return useQuery({
    queryKey: customerQueryKeys.upcomingBookings,
    queryFn: fetchUpcomingBookings,
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}

export function useBookingsListQuery(filter: BookingFilterTab = 'all', page = 1, limit = 20) {
  return useQuery({
    queryKey: ['customer', 'bookings', filter, page, limit] as const,
    queryFn: () => fetchBookings(filter, page, limit),
    staleTime: 1000 * 60 * 1,
    retry: 1,
  });
}

export function useBookingDetailQuery(bookingId: string | undefined) {
  return useQuery({
    queryKey: customerQueryKeys.bookingDetail(bookingId ?? ''),
    queryFn: () => fetchBookingById(bookingId as string),
    staleTime: 1000 * 30,
    retry: 1,
    enabled: Boolean(bookingId),
  });
}

export function useAvailableDatesQuery(
  serviceId: string | undefined,
  days = 14,
  addressId?: string
) {
  return useQuery({
    queryKey: customerQueryKeys.availableDates(serviceId ?? '', days, addressId),
    queryFn: () => fetchAvailableDates(serviceId as string, days, addressId),
    staleTime: 1000 * 60,
    retry: 1,
    enabled: Boolean(serviceId),
  });
}

export function useAvailableSlotsQuery(
  serviceId: string | undefined,
  date: string | undefined,
  addressId?: string,
  quantity?: number
) {
  return useQuery({
    queryKey: customerQueryKeys.availableSlots(serviceId ?? '', date ?? '', addressId, quantity),
    queryFn: () => fetchAvailableSlots(serviceId as string, date as string, addressId, quantity),
    staleTime: 1000 * 60,
    retry: 1,
    enabled: Boolean(serviceId && date),
  });
}

export function useValidateBookingScheduleMutation() {
  return useMutation({
    mutationFn: (payload: ValidateBookingSchedulePayload) => validateBookingSchedule(payload),
  });
}

export function useBookingReviewQuery(
  payload: ValidateBookingSchedulePayload | null,
  enabled = false
) {
  return useQuery({
    queryKey: ['customer', 'booking-review', payload],
    queryFn: () => fetchBookingReview(payload as ValidateBookingSchedulePayload),
    enabled: Boolean(enabled && payload),
    retry: 1,
  });
}

export function useCustomerAddressesQuery() {
  return useQuery({
    queryKey: customerQueryKeys.addresses,
    queryFn: fetchCustomerAddresses,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function useCustomerAddressDetailQuery(addressId: string | undefined) {
  return useQuery({
    queryKey: customerQueryKeys.addressDetail(addressId ?? ''),
    queryFn: () => fetchCustomerAddressById(addressId as string),
    staleTime: 1000 * 60 * 5,
    retry: 1,
    enabled: Boolean(addressId),
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => createBooking(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.upcomingBookings });
    },
  });
}

export function useCancelBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason?: string }) =>
      cancelBooking(bookingId, reason),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['customer', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.upcomingBookings });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.bookingDetail(updated.id) });
    },
  });
}

export function useRescheduleBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      bookingId,
      payload,
    }: {
      bookingId: string;
      payload: { scheduledDate: string; scheduledTimeSlot: string; reason?: string };
    }) => rescheduleBooking(bookingId, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['customer', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.upcomingBookings });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.bookingDetail(updated.id) });
    },
  });
}

export function useCreateAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateCustomerAddressPayload) => createCustomerAddress(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.addresses });
    },
  });
}

export function useSetDefaultAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addressId: string) => setDefaultCustomerAddress(addressId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.addresses });
    },
  });
}

export function useUpdateAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      addressId,
      payload,
    }: {
      addressId: string;
      payload: Partial<CreateCustomerAddressPayload>;
    }) => updateCustomerAddress(addressId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.addresses });
      queryClient.invalidateQueries({
        queryKey: customerQueryKeys.addressDetail(variables.addressId),
      });
    },
  });
}

export function useDeleteAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addressId: string) => deleteCustomerAddress(addressId),
    onSuccess: (_data, addressId) => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.addresses });
      queryClient.invalidateQueries({
        queryKey: customerQueryKeys.addressDetail(addressId),
      });
    },
  });
}

export function useCustomerProfileQuery() {
  return useQuery({
    queryKey: customerQueryKeys.profile,
    queryFn: fetchCustomerProfile,
    staleTime: 1000 * 60 * 2,
    retry: 1,
  });
}

export function useUpdateCustomerProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCustomerProfileInput) => updateCustomerProfile(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(customerQueryKeys.profile, data);
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.profile });
    },
  });
}

export function useUploadCustomerPhotoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UploadCustomerPhotoInput) => uploadCustomerPhoto(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.profile });
    },
  });
}

export function useCustomerPreferencesQuery() {
  return useQuery({
    queryKey: customerQueryKeys.preferences,
    queryFn: fetchCustomerPreferences,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });
}

export function useUpdateCustomerPreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCustomerPreferencesInput) => updateCustomerPreferences(payload),
    onSuccess: (data) => {
      queryClient.setQueryData(customerQueryKeys.preferences, data);
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.preferences });
    },
  });
}

export function useAccountDeletionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerAccountDeletionRequestInput) => requestAccountDeletion(payload),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export function usePaymentConfigQuery() {
  return useQuery({
    queryKey: ['payment', 'config'],
    queryFn: fetchPaymentConfig,
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });
}

export function useInitiatePaymentMutation() {
  return useMutation({
    mutationFn: (bookingId: string) => initiatePayment(bookingId),
  });
}

export function useVerifyRazorpayPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: VerifyRazorpayPaymentPayload) => verifyRazorpayPayment(payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customer', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.bookingDetail(variables.bookingId) });
      queryClient.invalidateQueries({ queryKey: ['booking', 'payment', variables.bookingId] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.upcomingBookings });
    },
  });
}

export function useProcessDemoPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProcessDemoPaymentPayload) => processDemoPayment(payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['customer', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.bookingDetail(variables.bookingId) });
      queryClient.invalidateQueries({ queryKey: ['booking', 'payment', variables.bookingId] });
      queryClient.invalidateQueries({ queryKey: customerQueryKeys.upcomingBookings });
    },
  });
}

export function useBookingPaymentQuery(bookingId?: string) {
  return useQuery({
    queryKey: ['booking', 'payment', bookingId],
    queryFn: () => (bookingId ? fetchBookingPayment(bookingId) : Promise.reject('No booking ID')),
    enabled: Boolean(bookingId),
    retry: 1,
  });
}

export function useSubmitReviewMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReviewPayload) => submitReview(payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: customerQueryKeys.bookingDetail(variables.bookingId),
      });
      void queryClient.invalidateQueries({
        queryKey: customerQueryKeys.bookingReviewEligibility(variables.bookingId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['worker', 'reviews'],
      });
      void queryClient.invalidateQueries({
        queryKey: customerQueryKeys.bookings(),
      });
    },
  });
}

export function useWorkerReviewsQuery(workerId: string | undefined) {
  return useQuery({
    queryKey: customerQueryKeys.workerReviews(workerId ?? ''),
    queryFn: () => fetchWorkerReviews(workerId as string),
    enabled: Boolean(workerId),
  });
}

export function useBookingReviewEligibilityQuery(bookingId: string | undefined) {
  return useQuery({
    queryKey: customerQueryKeys.bookingReviewEligibility(bookingId ?? ''),
    queryFn: () => fetchBookingReviewEligibility(bookingId as string),
    enabled: Boolean(bookingId),
  });
}

