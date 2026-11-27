import { BookingStatus } from '@house-boy/shared';
import {
  acceptWorkerOffer,
  extractWorkerApiError,
  fetchInAppNotifications,
  fetchWorkerAssignedBookings,
  fetchWorkerBookingDetail,
  fetchWorkerOffers,
  markInAppNotificationRead,
  rejectWorkerOffer,
  updateWorkerBookingStatus,
} from '../src/services/worker.service';
import { apiClient } from '../src/services/apiClient';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Stage 8.6: Mobile Worker Booking Service & Transitions', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fetchWorkerAssignedBookings calls /bookings/worker/assigned with pagination', async () => {
    const mockBookings = [
      {
        id: 'bk-101',
        bookingReference: 'HB-20261210-AA11BB',
        serviceId: 'svc-1',
        serviceName: 'Deep Home Cleaning',
        serviceSlug: 'deep-home-cleaning',
        status: BookingStatus.ASSIGNED,
        scheduledDate: '2026-12-10',
        scheduledStartTime: '2026-12-10T10:00:00.000Z',
        scheduledEndTime: '2026-12-10T12:00:00.000Z',
        estimatedDurationMinutes: 120,
        pricingModel: 'fixed',
        basePrice: 1000,
        taxAmount: 180,
        totalAmount: 1180,
        currency: 'INR',
        addressSummary: 'Home • 42 MG Road, Bengaluru',
        assignedWorker: {
          workerProfileId: 'wp-1',
          fullName: 'Approved Worker',
          averageRating: 4.8,
          assignmentStatus: 'offered',
        },
        createdAt: '2026-11-25T09:00:00.000Z',
      },
    ];

    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'OK',
        data: mockBookings,
        pagination: {
          page: 1,
          limit: 50,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
        error: null,
      },
    });

    const result = await fetchWorkerAssignedBookings(BookingStatus.ASSIGNED);
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/worker/assigned', {
      params: { page: 1, limit: 50, status: BookingStatus.ASSIGNED },
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].bookingReference).toBe('HB-20261210-AA11BB');
  });

  it('fetchWorkerBookingDetail retrieves authorized booking detail', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'OK',
        data: {
          id: 'bk-101',
          bookingReference: 'HB-20261210-AA11BB',
          status: BookingStatus.ASSIGNED,
          address: {
            label: 'Home',
            recipientName: 'Customer EightSix',
            recipientPhone: '+919999999901',
            addressLine1: '42 MG Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
          },
        },
        error: null,
      },
    });

    const detail = await fetchWorkerBookingDetail('bk-101');
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/bk-101');
    expect(detail.address.recipientPhone).toBe('+919999999901');
  });

  it('updateWorkerBookingStatus transitions assigned -> accepted -> in_progress -> completed', async () => {
    for (const nextStatus of [
      BookingStatus.ACCEPTED,
      BookingStatus.IN_PROGRESS,
      BookingStatus.COMPLETED,
    ] as const) {
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Updated',
          data: { id: 'bk-101', status: nextStatus },
          error: null,
        },
      });

      const res = await updateWorkerBookingStatus('bk-101', nextStatus);
      expect(apiClient.patch).toHaveBeenCalledWith('/bookings/bk-101/worker-status', {
        status: nextStatus,
      });
      expect(res.status).toBe(nextStatus);
    }
  });

  it('fetchInAppNotifications and markInAppNotificationRead integrate /notifications', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'OK',
        data: [
          {
            id: 'notif-1',
            title: 'New Job Assigned',
            message: 'You have been assigned booking HB-20261210-AA11BB.',
            type: 'worker_assigned',
            metadata: { bookingId: 'bk-101' },
            isRead: false,
            readAt: null,
            createdAt: '2026-11-25T09:05:00.000Z',
          },
        ],
        error: null,
      },
    });

    const notifications = await fetchInAppNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].metadata?.bookingId).toBe('bk-101');

    (apiClient.patch as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Read',
        data: { ...notifications[0], isRead: true },
        error: null,
      },
    });

    const read = await markInAppNotificationRead('notif-1');
    expect(apiClient.patch).toHaveBeenCalledWith('/notifications/notif-1/read');
    expect(read.isRead).toBe(true);
  });

  it('extractWorkerApiError handles 401, 403, 404, 409 clearly', () => {
    expect(extractWorkerApiError({ response: { status: 401 } }, 'fallback')).toContain('Session expired');
    expect(
      extractWorkerApiError(
        { response: { status: 403, data: { error: { message: 'Not assigned' } } } },
        'fallback'
      )
    ).toBe('Not assigned');
    expect(extractWorkerApiError({ response: { status: 404 } }, 'fallback')).toBe(
      'Booking not found.'
    );
    expect(extractWorkerApiError({ response: { status: 409 } }, 'fallback')).toBe(
      'Booking state conflict occurred.'
    );
  });

  it('fetchWorkerOffers, acceptWorkerOffer, and rejectWorkerOffer call Stage 8.5.3 endpoints', async () => {
    (apiClient.get as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'OK',
        data: [],
        pagination: {
          page: 1,
          limit: 50,
          totalItems: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
        error: null,
      },
    });
    const offers = await fetchWorkerOffers();
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/worker/offers', {
      params: { page: 1, limit: 50 },
    });
    expect(offers.items).toEqual([]);

    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Accepted',
        data: { id: 'bk-101', status: BookingStatus.ACCEPTED },
        error: null,
      },
    });
    const accepted = await acceptWorkerOffer('bk-101');
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-101/worker-accept');
    expect(accepted.status).toBe(BookingStatus.ACCEPTED);

    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Rejected',
        data: { id: 'bk-101', status: BookingStatus.PENDING },
        error: null,
      },
    });
    const rejected = await rejectWorkerOffer('bk-101', 'Schedule conflict');
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-101/worker-reject', {
      reason: 'Schedule conflict',
    });
    expect(rejected.status).toBe(BookingStatus.PENDING);
  });
});
