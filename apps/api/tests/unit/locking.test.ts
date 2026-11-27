import { jest } from '@jest/globals';
import { Prisma } from '@prisma/client';
import {
  lockBookingRow,
  lockWorkerProfileRow,
  lockPaymentRow,
  lockBookingAndWorker,
  validateAndDerivePaymentInput,
  validateAndDeriveReviewInput,
} from '../../src/common/utils/locking.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/common/errors/app-error.js';

describe('Deterministic Row Locking & Integrity Helpers', () => {
  const mockTx = {
    $queryRaw: jest.fn(),
    booking: {
      findUnique: jest.fn(),
    },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('lockBookingRow', () => {
    it('should issue SELECT ... FOR UPDATE on bookings', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);

      await expect(lockBookingRow(mockTx, 'b-1')).resolves.toBeUndefined();
      expect(mockTx.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundError if booking does not exist', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([]);

      await expect(lockBookingRow(mockTx, 'b-nonexistent')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('lockWorkerProfileRow', () => {
    it('should issue SELECT ... FOR UPDATE on worker_profiles', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'w-1' }]);

      await expect(lockWorkerProfileRow(mockTx, 'w-1')).resolves.toBeUndefined();
      expect(mockTx.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundError if worker does not exist', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([]);

      await expect(
        lockWorkerProfileRow(mockTx, 'w-nonexistent')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('lockBookingAndWorker (Hierarchy Level 1 -> Level 2)', () => {
    it('should lock booking first, then worker profile second', async () => {
      const calls: string[] = [];
      (mockTx.$queryRaw as jest.Mock).mockImplementation(async (query: { strings: string[] }) => {
        const text = query.strings.join('');
        if (text.includes('bookings')) calls.push('booking');
        if (text.includes('worker_profiles')) calls.push('worker');
        return [{ id: 'mock-id' }];
      });

      await lockBookingAndWorker(mockTx, 'b-1', 'w-1');
      expect(calls).toEqual(['booking', 'worker']);
    });
  });

  describe('validateAndDerivePaymentInput', () => {
    it('should validate customer ownership and derive trusted booking values', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'confirmed',
        totalAmount: new Prisma.Decimal('1500.00'),
        currency: 'INR',
      });

      const result = await validateAndDerivePaymentInput(
        mockTx,
        'b-1',
        'cust-123',
        '1500.00'
      );

      expect(result).toEqual({
        bookingId: 'b-1',
        customerProfileId: 'cust-123',
        totalAmount: new Prisma.Decimal('1500.00'),
        currency: 'INR',
      });
    });

    it('should reject payment creation when customer does not match booking', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'confirmed',
        totalAmount: new Prisma.Decimal('1500.00'),
        currency: 'INR',
      });

      await expect(
        validateAndDerivePaymentInput(mockTx, 'b-1', 'cust-impostor', '1500.00')
      ).rejects.toThrow(ForbiddenError);
    });

    it('should reject payment creation when amount mismatches booking snapshot', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'confirmed',
        totalAmount: new Prisma.Decimal('1500.00'),
        currency: 'INR',
      });

      await expect(
        validateAndDerivePaymentInput(mockTx, 'b-1', 'cust-123', '999.00')
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject payment creation on cancelled bookings', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'cancelled',
        totalAmount: new Prisma.Decimal('1500.00'),
        currency: 'INR',
      });

      await expect(
        validateAndDerivePaymentInput(mockTx, 'b-1', 'cust-123')
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('validateAndDeriveReviewInput', () => {
    it('should validate review customer and fulfilled worker', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-456' }],
        review: null,
      });

      const result = await validateAndDeriveReviewInput(
        mockTx,
        'b-1',
        'cust-123',
        'worker-456',
        5,
        'Outstanding service!'
      );

      expect(result).toEqual({
        bookingId: 'b-1',
        customerProfileId: 'cust-123',
        workerProfileId: 'worker-456',
        rating: 5,
        comment: 'Outstanding service!',
      });
    });

    it('should reject review when booking is not completed', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'in_progress',
        assignments: [{ workerProfileId: 'worker-456' }],
        review: null,
      });

      await expect(
        validateAndDeriveReviewInput(
          mockTx,
          'b-1',
          'cust-123',
          'worker-456',
          5
        )
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject review when target worker does not match accepted worker', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-real' }],
        review: null,
      });

      await expect(
        validateAndDeriveReviewInput(
          mockTx,
          'b-1',
          'cust-123',
          'worker-other',
          5
        )
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject review if a review already exists (duplicate prevention)', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValueOnce([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-456' }],
        review: { id: 'rev-existing' },
      });

      await expect(
        validateAndDeriveReviewInput(
          mockTx,
          'b-1',
          'cust-123',
          'worker-456',
          5
        )
      ).rejects.toThrow(ConflictError);
    });

    it('should reject invalid ratings outside 1-5', async () => {
      (mockTx.$queryRaw as jest.Mock).mockResolvedValue([{ id: 'b-1' }]);
      (mockTx.booking.findUnique as jest.Mock).mockResolvedValue({
        id: 'b-1',
        customerProfileId: 'cust-123',
        status: 'completed',
        assignments: [{ workerProfileId: 'worker-456' }],
        review: null,
      });

      await expect(
        validateAndDeriveReviewInput(
          mockTx,
          'b-1',
          'cust-123',
          'worker-456',
          6
        )
      ).rejects.toThrow(BadRequestError);

      await expect(
        validateAndDeriveReviewInput(
          mockTx,
          'b-1',
          'cust-123',
          'worker-456',
          0
        )
      ).rejects.toThrow(BadRequestError);
    });
  });
});
