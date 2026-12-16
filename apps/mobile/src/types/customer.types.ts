/**
 * Customer feature domain types aligned with House Boy Prisma schema and API contracts.
 */

export interface CustomerAddress {
  id: string;
  latitude?: number | null;
  longitude?: number | null;
  label: string;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  postalCode: string;
  countryCode?: string;
  isDefault: boolean;
}

export interface CreateCustomerAddressPayload {
  label: string;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
  servicesCount?: number;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  slug: string;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes?: number;
  basePrice: number | null;
  currency: string;
  pricingModel: 'fixed' | 'hourly' | 'unit_based' | null;
  taxRatePercent?: number | null;
  imageUrl?: string | null;
  isActive?: boolean;
}

export interface ServicePricingDetail {
  id: string;
  pricingModel: 'fixed' | 'hourly' | 'unit_based';
  basePrice: number;
  currency: string;
  taxRatePercent: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface ServiceDetailItem {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    slug: string;
    name: string;
    iconUrl: string | null;
  };
  currentPricing: ServicePricingDetail | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ServicesQueryParams {
  page?: number;
  limit?: number;
  category?: string;
  q?: string;
  pricingModel?: 'fixed' | 'hourly' | 'unit_based';
  sortBy?: 'name' | 'duration' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface ServicesListResult {
  items: ServiceItem[];
  pagination: PaginationMeta;
}

export type BookingFilterTab = 'all' | 'upcoming' | 'in_progress' | 'completed' | 'cancelled';

export interface BookingAssignedWorker {
  workerProfileId: string;
  fullName: string;
  averageRating: number;
  assignmentStatus: string;
}

export interface BookingSummary {
  id: string;
  bookingReference: string;
  serviceId: string;
  serviceName: string;
  serviceSlug?: string;
  categoryName?: string;
  serviceDescription?: string | null;
  status: string;
  scheduledDate: string;
  scheduledStartTime: string;
  scheduledEndTime?: string;
  estimatedDurationMinutes?: number;
  actualStartTime?: string | null;
  actualEndTime?: string | null;
  pricingModel?: 'fixed' | 'hourly' | 'unit_based';
  basePrice?: number;
  taxAmount?: number;
  totalAmount: number;
  currency: string;
  addressSummary?: string;
  assignedWorker?: BookingAssignedWorker | null;
  createdAt?: string;
}

export interface BookingDetail extends BookingSummary {
  customerProfileId: string;
  customerInstructions: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  address: {
    label: string;
    recipientName: string;
    recipientPhone: string;
    addressLine1: string;
    addressLine2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    postalCode: string;
  };
  pricing: {
    pricingModel: 'fixed' | 'hourly' | 'unit_based';
    basePrice: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
    currency: string;
  };
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
  canCancel: boolean;
  canReschedule: boolean;
  paymentIntegrationPending: boolean;
  review?: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  } | null;
  canReview?: boolean;
}

export interface CreateReviewPayload {
  bookingId: string;
  rating: number;
  comment?: string | null;
}

export interface BookingReviewInfo {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface WorkerReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerDisplayName: string;
  serviceName?: string;
}

export interface WorkerReviewsResult {
  workerProfileId: string;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
  reviews: WorkerReviewItem[];
}

export interface TimeSlotItem {
  time: string;
  endTime: string;
  available: boolean;
  reason?: string;
}

export interface AvailableSlotsResult {
  serviceId: string;
  date: string;
  timezone?: string;
  estimatedDurationMinutes: number;
  bufferMinutes?: number;
  hasAvailableSlots?: boolean;
  unavailableReason?: string;
  suggestedSlots?: string[];
  slots: TimeSlotItem[];
}

export interface AvailableDateItem {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  dayOfWeek: number;
  available: boolean;
  availableSlotsCount: number;
  reason?: string;
}

export interface ServiceAvailabilityDatesResult {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  timezone: string;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  bufferMinutes: number;
  pricingAvailable: boolean;
  pricing: {
    pricingModel: 'fixed' | 'hourly' | 'unit_based';
    basePrice: number;
    taxRatePercent: number;
    currency: string;
  } | null;
  dates: AvailableDateItem[];
}

export interface ValidateBookingSchedulePayload {
  serviceId: string;
  addressId: string;
  scheduledDate: string;
  scheduledTimeSlot: string;
  quantity?: number;
}

export interface BookingReviewData {
  service: {
    id: string;
    slug: string;
    name: string;
    categoryName: string;
    estimatedDurationMinutes: number;
    minimumDurationMinutes: number;
    bufferMinutes: number;
  };
  address: {
    id: string;
    isDefault: boolean;
    label: string;
    recipientName: string;
    recipientPhone: string;
    addressLine1: string;
    addressLine2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    postalCode: string;
  };
  schedule: {
    scheduledDate: string;
    scheduledTimeSlot: string;
    scheduledEndTime: string;
    timezone: string;
    estimatedDurationMinutes: number;
    bufferMinutes: number;
    scheduleValid: boolean;
    validationError?: string;
  };
  pricingAvailable: boolean;
  pricing: {
    pricingModel: 'fixed' | 'hourly' | 'unit_based';
    unitRate: number;
    quantity: number;
    basePrice: number;
    taxRatePercent: number;
    taxAmount: number;
    totalAmount: number;
    currency: string;
  } | null;
  canConfirm: boolean;
  confirmationBlockedReason: string | null;
  paymentPolicy: {
    onlinePrepaidRequired: boolean;
    paymentIntegrationReady: boolean;
    isDemoPayment?: boolean;
  };
}

export interface CreateBookingPayload {
  serviceId: string;
  addressId: string;
  scheduledDate: string;
  scheduledTimeSlot: string;
  quantity?: number;
  customerInstructions?: string;
}

export interface BookingsListResult {
  items: BookingSummary[];
  pagination: PaginationMeta;
}

export type SimulatedPaymentOutcome = 'success' | 'failure' | 'pending';

export interface PaymentConfigResult {
  paymentMode: 'mock' | 'razorpay';
  isDemo: boolean;
  supportedSimulations: SimulatedPaymentOutcome[];
  message: string;
}

export interface InitiatePaymentResult {
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  amount: number;
  currency: string;
  isDemo: boolean;
  paymentMode: string;
  providerOrderId: string;
  keyId?: string;
  status: string;
}

export interface ProcessDemoPaymentPayload {
  bookingId: string;
  simulatedOutcome?: SimulatedPaymentOutcome;
  idempotencyKey: string;
}

export interface VerifyRazorpayPaymentPayload {
  bookingId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface ProcessDemoPaymentResult {
  success: boolean;
  isDemo: boolean;
  bookingId: string;
  bookingReference: string;
  bookingStatus: string;
  paymentStatus: string;
  transactionStatus: string;
  transactionId: string;
  providerPaymentId?: string;
  providerOrderId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  errorCode?: string;
  errorDescription?: string;
  confirmedAt?: string;
}

export interface BookingPaymentTransactionItem {
  id: string;
  idempotencyKey: string;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string | null;
  isDemo: boolean;
  errorCode: string | null;
  errorDescription: string | null;
  createdAt: string;
}

export interface BookingPaymentDetailResult {
  bookingId: string;
  bookingReference: string;
  bookingStatus: string;
  totalAmount: number;
  currency: string;
  isDemo: boolean;
  payment: {
    id: string;
    status: string;
    paidAmount: number;
    refundedAmount: number;
    currency: string;
    transactions: BookingPaymentTransactionItem[];
  } | null;
}

export type {
  CustomerProfileDetailDto,
  CustomerPreferencesDto,
  AccountDeletionRequestResult,
  UpdateCustomerProfileInput,
  UploadCustomerPhotoInput,
  UpdateCustomerPreferencesInput,
  CustomerAccountDeletionRequestInput,
} from '@house-boy/shared';
