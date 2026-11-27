import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { Prisma } from '@prisma/client';
import {
  createReview,
  getBookingReviewEligibility,
  getWorkerReviews,
} from '../../src/modules/reviews/reviews.service.js';
import { prisma } from '../../src/config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/common/errors/app-error.js';

describe('Reviews Service - Unit Tests (Stage 9.2)', () => {
  const mockTx = {
    $queryRaw: jest.fn(),
    booking: {
      findUnique: jest.fn(),
    },
    workerProfile: {
      update: jest.fn(),
    },
    review: {
      create: jest.fn(),
      aggregate: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createReview', () => {
    it('successfully creates a valid review and updates worker aggregate rating', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      const mockCustId = '22222222-2222-4222-8222-222222222222';
      const mockWorkerId = '33333333-3333-4333-8333-333333333333';

      (mockTx.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([{ id: mockBookingId }]) // lockBookingRow
        .mockResolvedValueOnce([{ id: mockWorkerId }]); // lockWorkerProfileRow

      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: mockCustId,
        status: 'completed',
        assignments: [{ workerProfileId: mockWorkerId }],
        review: null,
      });

      const mockCreatedReview = {
        id: 'rev-1',
        bookingId: mockBookingId,
        customerProfileId: mockCustId,
        workerProfileId: mockWorkerId,
        rating: 5,
        comment: 'Exceptional deep cleaning service!',
        isPublished: true,
        createdAt: new Date('2026-11-27T10:00:00Z'),
        updatedAt: new Date('2026-11-27T10:00:00Z'),
        booking: {
          bookingReference: 'HB-2026-1234',
        },
      };
      (mockTx.review.create as jest.Mock).mockResolvedValueOnce(mockCreatedReview);

      (mockTx.review.aggregate as jest.Mock).mockResolvedValueOnce({
        _avg: { rating: 4.8 },
        _count: { rating: 5 },
      });

      (mockTx.workerProfile.update as jest.Mock).mockResolvedValueOnce({});

      // Mock prisma.$transaction
      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      const result = await createReview(mockCustId, {
        bookingId: mockBookingId,
        rating: 5,
        comment: 'Exceptional deep cleaning service!',
      });

      expect(result.id).toBe('rev-1');
      expect(result.rating).toBe(5);
      expect(result.comment).toBe('Exceptional deep cleaning service!');
      expect(result.bookingReference).toBe('HB-2026-1234');

      expect(mockTx.workerProfile.update).toHaveBeenCalledWith({
        where: { id: mockWorkerId },
        data: {
          averageRating: new Prisma.Decimal(4.8),
          totalReviews: 5,
        },
      });
    });

    it('rejects review comment exceeding 1000 characters', async () => {
      const longComment = 'A'.repeat(1001);
      await expect(
        createReview('cust-1', {
          bookingId: '11111111-1111-4111-8111-111111111111',
          rating: 5,
          comment: longComment,
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('rejects review when booking is not completed', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: mockBookingId }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: 'cust-1',
        status: 'in_progress',
        assignments: [{ workerProfileId: 'worker-1' }],
        review: null,
      });

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      await expect(
        createReview('cust-1', {
          bookingId: mockBookingId,
          rating: 4,
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('rejects review when completed booking has no assigned worker', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: mockBookingId }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: 'cust-1',
        status: 'completed',
        assignments: [],
        review: null,
      });

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      await expect(
        createReview('cust-1', {
          bookingId: mockBookingId,
          rating: 4,
        })
      ).rejects.toThrow(ConflictError);
    });

    it('rejects review from another customer (ownership check)', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: mockBookingId }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: 'cust-owner',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-1' }],
        review: null,
      });

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      await expect(
        createReview('cust-impostor', {
          bookingId: mockBookingId,
          rating: 5,
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('rejects duplicate review when a review already exists for the booking', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: mockBookingId }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: 'cust-1',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-1' }],
        review: { id: 'existing-rev' },
      });

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      await expect(
        createReview('cust-1', {
          bookingId: mockBookingId,
          rating: 5,
        })
      ).rejects.toThrow(ConflictError);
    });

    it('handles concurrent duplicate review via MySQL P2002 conflict error mapping', async () => {
      const mockBookingId = '11111111-1111-4111-8111-111111111111';
      (mockTx.$queryRaw as jest.Mock)
        .mockResolvedValueOnce([{ id: mockBookingId }])
        .mockResolvedValueOnce([{ id: 'worker-1' }]);

      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: mockBookingId,
        customerProfileId: 'cust-1',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-1' }],
        review: null,
      });

      const p2002Error = new Error('Unique constraint failed on the fields: (`booking_id`)');
      (p2002Error as any).code = 'P2002';
      (mockTx.review.create as jest.Mock).mockRejectedValueOnce(p2002Error);

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return await callback(mockTx);
      });

      await expect(
        createReview('cust-1', {
          bookingId: mockBookingId,
          rating: 5,
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('getWorkerReviews', () => {
    it('returns paginated worker reviews with anonymized customer details', async () => {
      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValueOnce({
        id: 'worker-1',
        averageRating: new Prisma.Decimal(4.75),
        totalReviews: 2,
      } as any);

      jest.spyOn(prisma.review, 'count').mockResolvedValueOnce(2);
      jest.spyOn(prisma.review, 'findMany').mockResolvedValueOnce([
        {
          id: 'rev-1',
          rating: 5,
          comment: 'Great work!',
          createdAt: new Date('2026-11-20T10:00:00Z'),
          customerProfile: {
            user: { fullName: 'Aarav Patel' },
          },
          booking: {
            service: { name: 'Deep Cleaning' },
          },
        },
        {
          id: 'rev-2',
          rating: 4,
          comment: null,
          createdAt: new Date('2026-11-19T10:00:00Z'),
          customerProfile: {
            user: { fullName: 'Sneha' },
          },
          booking: {
            service: { name: 'AC Service' },
          },
        },
      ] as any);

      jest.spyOn(prisma.review, 'groupBy').mockResolvedValueOnce([
        { rating: 5, _count: { rating: 1 } },
        { rating: 4, _count: { rating: 1 } },
      ] as any);

      const res = await getWorkerReviews('worker-1', { page: 1, limit: 10 });

      expect(res.workerProfileId).toBe('worker-1');
      expect(res.averageRating).toBe(4.75);
      expect(res.totalReviews).toBe(2);
      expect(res.ratingDistribution[5]).toBe(1);
      expect(res.ratingDistribution[4]).toBe(1);
      expect(res.ratingDistribution[3]).toBe(0);

      // Verify privacy anonymization: "Aarav Patel" -> "Aarav P.", "Sneha" -> "Sneha"
      expect(res.reviews[0].customerDisplayName).toBe('Aarav P.');
      expect(res.reviews[1].customerDisplayName).toBe('Sneha');
      expect(res.reviews[0].serviceName).toBe('Deep Cleaning');
    });

    it('returns empty stats and review list for workers with zero reviews', async () => {
      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValueOnce({
        id: 'worker-new',
        averageRating: new Prisma.Decimal(0.0),
        totalReviews: 0,
      } as any);

      jest.spyOn(prisma.review, 'count').mockResolvedValueOnce(0);
      jest.spyOn(prisma.review, 'findMany').mockResolvedValueOnce([]);
      jest.spyOn(prisma.review, 'groupBy').mockResolvedValueOnce([]);

      const res = await getWorkerReviews('worker-new', { page: 1, limit: 10 });

      expect(res.averageRating).toBe(0);
      expect(res.totalReviews).toBe(0);
      expect(res.reviews).toEqual([]);
      expect(res.ratingDistribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
    });

    it('throws NotFoundError for non-existent worker', async () => {
      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValueOnce(null);

      await expect(
        getWorkerReviews('worker-nonexistent', { page: 1, limit: 10 })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getBookingReviewEligibility', () => {
    it('returns canReview true for completed booking with assigned worker and no review', async () => {
      jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-1',
        status: 'completed',
        assignments: [
          {
            workerProfile: {
              id: 'w-1',
              user: { fullName: 'Vikram Singh' },
            },
          },
        ],
        review: null,
      } as any);

      const res = await getBookingReviewEligibility('b-1', {
        customerProfileId: 'cust-1',
        isAdmin: false,
      });

      expect(res.isCompleted).toBe(true);
      expect(res.hasAssignedWorker).toBe(true);
      expect(res.canReview).toBe(true);
      expect(res.hasReview).toBe(false);
      expect(res.assignedWorker?.fullName).toBe('Vikram Singh');
      expect(res.existingReview).toBeNull();
    });

    it('returns canReview false and existing review if already submitted', async () => {
      jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-1',
        status: 'completed',
        assignments: [
          {
            workerProfile: {
              id: 'w-1',
              user: { fullName: 'Vikram Singh' },
            },
          },
        ],
        review: {
          id: 'rev-1',
          rating: 5,
          comment: 'Perfect job',
          createdAt: new Date('2026-11-25T12:00:00Z'),
        },
      } as any);

      const res = await getBookingReviewEligibility('b-1', {
        customerProfileId: 'cust-1',
        isAdmin: false,
      });

      expect(res.canReview).toBe(false);
      expect(res.hasReview).toBe(true);
      expect(res.existingReview?.rating).toBe(5);
      expect(res.existingReview?.comment).toBe('Perfect job');
    });

    it('rejects unauthorized customer checking eligibility of another customer booking', async () => {
      jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-owner',
        status: 'completed',
        assignments: [],
        review: null,
      } as any);

      await expect(
        getBookingReviewEligibility('b-1', {
          customerProfileId: 'cust-intruder',
          isAdmin: false,
        })
      ).rejects.toThrow(ForbiddenError);
    });
  });
});
