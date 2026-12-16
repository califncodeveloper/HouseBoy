import { BookingStatus } from '../enums/booking-status.enum';
import { PaymentStatus } from '../enums/payment-status.enum';
import { PricingModel } from '../enums/pricing-model.enum';

/**
 * ServiceCategory is extensible to support dynamic service additions
 * while maintaining type safety and autocompletion for standard services.
 */
export type DefaultServiceCategory =
  | 'cleaning'
  | 'plumbing'
  | 'electrical'
  | 'carpentry'
  | 'painting'
  | 'appliance_repair'
  | 'gardening'
  | 'other';

export type ServiceCategory = DefaultServiceCategory | (string & {});

export interface Booking {
  id: string;
  customerId: string;
  workerId?: string | null;
  category: ServiceCategory;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  scheduledAt: Date | string;
  address: string;
  notes?: string | null;
  totalAmount?: number | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CustomerAddressDto {
  id: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TimeSlotDto {
  time: string; // HH:mm (Asia/Kolkata)
  endTime: string; // HH:mm (Asia/Kolkata)
  available: boolean;
  reason?: string;
}

export interface SuggestedSlotDto {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  time: string; // HH:mm (Asia/Kolkata)
  endTime: string; // HH:mm (Asia/Kolkata)
}

export interface AvailableSlotsResponseDto {
  serviceId: string;
  date: string;
  timezone: string;
  estimatedDurationMinutes: number;
  bufferMinutes: number;
  hasAvailableSlots: boolean;
  unavailableReason?: string;
  suggestedSlots: SuggestedSlotDto[];
  slots: TimeSlotDto[];
}

export interface AvailableDateDto {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  dayOfWeek: number;
  available: boolean;
  availableSlotsCount: number;
  reason?: string;
}

export interface ServiceAvailabilityDatesResponseDto {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  timezone: string;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  bufferMinutes: number;
  pricingAvailable: boolean;
  pricing: {
    pricingModel: PricingModel;
    basePrice: number;
    taxRatePercent: number;
    currency: string;
  } | null;
  dates: AvailableDateDto[];
}

export interface BookingReviewDataDto {
  service: {
    id: string;
    slug: string;
    name: string;
    categoryName: string;
    estimatedDurationMinutes: number;
    minimumDurationMinutes: number;
    bufferMinutes: number;
  };
  address: BookingAddressSnapshotDto & { id: string; isDefault: boolean };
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
    pricingModel: PricingModel;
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
    /** True only for the simulated gateway; the app shows the demo payment UI for it. */
    isDemoPayment?: boolean;
  };
}

export interface BookingAddressSnapshotDto {
  label: string;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface BookingPricingSnapshotDto {
  pricingModel: PricingModel;
  basePrice: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
}

export interface BookingAssignedWorkerDto {
  workerProfileId: string;
  fullName: string;
  averageRating: number;
  assignmentStatus: string;
  offeredAt?: string;
  expiresAt?: string;
  respondedAt?: string | null;
}

export interface BookingAssignmentHistoryDto {
  id: string;
  workerProfileId: string;
  workerName: string;
  status: string;
  rejectionReason: string | null;
  offeredAt: string;
  respondedAt: string | null;
  expiresAt: string;
}

export interface BookingCustomerInfoDto {
  fullName: string;
  email: string | null;
  phone: string | null;
}

export interface BookingStatusHistoryDto {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedByUserId?: string | null;
  changedByName?: string | null;
  reason: string | null;
  createdAt: string;
}

export interface BookingSummaryDto {
  id: string;
  bookingReference: string;
  serviceId: string;
  serviceName: string;
  serviceSlug: string;
  categoryName?: string;
  serviceDescription?: string | null;
  status: BookingStatus;
  scheduledDate: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  estimatedDurationMinutes: number;
  actualStartTime: string | null;
  actualEndTime: string | null;
  pricingModel: PricingModel;
  basePrice: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  addressSummary: string;
  customerName?: string;
  customerInstructions?: string | null;
  paymentIntegrationPending?: boolean;
  assignedWorker: BookingAssignedWorkerDto | null;
  createdAt: string;
}

export interface BookingDetailDto extends BookingSummaryDto {
  customerProfileId: string;
  customer?: BookingCustomerInfoDto | null;
  customerInstructions: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  address: BookingAddressSnapshotDto;
  pricing: BookingPricingSnapshotDto;
  statusHistory: BookingStatusHistoryDto[];
  assignmentHistory?: BookingAssignmentHistoryDto[];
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

export interface AdminBookingOverviewDto {
  total: number;
  pending: number;
  confirmed: number;
  assigned: number;
  accepted: number;
  in_progress: number;
  completed: number;
  cancelled: number;
}

export interface EligibleWorkerDto {
  workerProfileId: string;
  fullName: string;
  averageRating: number;
  totalJobsCompleted: number;
  isAvailable: boolean;
  hasScheduleConflict: boolean;
}

export interface InAppNotificationDto {
  id: string;
  title: string;
  message: string;
  type: string;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
