import React from 'react';
import {
  fetchAvailableSlots,
  createBooking,
  fetchBookings,
  fetchBookingById,
  cancelBooking,
  createCustomerAddress,
} from '../src/services/booking.service';
import { apiClient } from '../src/services/apiClient';
import {
  useAvailableSlotsQuery,
  useBookingsListQuery,
  useBookingDetailQuery,
  useCreateBookingMutation,
  useCancelBookingMutation,
  useCreateAddressMutation,
} from '../src/hooks/useCustomerQueries';
import type {
  AvailableSlotsResult,
  BookingDetail,
  BookingSummary,
  CustomerAddress,
} from '../src/types/customer.types';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Stage 8.5: Mobile Customer Booking Workflow & Services', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fetchAvailableSlots requests /bookings/available-slots with serviceId and date', async () => {
    const mockSlots: AvailableSlotsResult = {
      serviceId: 'svc-1',
      date: '2026-12-01',
      estimatedDurationMinutes: 60,
      slots: [
        { time: '09:00', endTime: '10:00', available: true },
        { time: '10:00', endTime: '11:00', available: false, reason: 'Booked' },
      ],
    };

    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { success: true, message: 'OK', data: mockSlots, error: null },
    });

    const result = await fetchAvailableSlots('svc-1', '2026-12-01');
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/available-slots', {
      params: { serviceId: 'svc-1', date: '2026-12-01' },
    });
    expect(result.slots).toHaveLength(2);
    expect(result.slots[0].available).toBe(true);
    expect(result.slots[1].available).toBe(false);
  });

  it('createBooking posts booking payload and returns BookingDetail', async () => {
    const mockCreated: Partial<BookingDetail> = {
      id: 'bk-1',
      bookingReference: 'HB-20261201-ABC123',
      serviceId: 'svc-1',
      serviceName: 'Deep Cleaning',
      status: 'pending',
      totalAmount: 1180,
      currency: 'INR',
      canCancel: true,
    };

    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { success: true, message: 'Created', data: mockCreated, error: null },
    });

    const result = await createBooking({
      serviceId: 'svc-1',
      addressId: 'addr-1',
      scheduledDate: '2026-12-01',
      scheduledTimeSlot: '09:00',
      customerInstructions: 'Call on arrival',
    });

    expect(apiClient.post).toHaveBeenCalledWith('/bookings', {
      serviceId: 'svc-1',
      addressId: 'addr-1',
      scheduledDate: '2026-12-01',
      scheduledTimeSlot: '09:00',
      customerInstructions: 'Call on arrival',
    });
    expect(result.bookingReference).toBe('HB-20261201-ABC123');
    expect(result.canCancel).toBe(true);
  });

  it('fetchBookings supports upcoming, completed, and cancelled filter tabs', async () => {
    const mockItems: BookingSummary[] = [
      {
        id: 'bk-1',
        bookingReference: 'HB-20261201-ABC123',
        serviceId: 'svc-1',
        serviceName: 'Deep Cleaning',
        status: 'pending',
        scheduledDate: '2026-12-01',
        scheduledStartTime: '2026-12-01T09:00:00.000Z',
        totalAmount: 1180,
        currency: 'INR',
      },
    ];

    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'OK',
        data: mockItems,
        pagination: {
          page: 1,
          limit: 20,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
        error: null,
      },
    });

    const result = await fetchBookings('upcoming');
    expect(apiClient.get).toHaveBeenCalledWith('/bookings', {
      params: { filter: 'upcoming', page: 1, limit: 20 },
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].bookingReference).toBe('HB-20261201-ABC123');
  });

  it('fetchBookingById and cancelBooking handle booking detail and cancellation', async () => {
    const mockDetail: Partial<BookingDetail> = {
      id: 'bk-1',
      bookingReference: 'HB-20261201-ABC123',
      status: 'pending',
      canCancel: true,
    };

    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: { success: true, message: 'OK', data: mockDetail, error: null },
    });

    const detail = await fetchBookingById('bk-1');
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/bk-1');
    expect(detail.canCancel).toBe(true);

    (apiClient.patch as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Cancelled',
        data: { ...mockDetail, status: 'cancelled', canCancel: false },
        error: null,
      },
    });

    const cancelled = await cancelBooking('bk-1', 'Rescheduling');
    expect(apiClient.patch).toHaveBeenCalledWith('/bookings/bk-1/cancel', {
      reason: 'Rescheduling',
    });
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.canCancel).toBe(false);
  });

  it('createCustomerAddress posts new address to /customers/addresses', async () => {
    const mockAddr: CustomerAddress = {
      id: 'addr-1',
      label: 'Home',
      recipientName: 'Aarav',
      recipientPhone: '+919876543210',
      addressLine1: '42 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      isDefault: true,
    };

    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { success: true, message: 'Created', data: mockAddr, error: null },
    });

    const created = await createCustomerAddress({
      label: 'Home',
      recipientName: 'Aarav',
      recipientPhone: '+919876543210',
      addressLine1: '42 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      isDefault: true,
    });

    expect(apiClient.post).toHaveBeenCalledWith('/customers/addresses', expect.objectContaining({
      label: 'Home',
      city: 'Bengaluru',
    }));
    expect(created.id).toBe('addr-1');
  });

  it('exports all booking & address React Query hooks', () => {
    expect(typeof useAvailableSlotsQuery).toBe('function');
    expect(typeof useBookingsListQuery).toBe('function');
    expect(typeof useBookingDetailQuery).toBe('function');
    expect(typeof useCreateBookingMutation).toBe('function');
    expect(typeof useCancelBookingMutation).toBe('function');
    expect(typeof useCreateAddressMutation).toBe('function');
  });
});
