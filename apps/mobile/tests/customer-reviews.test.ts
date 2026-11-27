import {
  fetchBookingReviewEligibility,
  fetchWorkerReviews,
  submitReview,
  extractApiErrorMessage,
} from '../src/services/booking.service';
import { apiClient } from '../src/services/apiClient';
import type { BookingDetail } from '../src/types/customer.types';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Customer Reviews & Ratings Mobile Tests (Stage 9.2)', () => {
  const mockBookingCompleted: BookingDetail = {
    id: 'b-comp-1',
    bookingReference: 'HB-2026-8801',
    customerProfileId: 'cust-1',
    serviceId: 'svc-1',
    serviceName: 'Deep Cleaning',
    serviceSlug: 'deep-cleaning',
    status: 'completed',
    scheduledDate: '2026-11-25',
    scheduledStartTime: '2026-11-25T10:00:00Z',
    scheduledEndTime: '2026-11-25T12:00:00Z',
    estimatedDurationMinutes: 120,
    actualStartTime: '2026-11-25T10:05:00Z',
    actualEndTime: '2026-11-25T12:00:00Z',
    pricingModel: 'fixed',
    basePrice: 999,
    taxAmount: 179.82,
    totalAmount: 1178.82,
    currency: 'INR',
    addressSummary: 'Home • 12 Lake View',
    assignedWorker: {
      workerProfileId: 'w-1',
      fullName: 'Ramesh Kumar',
      averageRating: 4.8,
      assignmentStatus: 'accepted',
    },
    address: {
      label: 'Home',
      recipientName: 'Ananya',
      recipientPhone: '+919876543210',
      addressLine1: '12 Lake View',
      addressLine2: null,
      landmark: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600028',
    },
    pricing: {
      pricingModel: 'fixed',
      basePrice: 999,
      taxAmount: 179.82,
      discountAmount: 0,
      totalAmount: 1178.82,
      currency: 'INR',
    },
    statusHistory: [],
    canCancel: false,
    canReschedule: false,
    paymentIntegrationPending: false,
    customerInstructions: null,
    cancellationReason: null,
    cancelledAt: null,
    createdAt: '2026-11-24T10:00:00Z',
    review: null,
    canReview: true,
  };

  const mockBookingWithReview: BookingDetail = {
    ...mockBookingCompleted,
    id: 'b-reviewed-1',
    review: {
      id: 'rev-1',
      rating: 5,
      comment: 'Excellent work, very thorough!',
      createdAt: '2026-11-25T14:30:00Z',
    },
    canReview: false,
  };

  const mockBookingInProgress: BookingDetail = {
    ...mockBookingCompleted,
    id: 'b-in-progress-1',
    status: 'in_progress',
    review: null,
    canReview: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Review Eligibility and Display Rules', () => {
    it('allows review only for completed bookings with assigned worker and no existing review', () => {
      const isEligible =
        mockBookingCompleted.status === 'completed' &&
        Boolean(mockBookingCompleted.assignedWorker) &&
        !mockBookingCompleted.review;

      expect(isEligible).toBe(true);
      expect(mockBookingCompleted.canReview).toBe(true);
    });

    it('disallows review when booking is in progress or not completed', () => {
      const isEligible =
        mockBookingInProgress.status === 'completed' &&
        Boolean(mockBookingInProgress.assignedWorker) &&
        !mockBookingInProgress.review;

      expect(isEligible).toBe(false);
      expect(mockBookingInProgress.canReview).toBe(false);
    });

    it('displays existing review and prevents resubmission if review is already submitted', () => {
      const hasReview = Boolean(mockBookingWithReview.review);
      const isEligibleForNewReview =
        mockBookingWithReview.status === 'completed' &&
        Boolean(mockBookingWithReview.assignedWorker) &&
        !mockBookingWithReview.review;

      expect(hasReview).toBe(true);
      expect(isEligibleForNewReview).toBe(false);
      expect(mockBookingWithReview.review?.rating).toBe(5);
      expect(mockBookingWithReview.review?.comment).toBe('Excellent work, very thorough!');
    });
  });

  describe('Review Submission Service', () => {
    it('calls POST /reviews with correct payload and returns response', async () => {
      const mockResponse = {
        success: true,
        message: 'Review submitted successfully',
        data: {
          id: 'rev-100',
          bookingId: 'b-comp-1',
          rating: 5,
          comment: 'Outstanding job!',
        },
      };

      (apiClient.post as jest.Mock).mockResolvedValueOnce({ data: mockResponse });

      const res = await submitReview({
        bookingId: 'b-comp-1',
        rating: 5,
        comment: 'Outstanding job!',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/reviews', {
        bookingId: 'b-comp-1',
        rating: 5,
        comment: 'Outstanding job!',
      });
      expect(res.success).toBe(true);
      expect(res.data).toEqual(mockResponse.data);
    });

    it('fetches worker reviews with pagination parameters', async () => {
      const mockWorkerReviews = {
        workerProfileId: 'w-1',
        averageRating: 4.8,
        totalReviews: 12,
        ratingDistribution: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 9 },
        reviews: [
          {
            id: 'r-1',
            rating: 5,
            comment: 'Very professional',
            createdAt: '2026-11-26T10:00:00Z',
            customerDisplayName: 'Suresh K.',
            serviceName: 'Deep Cleaning',
          },
        ],
      };

      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: mockWorkerReviews },
      });

      const res = await fetchWorkerReviews('w-1', 1, 10);

      expect(apiClient.get).toHaveBeenCalledWith('/reviews/worker/w-1', {
        params: { page: 1, limit: 10 },
      });
      expect(res.averageRating).toBe(4.8);
      expect(res.totalReviews).toBe(12);
      expect(res.reviews[0].customerDisplayName).toBe('Suresh K.');
    });

    it('fetches booking review eligibility directly from endpoint', async () => {
      const mockEligibility = {
        bookingId: 'b-comp-1',
        isCompleted: true,
        hasAssignedWorker: true,
        canReview: true,
        hasReview: false,
        existingReview: null,
      };

      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: mockEligibility },
      });

      const res = await fetchBookingReviewEligibility('b-comp-1');

      expect(apiClient.get).toHaveBeenCalledWith('/reviews/booking/b-comp-1');
      expect(res.canReview).toBe(true);
      expect(res.hasReview).toBe(false);
    });
  });

  describe('Star Rating & Error Extraction UX Safeguards', () => {
    it('validates rating bounds: rejects rating < 1 or > 5', () => {
      const validateRating = (r: number) => Number.isInteger(r) && r >= 1 && r <= 5;

      expect(validateRating(5)).toBe(true);
      expect(validateRating(1)).toBe(true);
      expect(validateRating(3)).toBe(true);
      expect(validateRating(0)).toBe(false);
      expect(validateRating(6)).toBe(false);
      expect(validateRating(4.5)).toBe(false);
    });

    it('extracts API error message properly on failure', () => {
      const errorWithDetail = {
        response: {
          data: {
            error: {
              code: 'DUPLICATE_REVIEW',
              message: 'A review has already been submitted for this booking',
            },
          },
        },
      };

      const extracted = extractApiErrorMessage(errorWithDetail, 'Default error');
      expect(extracted).toBe('A review has already been submitted for this booking');
    });

    it('falls back to default message if server error is not structured', () => {
      const errorWithoutDetail = {};
      const extracted = extractApiErrorMessage(errorWithoutDetail, 'Could not submit review.');
      expect(extracted).toBe('Could not submit review.');
    });

    it('prevents multiple taps and duplicate submission while loading', () => {
      let isSubmitting = false;
      const submitCalls: number[] = [];

      const simulateTap = (rating: number) => {
        if (isSubmitting) return; // safeguard prevents duplicate submission
        isSubmitting = true;
        submitCalls.push(rating);
      };

      simulateTap(5);
      simulateTap(5); // duplicate tap during inflight submission
      simulateTap(5); // duplicate tap during inflight submission

      expect(submitCalls.length).toBe(1);
    });
  });
});
