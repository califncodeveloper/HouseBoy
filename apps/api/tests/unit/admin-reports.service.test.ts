import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import {
  BookingStatus,
  Role,
  TransactionStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { prisma } from '../../src/config/database.js';
import { AdminReportsService } from '../../src/modules/admin/reports/admin-reports.service.js';
import {
  getKolkataDateString,
  kolkataStartOfDayUtc,
  kolkataEndOfDayUtc,
  resolveReportDateRange,
  generateDateBuckets,
} from '../../src/modules/admin/reports/date-range.utils.js';
import {
  sanitizeCsvField,
  buildCsv,
  buildExportFilename,
  formatInrForCsv,
} from '../../src/modules/admin/reports/csv-export.utils.js';

describe('Admin Reports & Analytics Unit Tests (Stage 9.3)', () => {
  let reportsService: AdminReportsService;

  beforeEach(() => {
    jest.restoreAllMocks();
    reportsService = new AdminReportsService();
  });

  describe('Date & Timezone Utilities (Asia/Kolkata)', () => {
    it('correctly calculates Kolkata date string from a UTC Date', () => {
      // 2026-11-27 18:30:00 UTC = 2026-11-28 00:00:00 IST (+5:30)
      const dateUtc = new Date(Date.UTC(2026, 10, 27, 18, 30, 0));
      expect(getKolkataDateString(dateUtc)).toBe('2026-11-28');

      // 2026-11-27 18:29:59 UTC = 2026-11-27 23:59:59 IST
      const dateUtcBefore = new Date(Date.UTC(2026, 10, 27, 18, 29, 59));
      expect(getKolkataDateString(dateUtcBefore)).toBe('2026-11-27');
    });

    it('converts Asia/Kolkata date boundary to exact UTC start/end times', () => {
      const startUtc = kolkataStartOfDayUtc('2026-11-27');
      const endUtc = kolkataEndOfDayUtc('2026-11-27');

      // 00:00:00 IST = previous day 18:30:00 UTC
      expect(startUtc.toISOString()).toBe('2026-11-26T18:30:00.000Z');
      // 23:59:59.999 IST = same day 18:29:59.999 UTC
      expect(endUtc.toISOString()).toBe('2026-11-27T18:29:59.999Z');
    });

    it('resolves preset "today" with start and end on same Kolkata date', () => {
      const { range } = resolveReportDateRange({ preset: 'today' });
      expect(range.preset).toBe('today');
      expect(range.startDate).toBe(range.endDate);
      expect(range.daysCount).toBe(1);
      expect(range.timezone).toBe('Asia/Kolkata');
    });

    it('resolves preset "last_7_days" with 7 calendar days', () => {
      const { range } = resolveReportDateRange({ preset: 'last_7_days' });
      expect(range.preset).toBe('last_7_days');
      expect(range.daysCount).toBe(7);
    });

    it('resolves preset "last_30_days" with 30 calendar days', () => {
      const { range } = resolveReportDateRange({ preset: 'last_30_days' });
      expect(range.preset).toBe('last_30_days');
      expect(range.daysCount).toBe(30);
    });

    it('resolves preset "this_month" with day 01 of month to today', () => {
      const { range } = resolveReportDateRange({ preset: 'this_month' });
      expect(range.preset).toBe('this_month');
      expect(range.startDate.endsWith('-01')).toBe(true);
      expect(range.daysCount).toBeGreaterThanOrEqual(1);
    });

    it('resolves preset "previous_month" with full previous month span', () => {
      const { range } = resolveReportDateRange({ preset: 'previous_month' });
      expect(range.preset).toBe('previous_month');
      expect(range.startDate.endsWith('-01')).toBe(true);
      expect(range.daysCount).toBeGreaterThanOrEqual(28);
    });

    it('resolves custom date range correctly', () => {
      const { range, startUtc, endUtc } = resolveReportDateRange({
        preset: 'custom',
        startDate: '2026-11-01',
        endDate: '2026-11-15',
      });
      expect(range.startDate).toBe('2026-11-01');
      expect(range.endDate).toBe('2026-11-15');
      expect(range.daysCount).toBe(15);
      expect(startUtc.toISOString()).toBe('2026-10-31T18:30:00.000Z');
      expect(endUtc.toISOString()).toBe('2026-11-15T18:29:59.999Z');
    });

    it('rejects invalid custom range where startDate is after endDate', () => {
      expect(() =>
        resolveReportDateRange({
          preset: 'custom',
          startDate: '2026-11-20',
          endDate: '2026-11-10',
        })
      ).toThrow('startDate must not be later than endDate');
    });

    it('rejects missing dates for custom preset', () => {
      expect(() =>
        resolveReportDateRange({
          preset: 'custom',
        })
      ).toThrow('Both startDate and endDate are required');
    });

    it('generates sequential date buckets', () => {
      const buckets = generateDateBuckets('2026-11-01', '2026-11-04');
      expect(buckets).toEqual([
        '2026-11-01',
        '2026-11-02',
        '2026-11-03',
        '2026-11-04',
      ]);
    });
  });

  describe('CSV Generation & Formula Injection Protection', () => {
    it('escapes dangerous formula prefix characters (=, +, -, @, \\t, \\r)', () => {
      expect(sanitizeCsvField('=1+2')).toBe("'=1+2");
      expect(sanitizeCsvField('+cmd|')).toBe("'+cmd|");
      expect(sanitizeCsvField('-calc')).toBe("'-calc");
      expect(sanitizeCsvField('@SUM(A1:A5)')).toBe("'@SUM(A1:A5)");
      expect(sanitizeCsvField('\tTAB')).toBe("'\tTAB");
    });

    it('quotes strings containing commas or double quotes according to RFC 4180', () => {
      expect(sanitizeCsvField('Cleaning, Deep')).toBe('"Cleaning, Deep"');
      expect(sanitizeCsvField('He said "Hello"')).toBe('"He said ""Hello"""');
    });

    it('formats INR numbers correctly', () => {
      expect(formatInrForCsv(1499.5)).toBe('1499.50');
      expect(formatInrForCsv(0)).toBe('0.00');
      expect(formatInrForCsv(null)).toBe('0.00');
    });

    it('builds CSV header and row structure', () => {
      const headers = ['Name', 'Amount'];
      const rows = [
        ['Customer 1', 500],
        ['=Formula Injection', 1200],
      ];
      const csv = buildCsv(headers, rows);
      expect(csv).toContain('Name,Amount');
      expect(csv).toContain('Customer 1,500');
      expect(csv).toContain("'=Formula Injection,1200");
    });

    it('creates appropriate filenames with report type and date boundaries', () => {
      const fn = buildExportFilename('bookings', '2026-11-01', '2026-11-27');
      expect(fn).toBe('houseboy_bookings_report_2026-11-01_to_2026-11-27.csv');
    });
  });

  describe('Overview Metrics Service', () => {
    it('correctly aggregates overview metrics from database records', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(15);
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
        { status: BookingStatus.completed, _count: { _all: 8 } },
        { status: BookingStatus.in_progress, _count: { _all: 3 } },
        { status: BookingStatus.pending, _count: { _all: 2 } },
        { status: BookingStatus.cancelled, _count: { _all: 2 } },
      ] as any);
      jest.spyOn(prisma.user, 'count').mockResolvedValue(10);
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(4);
      jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
        _sum: { amount: 12500.0 as any },
        _count: { _all: 7 },
      } as any);

      const overview = await reportsService.getReportsOverview({ preset: 'last_30_days' });

      expect(overview.summary.totalBookings).toBe(15);
      expect(overview.summary.completedBookings).toBe(8);
      expect(overview.summary.inProgressBookings).toBe(3);
      expect(overview.summary.pendingBookings).toBe(2);
      expect(overview.summary.cancelledBookings).toBe(2);
      expect(overview.summary.newCustomers).toBe(10);
      expect(overview.summary.newWorkers).toBe(4);
      expect(overview.summary.capturedRevenue).toBe(12500);
      expect(overview.summary.transactionCount).toBe(7);
      expect(overview.summary.currency).toBe('INR');
      expect(overview.summary.isRevenueAvailable).toBe(true);
    });

    it('handles empty database safely with zero counts and revenue', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(0);
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([] as any);
      jest.spyOn(prisma.user, 'count').mockResolvedValue(0);
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(0);
      jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
        _sum: { amount: null },
        _count: { _all: 0 },
      } as any);

      const overview = await reportsService.getReportsOverview({ preset: 'today' });

      expect(overview.summary.totalBookings).toBe(0);
      expect(overview.summary.completedBookings).toBe(0);
      expect(overview.summary.capturedRevenue).toBe(0);
      expect(overview.summary.transactionCount).toBe(0);
    });
  });

  describe('Booking Reports & Status Distribution', () => {
    it('computes status distribution and daily timeline buckets', async () => {
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
        { status: BookingStatus.completed, _count: { _all: 10 } },
        { status: BookingStatus.cancelled, _count: { _all: 2 } },
      ] as any);

      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          id: 'b-1',
          status: BookingStatus.completed,
          createdAt: new Date('2026-11-20T10:00:00.000Z'),
          actualEndTime: new Date('2026-11-20T12:00:00.000Z'),
          cancelledAt: null,
        },
        {
          id: 'b-2',
          status: BookingStatus.cancelled,
          createdAt: new Date('2026-11-21T09:00:00.000Z'),
          actualEndTime: null,
          cancelledAt: new Date('2026-11-21T10:00:00.000Z'),
        },
      ] as any);

      const report = await reportsService.getBookingReports({
        preset: 'custom',
        startDate: '2026-11-20',
        endDate: '2026-11-22',
      });

      expect(report.summary.total).toBe(12);
      expect(report.summary.completed).toBe(10);
      expect(report.summary.cancelled).toBe(2);
      expect(report.statusDistribution.length).toBeGreaterThan(0);
      expect(report.timeline.length).toBe(3); // 20, 21, 22
    });
  });

  describe('Registration Reports', () => {
    it('aggregates new registrations and lifetime totals', async () => {
      jest.spyOn(prisma.user, 'count')
        .mockResolvedValueOnce(5) // new customers in period
        .mockResolvedValueOnce(50); // lifetime customers

      jest.spyOn(prisma.workerProfile, 'count')
        .mockResolvedValueOnce(2) // new workers in period
        .mockResolvedValueOnce(25); // lifetime workers

      jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([
        { verificationStatus: WorkerVerificationStatus.approved, _count: { _all: 15 } },
        { verificationStatus: WorkerVerificationStatus.pending, _count: { _all: 8 } },
        { verificationStatus: WorkerVerificationStatus.rejected, _count: { _all: 2 } },
      ] as any);

      jest.spyOn(prisma.user, 'findMany').mockResolvedValue([
        { createdAt: new Date('2026-11-10T08:00:00.000Z') },
      ] as any);

      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([
        { createdAt: new Date('2026-11-10T09:00:00.000Z') },
      ] as any);

      const report = await reportsService.getRegistrationReports({
        preset: 'custom',
        startDate: '2026-11-10',
        endDate: '2026-11-11',
      });

      expect(report.summary.newCustomers).toBe(5);
      expect(report.summary.newWorkers).toBe(2);
      expect(report.summary.totalCustomersAllTime).toBe(50);
      expect(report.summary.totalWorkersAllTime).toBe(25);
      expect(report.workerVerificationDistribution.length).toBe(4); // approved, pending, rejected, suspended
    });
  });

  describe('Revenue Reports & Demo Exclusion', () => {
    it('strictly calculates revenue from captured production transactions and excludes demo simulations', async () => {
      const mockFindManyTx = jest.spyOn(prisma.paymentTransaction, 'findMany').mockResolvedValue([
        {
          id: 'tx-1',
          amount: 1500.0 as any,
          provider: 'razorpay' as any,
          paymentMethod: 'card',
          createdAt: new Date('2026-11-15T10:00:00.000Z'),
          payment: { id: 'p-1', status: 'paid' },
        },
        {
          id: 'tx-2',
          amount: 2500.0 as any,
          provider: 'razorpay' as any,
          paymentMethod: 'upi',
          createdAt: new Date('2026-11-15T11:00:00.000Z'),
          payment: { id: 'p-2', status: 'paid' },
        },
      ] as any);

      jest.spyOn(prisma.refund, 'findMany').mockResolvedValue([] as any);

      const report = await reportsService.getRevenueReports({
        preset: 'custom',
        startDate: '2026-11-15',
        endDate: '2026-11-16',
      });

      // Verify query excludes demo_simulation
      expect(mockFindManyTx).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: TransactionStatus.captured,
            NOT: {
              paymentMethod: 'demo_simulation',
            },
          }),
        })
      );

      expect(report.summary.capturedRevenue).toBe(4000);
      expect(report.summary.transactionCount).toBe(2);
      expect(report.summary.currency).toBe('INR');
      expect(report.summary.netRevenue).toBe(4000);
      expect(report.summary.refunds.totalRefunded).toBe(0);
      expect(report.providerBreakdown.length).toBe(1);
      expect(report.paymentMethodBreakdown.length).toBe(2);
    });
  });

  describe('Service Category Performance', () => {
    it('correctly calculates booking count, completed, cancelled, and share % for categories', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValue([
        { id: 'cat-1', name: 'Cleaning', slug: 'cleaning', displayOrder: 1 },
        { id: 'cat-2', name: 'Plumbing', slug: 'plumbing', displayOrder: 2 },
      ] as any);

      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          id: 'b-1',
          status: BookingStatus.completed,
          service: { categoryId: 'cat-1' },
          payment: {
            transactions: [{ amount: 1200 as any }],
          },
        },
        {
          id: 'b-2',
          status: BookingStatus.cancelled,
          service: { categoryId: 'cat-1' },
          payment: null,
        },
        {
          id: 'b-3',
          status: BookingStatus.completed,
          service: { categoryId: 'cat-2' },
          payment: {
            transactions: [{ amount: 800 as any }],
          },
        },
      ] as any);

      const report = await reportsService.getCategoryPerformance({ preset: 'last_30_days' });

      expect(report.totalBookings).toBe(3);
      expect(report.categories.length).toBe(2);

      const cleaning = report.categories.find((c) => c.slug === 'cleaning')!;
      expect(cleaning.totalBookings).toBe(2);
      expect(cleaning.completedBookings).toBe(1);
      expect(cleaning.cancelledBookings).toBe(1);
      expect(cleaning.sharePercentage).toBe(66.7);
      expect(cleaning.revenue).toBe(1200);

      const plumbing = report.categories.find((c) => c.slug === 'plumbing')!;
      expect(plumbing.totalBookings).toBe(1);
      expect(plumbing.completedBookings).toBe(1);
      expect(plumbing.sharePercentage).toBe(33.3);
      expect(plumbing.revenue).toBe(800);
    });
  });

  describe('Worker Performance Reports', () => {
    it('aggregates worker assigned, completed, cancelled jobs, and genuine review ratings', async () => {
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(1);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([
        {
          id: 'wp-1',
          userId: 'u-w1',
          verificationStatus: WorkerVerificationStatus.approved,
          averageRating: 4.75 as any,
          totalReviews: 12,
          totalCompletedJobs: 45,
          createdAt: new Date(),
          user: {
            id: 'u-w1',
            fullName: 'Rajesh Sharma',
            email: 'rajesh@example.com',
            phone: '9876543210',
          },
          assignments: [
            {
              id: 'asg-1',
              status: 'accepted',
              booking: { id: 'b-1', status: BookingStatus.completed },
            },
            {
              id: 'asg-2',
              status: 'accepted',
              booking: { id: 'b-2', status: BookingStatus.cancelled },
            },
          ],
        },
      ] as any);

      const report = await reportsService.getWorkerPerformance({ page: 1, limit: 10 });

      expect(report.workers.length).toBe(1);
      const worker = report.workers[0]!;
      expect(worker.fullName).toBe('Rajesh Sharma');
      expect(worker.assignedBookingsCount).toBe(2);
      expect(worker.completedBookingsCount).toBe(1);
      expect(worker.cancelledBookingsCount).toBe(1);
      expect(worker.averageRating).toBe(4.75);
      expect(worker.totalReviews).toBe(12);
      // Privacy check: phone number masked
      expect(worker.phone).toContain('******3210');
    });

    it('displays null rating and zero reviews for workers with no customer reviews', async () => {
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(1);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([
        {
          id: 'wp-2',
          userId: 'u-w2',
          verificationStatus: WorkerVerificationStatus.pending,
          averageRating: 0.0 as any,
          totalReviews: 0,
          totalCompletedJobs: 0,
          createdAt: new Date(),
          user: {
            id: 'u-w2',
            fullName: 'New Worker',
            email: 'new@example.com',
            phone: null,
          },
          assignments: [],
        },
      ] as any);

      const report = await reportsService.getWorkerPerformance({ page: 1, limit: 10 });
      const worker = report.workers[0]!;
      expect(worker.averageRating).toBeNull();
      expect(worker.totalReviews).toBe(0);
    });
  });

  describe('CSV Export Service', () => {
    it('exports bookings CSV matching selected date filter', async () => {
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          bookingReference: 'HB-BK-1001',
          createdAt: new Date('2026-11-20T10:00:00.000Z'),
          recipientName: 'Aarav Patel',
          totalAmount: 1499.0 as any,
          status: BookingStatus.completed,
          service: {
            name: 'Deep Cleaning',
            category: { name: 'Cleaning' },
          },
          customerProfile: {
            user: {
              fullName: 'Aarav Patel',
              email: 'aarav@example.com',
            },
          },
        },
      ] as any);

      const { filename, csv } = await reportsService.exportReportCsv('bookings', {
        preset: 'last_7_days',
      });

      expect(filename).toContain('houseboy_bookings_report_');
      expect(csv).toContain('Booking Reference,Date (IST),Customer Name,Customer Email,Service Name,Category,Status,Total Amount (INR)');
      expect(csv).toContain('HB-BK-1001');
      expect(csv).toContain('Deep Cleaning');
      expect(csv).toContain('1499.00');
    });

    it('exports revenue CSV excluding demo payments', async () => {
      const mockFindManyTx = jest.spyOn(prisma.paymentTransaction, 'findMany').mockResolvedValue([
        {
          id: 'pt-101',
          createdAt: new Date('2026-11-20T10:00:00.000Z'),
          provider: 'razorpay',
          paymentMethod: 'upi',
          status: TransactionStatus.captured,
          amount: 899.0 as any,
          payment: {
            bookingId: 'b-101',
          },
        },
      ] as any);

      const { filename, csv } = await reportsService.exportReportCsv('revenue', {
        preset: 'last_30_days',
      });

      expect(mockFindManyTx).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            NOT: { paymentMethod: 'demo_simulation' },
          }),
        })
      );

      expect(filename).toContain('houseboy_revenue_report_');
      expect(csv).toContain('Transaction ID,Booking ID,Captured Date (IST),Provider,Payment Method,Status,Amount (INR)');
      expect(csv).toContain('pt-101,b-101');
      expect(csv).toContain('899.00');
    });
  });
});
