import type { CustomerAddressDto } from './booking.types';
import type { PaginationMeta } from './api.types';

export interface CustomerProfileDetailDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: string;
  preferredLanguage: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  specialInstructions: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPreferencesDto {
  preferredLanguage: string;
  notifications: {
    bookingUpdates: boolean;
    serviceProgress: boolean;
    promotional: boolean;
  };
}

export interface AccountDeletionRequestResult {
  success: boolean;
  message: string;
  scheduledPurgeDate?: string;
  status: string;
}

export interface CustomerRecentBookingDto {
  id: string;
  bookingReference: string;
  serviceName: string;
  status: string;
  scheduledDate: string;
  totalAmount: number;
}

export interface AdminCustomerSummaryDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: string;
  bookingsCount: number;
  addressesCount: number;
  createdAt: string;
}

export interface AdminCustomerDetailDto extends CustomerProfileDetailDto {
  addresses: CustomerAddressDto[];
  recentBookings: CustomerRecentBookingDto[];
  stats: {
    totalBookings: number;
    completedBookings: number;
    cancelledBookings: number;
  };
}

export interface AdminCustomersListResult {
  items: AdminCustomerSummaryDto[];
  pagination: PaginationMeta;
}
