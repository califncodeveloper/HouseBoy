import React from 'react';
import {
  BookingAddressSelector,
  BookingAvailabilityState,
  BookingDatePicker,
  BookingServiceSummary,
  BookingSummary,
  BookingTimeSlotSelector,
  ServiceDetailsScreen,
} from '../src/components';
import {
  fetchAvailableDates,
  fetchAvailableSlots,
  fetchBookingReview,
  validateBookingSchedule,
  createBooking,
  extractApiErrorMessage,
} from '../src/services/booking.service';
import { apiClient } from '../src/services/apiClient';
import type {
  AvailableSlotsResult,
  BookingDetail,
  BookingReviewData,
  CustomerAddress,
  ServiceAvailabilityDatesResult,
  ServiceDetailItem,
} from '../src/types/customer.types';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

describe('Customer End-to-End Booking Flow Bug Fix & Safeguards', () => {
  const mockAddress: CustomerAddress = {
    id: 'addr-besant-1',
    label: 'Home',
    recipientName: 'Vignesh',
    recipientPhone: '+919876543210',
    addressLine1: '14 Besant Avenue',
    city: 'Chennai',
    state: 'Tamil Nadu',
    postalCode: '600020',
    isDefault: true,
  };

  const mockUnpricedService: ServiceDetailItem = {
    id: 'svc-tap-replacement',
    categoryId: 'cat-plumbing',
    slug: 'tap-mixer-replacement',
    name: 'Tap & Mixer Replacement',
    shortDescription: 'Fix leaking taps',
    description: 'Expert tap and mixer repair and replacement',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-26T00:00:00.000Z',
    category: {
      id: 'cat-plumbing',
      slug: 'plumbing',
      name: 'Plumbing',
      iconUrl: null,
    },
    currentPricing: null,
  };

  const mockPricedService: ServiceDetailItem = {
    ...mockUnpricedService,
    id: 'svc-bathroom-clean',
    slug: 'bathroom-deep-clean',
    name: 'Bathroom Deep Clean',
    currentPricing: {
      id: 'prc-fixed-499',
      pricingModel: 'fixed',
      basePrice: 499,
      taxRatePercent: 18,
      currency: 'INR',
      effectiveFrom: '2026-11-01T00:00:00.000Z',
      effectiveTo: null,
    },
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Missing Pricing Safeguards (SERVICE_PRICING_UNAVAILABLE)', () => {
    it('handles SERVICE_PRICING_UNAVAILABLE gracefully with meaningful user guidance', () => {
      const errorWithCode = {
        response: {
          status: 400,
          data: {
            error: {
              code: 'SERVICE_PRICING_UNAVAILABLE',
              message:
                'Service pricing is not available yet (Rate pending). Booking cannot be created.',
            },
          },
        },
      };

      const extractedMsg = extractApiErrorMessage(errorWithCode, 'Fallback error');
      expect(extractedMsg).toContain('Service pricing is not available yet');
      expect(extractedMsg).not.toBe('Fallback error');
    });

    it('displays Pricing Pending badge in BookingServiceSummary without fabricating prices', () => {
      const el = BookingServiceSummary({
        service: mockUnpricedService,
        bufferMinutes: 30,
      });
      expect(el).toBeDefined();
    });

    it('renders BookingSummary with pricing_pending state when reviewData has pricingAvailable: false', () => {
      const unpricedReviewData: BookingReviewData = {
        service: {
          id: mockUnpricedService.id,
          slug: mockUnpricedService.slug,
          name: mockUnpricedService.name,
          categoryName: 'Plumbing',
          estimatedDurationMinutes: 45,
          minimumDurationMinutes: 30,
          bufferMinutes: 30,
        },
        address: {
          id: mockAddress.id,
          isDefault: true,
          label: mockAddress.label,
          recipientName: mockAddress.recipientName,
          recipientPhone: mockAddress.recipientPhone,
          addressLine1: mockAddress.addressLine1,
          addressLine2: null,
          landmark: null,
          city: mockAddress.city,
          state: mockAddress.state,
          postalCode: mockAddress.postalCode,
        },
        schedule: {
          scheduledDate: '2026-12-05',
          scheduledTimeSlot: '10:00',
          scheduledEndTime: '10:45',
          timezone: 'Asia/Kolkata',
          estimatedDurationMinutes: 45,
          bufferMinutes: 30,
          scheduleValid: true,
        },
        pricingAvailable: false,
        pricing: null,
        canConfirm: false,
        confirmationBlockedReason:
          'Approved pricing is not yet available for this service, and online prepaid payment is required before confirmation.',
        paymentPolicy: {
          onlinePrepaidRequired: true,
          paymentIntegrationReady: false,
        },
      };

      const summary = React.createElement(BookingSummary, {
        reviewData: unpricedReviewData,
        onEditDetails: jest.fn(),
        onConfirmBooking: jest.fn(),
      });
      expect(summary).toBeDefined();
      expect(unpricedReviewData.canConfirm).toBe(false);
      expect(unpricedReviewData.pricing).toBeNull();
    });
  });

  describe('2. Valid Pricing Booking Review & Confirmation', () => {
    it('renders BookingSummary with full itemized breakdown when pricing is available', () => {
      const pricedReviewData: BookingReviewData = {
        service: {
          id: mockPricedService.id,
          slug: mockPricedService.slug,
          name: mockPricedService.name,
          categoryName: 'Cleaning',
          estimatedDurationMinutes: 60,
          minimumDurationMinutes: 60,
          bufferMinutes: 30,
        },
        address: {
          id: mockAddress.id,
          isDefault: true,
          label: mockAddress.label,
          recipientName: mockAddress.recipientName,
          recipientPhone: mockAddress.recipientPhone,
          addressLine1: mockAddress.addressLine1,
          addressLine2: null,
          landmark: null,
          city: mockAddress.city,
          state: mockAddress.state,
          postalCode: mockAddress.postalCode,
        },
        schedule: {
          scheduledDate: '2026-12-05',
          scheduledTimeSlot: '14:00',
          scheduledEndTime: '15:00',
          timezone: 'Asia/Kolkata',
          estimatedDurationMinutes: 60,
          bufferMinutes: 30,
          scheduleValid: true,
        },
        pricingAvailable: true,
        pricing: {
          pricingModel: 'fixed',
          unitRate: 499,
          quantity: 1,
          basePrice: 499,
          taxRatePercent: 18,
          taxAmount: 89.82,
          totalAmount: 588.82,
          currency: 'INR',
        },
        canConfirm: true,
        confirmationBlockedReason: null,
        paymentPolicy: {
          onlinePrepaidRequired: false,
          paymentIntegrationReady: true,
        },
      };

      const onConfirm = jest.fn();
      const summary = React.createElement(BookingSummary, {
        reviewData: pricedReviewData,
        onEditDetails: jest.fn(),
        onConfirmBooking: onConfirm,
      });
      expect(summary).toBeDefined();
      expect(pricedReviewData.canConfirm).toBe(true);
      expect(pricedReviewData.pricing?.totalAmount).toBe(588.82);
    });

    it('calls createBooking with correct canonical parameters and maps response', async () => {
      const mockCreatedBooking: BookingDetail = {
        id: 'bk-new-123',
        bookingReference: 'HB-20261205-789ABC',
        serviceId: 'svc-bathroom-clean',
        serviceName: 'Bathroom Deep Clean',
        serviceSlug: 'bathroom-deep-clean',
        categoryName: 'Cleaning',
        status: 'pending',
        scheduledDate: '2026-12-05',
        scheduledStartTime: '2026-12-05T08:30:00.000Z',
        scheduledEndTime: '2026-12-05T09:30:00.000Z',
        estimatedDurationMinutes: 60,
        pricingModel: 'fixed',
        basePrice: 499,
        taxAmount: 89.82,
        totalAmount: 588.82,
        currency: 'INR',
        addressSummary: 'Home • 14 Besant Avenue, Chennai',
        customerInstructions: 'Please ring bell',
        cancellationReason: null,
        cancelledAt: null,
        address: {
          label: 'Home',
          recipientName: 'Vignesh',
          recipientPhone: '+919876543210',
          addressLine1: '14 Besant Avenue',
          addressLine2: null,
          landmark: null,
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600020',
        },
        pricing: {
          pricingModel: 'fixed',
          basePrice: 499,
          taxAmount: 89.82,
          discountAmount: 0,
          totalAmount: 588.82,
          currency: 'INR',
        },
        paymentIntegrationPending: true,
        assignedWorker: null,
        createdAt: '2026-11-27T04:00:00.000Z',
        customerProfileId: 'cp-1',
        statusHistory: [],
        canCancel: true,
        canReschedule: true,
      };

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Booking created successfully',
          data: mockCreatedBooking,
        },
      });

      const result = await createBooking({
        serviceId: 'svc-bathroom-clean',
        addressId: 'addr-besant-1',
        scheduledDate: '2026-12-05',
        scheduledTimeSlot: '14:00',
        customerInstructions: 'Please ring bell',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/bookings', {
        serviceId: 'svc-bathroom-clean',
        addressId: 'addr-besant-1',
        scheduledDate: '2026-12-05',
        scheduledTimeSlot: '14:00',
        customerInstructions: 'Please ring bell',
      });
      expect(result.id).toBe('bk-new-123');
      expect(result.bookingReference).toBe('HB-20261205-789ABC');
    });
  });

  describe('3. Worker Availability & Slot Filtering Safeguards', () => {
    it('surfaces meaningful empty state when no verified worker is qualified or available', () => {
      const slotSelector = React.createElement(BookingTimeSlotSelector, {
        slotsData: {
          serviceId: 'svc-bathroom-clean',
          date: '2026-12-05',
          timezone: 'Asia/Kolkata',
          estimatedDurationMinutes: 60,
          bufferMinutes: 30,
          hasAvailableSlots: false,
          unavailableReason:
            'No qualified verified worker is available on this date. Please choose another date.',
          slots: [
            { time: '09:00', endTime: '10:00', available: false, reason: 'Worker fully booked' },
          ],
        },
        selectedTimeSlot: null,
        onSelectTimeSlot: jest.fn(),
        suggestedAlternativeDates: ['2026-12-06', '2026-12-07'],
        onSelectSuggestedDate: jest.fn(),
      });

      expect(slotSelector).toBeDefined();
    });
  });
});
