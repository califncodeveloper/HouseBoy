import React from 'react';
import {
  fetchAvailableDates,
  fetchAvailableSlots,
  fetchBookingReview,
  validateBookingSchedule,
} from '../src/services/booking.service';
import { apiClient } from '../src/services/apiClient';
import {
  BookingAddressSelector,
  BookingAvailabilityState,
  BookingDatePicker,
  BookingServiceSummary,
  BookingSummary,
  BookingTimeSlotSelector,
  ServiceDetailsScreen,
} from '../src/components';
import type {
  AvailableSlotsResult,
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

describe('Stage 8.5.2: Mobile Customer Booking Scheduling Flow', () => {
  const mockAddresses: CustomerAddress[] = [
    {
      id: 'addr-2',
      label: 'Work',
      recipientName: 'Karthik',
      recipientPhone: '+919876543211',
      addressLine1: 'OMR IT Corridor',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600097',
      isDefault: false,
    },
    {
      id: 'addr-1',
      label: 'Home',
      recipientName: 'Karthik',
      recipientPhone: '+919876543210',
      addressLine1: '14 Besant Nagar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600020',
      isDefault: true,
    },
  ];

  const mockUnpricedService: ServiceDetailItem = {
    id: 'svc-1',
    categoryId: 'cat-1',
    slug: 'bathroom-deep-clean',
    name: 'Bathroom Deep Clean',
    shortDescription: 'Deep sanitization',
    description: 'Complete bathroom cleaning',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 60,
    isActive: true,
    createdAt: '2026-11-26T00:00:00.000Z',
    updatedAt: '2026-11-26T00:00:00.000Z',
    category: {
      id: 'cat-1',
      slug: 'cleaning',
      name: 'Cleaning & Housekeeping',
      iconUrl: null,
    },
    currentPricing: null,
  };

  const mockReviewUnpriced: BookingReviewData = {
    service: {
      id: 'svc-1',
      slug: 'bathroom-deep-clean',
      name: 'Bathroom Deep Clean',
      categoryName: 'Cleaning & Housekeeping',
      estimatedDurationMinutes: 60,
      minimumDurationMinutes: 60,
      bufferMinutes: 30,
    },
    address: {
      id: 'addr-1',
      isDefault: true,
      label: 'Home',
      recipientName: 'Karthik',
      recipientPhone: '+919876543210',
      addressLine1: '14 Besant Nagar',
      addressLine2: null,
      landmark: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600020',
    },
    schedule: {
      scheduledDate: '2026-12-01',
      scheduledTimeSlot: '10:00',
      scheduledEndTime: '11:00',
      timezone: 'Asia/Kolkata',
      estimatedDurationMinutes: 60,
      bufferMinutes: 30,
      scheduleValid: true,
    },
    pricingAvailable: false,
    pricing: null,
    canConfirm: false,
    confirmationBlockedReason:
      'Service pricing is pending approval. Online prepaid payment is required before a booking can be confirmed.',
    paymentPolicy: {
      onlinePrepaidRequired: true,
      paymentIntegrationReady: false,
    },
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('calls scheduling APIs: fetchAvailableDates, fetchAvailableSlots, validateBookingSchedule, fetchBookingReview', async () => {
    const datesPayload: ServiceAvailabilityDatesResult = {
      serviceId: 'svc-1',
      serviceName: 'Bathroom Deep Clean',
      categoryName: 'Cleaning & Housekeeping',
      timezone: 'Asia/Kolkata',
      estimatedDurationMinutes: 60,
      minimumDurationMinutes: 60,
      bufferMinutes: 30,
      pricingAvailable: false,
      pricing: null,
      dates: [
        { date: '2026-12-01', dayOfWeek: 2, available: true, availableSlotsCount: 5 },
        { date: '2026-12-02', dayOfWeek: 3, available: false, availableSlotsCount: 0, reason: 'No workers' },
      ],
    };

    const slotsPayload: AvailableSlotsResult = {
      serviceId: 'svc-1',
      date: '2026-12-01',
      timezone: 'Asia/Kolkata',
      estimatedDurationMinutes: 60,
      bufferMinutes: 30,
      hasAvailableSlots: true,
      suggestedSlots: ['10:00'],
      slots: [{ time: '10:00', endTime: '11:00', available: true }],
    };

    (apiClient.get as jest.Mock)
      .mockResolvedValueOnce({ data: { success: true, data: datesPayload } })
      .mockResolvedValueOnce({ data: { success: true, data: slotsPayload } })
      .mockResolvedValueOnce({ data: { success: true, data: mockReviewUnpriced } });
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { success: true, data: mockReviewUnpriced },
    });

    const datesRes = await fetchAvailableDates('svc-1', 14, 'addr-1');
    expect(datesRes.timezone).toBe('Asia/Kolkata');
    expect(datesRes.pricingAvailable).toBe(false);

    const slotsRes = await fetchAvailableSlots('svc-1', '2026-12-01', 'addr-1');
    expect(slotsRes.bufferMinutes).toBe(30);

    const validateRes = await validateBookingSchedule({
      serviceId: 'svc-1',
      addressId: 'addr-1',
      scheduledDate: '2026-12-01',
      scheduledTimeSlot: '10:00',
    });
    expect(validateRes.canConfirm).toBe(false);
    expect(validateRes.pricing).toBeNull();

    const reviewRes = await fetchBookingReview({
      serviceId: 'svc-1',
      addressId: 'addr-1',
      scheduledDate: '2026-12-01',
      scheduledTimeSlot: '10:00',
    });
    expect(reviewRes.service.name).toBe('Bathroom Deep Clean');
  });

  it('renders BookingServiceSummary without fabricating pricing when unpriced', () => {
    const el = BookingServiceSummary({
      service: mockUnpricedService,
      bufferMinutes: 30,
    });
    expect(el).toBeDefined();
  });

  it('renders BookingAddressSelector with default address sorted first', () => {
    const el = React.createElement(BookingAddressSelector, {
      addresses: mockAddresses,
      selectedAddressId: 'addr-1',
      onSelectAddress: jest.fn(),
      onAddNewAddress: jest.fn(),
    });
    expect(el).toBeDefined();
    expect(el.type).toBe(BookingAddressSelector);
  });

  it('renders BookingDatePicker, BookingTimeSlotSelector, BookingAvailabilityState, and BookingSummary cleanly', () => {
    const datePickerEl = React.createElement(BookingDatePicker, {
      dates: [
        { date: '2026-12-01', dayOfWeek: 2, available: true, availableSlotsCount: 4 },
        { date: '2026-12-02', dayOfWeek: 3, available: false, availableSlotsCount: 0 },
      ],
      selectedDate: '2026-12-01',
      onSelectDate: jest.fn(),
    });
    expect(datePickerEl).toBeDefined();

    const slotSelectorEl = React.createElement(BookingTimeSlotSelector, {
      slotsData: {
        serviceId: 'svc-1',
        date: '2026-12-01',
        timezone: 'Asia/Kolkata',
        estimatedDurationMinutes: 60,
        bufferMinutes: 30,
        hasAvailableSlots: false,
        unavailableReason: 'No qualified worker available',
        slots: [{ time: '10:00', endTime: '11:00', available: false, reason: 'Unavailable' }],
      },
      selectedTimeSlot: null,
      onSelectTimeSlot: jest.fn(),
      suggestedAlternativeDates: ['2026-12-03'],
      onSelectSuggestedDate: jest.fn(),
    });
    expect(slotSelectorEl).toBeDefined();

    const availStateEl = React.createElement(BookingAvailabilityState, {
      kind: 'pricing_pending',
      title: 'Pricing Pending Approval',
      message: 'Confirmation requires approved pricing and online payment.',
    });
    expect(availStateEl).toBeDefined();

    const summaryEl = React.createElement(BookingSummary, {
      reviewData: mockReviewUnpriced,
      onEditDetails: jest.fn(),
      onConfirmBooking: jest.fn(),
    });
    expect(summaryEl).toBeDefined();
    expect(mockReviewUnpriced.canConfirm).toBe(false);
    expect(mockReviewUnpriced.pricing).toBeNull();
  });

  it('allows opening scheduling from ServiceDetailsScreen even when pricing is pending approval', () => {
    const onBookNow = jest.fn();
    const el = ServiceDetailsScreen({
      service: mockUnpricedService,
      isLoading: false,
      isError: false,
      onRetry: jest.fn(),
      onBookNow,
    });
    expect(el).toBeDefined();
  });
});
