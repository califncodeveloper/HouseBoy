import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import {
  BookingStatus,
  Role,
  TransactionStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { prisma } from '../../src/config/database.js';
import { getAdminDashboardStats } from '../../src/modules/admin/admin-dashboard.service.js';

describe('Admin Dashboard Stats Unit Tests', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('correctly aggregates customer, worker, booking, and revenue counts', async () => {
    // 1. Mock user count for customers
    jest.spyOn(prisma.user, 'count').mockResolvedValue(42);

    // 2. Mock worker profile groupBy
    jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([
      { verificationStatus: WorkerVerificationStatus.approved, _count: { _all: 20 } },
      { verificationStatus: WorkerVerificationStatus.pending, _count: { _all: 5 } },
      { verificationStatus: WorkerVerificationStatus.rejected, _count: { _all: 2 } },
      { verificationStatus: WorkerVerificationStatus.suspended, _count: { _all: 1 } },
    ] as any);

    // 3. Mock booking groupBy
    jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
      { status: BookingStatus.pending, _count: { _all: 8 } },
      { status: BookingStatus.in_progress, _count: { _all: 4 } },
      { status: BookingStatus.completed, _count: { _all: 50 } },
      { status: BookingStatus.cancelled, _count: { _all: 3 } },
      { status: BookingStatus.confirmed, _count: { _all: 10 } },
    ] as any);

    // 4. Mock paymentTransaction aggregate for actual revenue
    jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
      _sum: { amount: 15450.5 as any },
      _count: { _all: 25 },
    } as any);

    const stats = await getAdminDashboardStats();

    expect(stats.customers.total).toBe(42);

    expect(stats.workers.total).toBe(28);
    expect(stats.workers.approved).toBe(20);
    expect(stats.workers.pending).toBe(5);
    expect(stats.workers.rejected).toBe(2);
    expect(stats.workers.suspended).toBe(1);

    expect(stats.bookings.total).toBe(75);
    expect(stats.bookings.pending).toBe(8);
    expect(stats.bookings.inProgress).toBe(4);
    expect(stats.bookings.completed).toBe(50);
    expect(stats.bookings.cancelled).toBe(3);

    expect(stats.revenue.actualRevenue).toBe(15450.5);
    expect(stats.revenue.transactionCount).toBe(25);
    expect(stats.revenue.currency).toBe('INR');
    expect(stats.revenue.isAvailable).toBe(true);
  });

  it('handles empty database safely with zero counts and zero revenue', async () => {
    jest.spyOn(prisma.user, 'count').mockResolvedValue(0);
    jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([]);
    jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([]);
    jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
      _sum: { amount: null },
      _count: { _all: 0 },
    } as any);

    const stats = await getAdminDashboardStats();

    expect(stats.customers.total).toBe(0);
    expect(stats.workers.total).toBe(0);
    expect(stats.workers.pending).toBe(0);
    expect(stats.workers.approved).toBe(0);
    expect(stats.workers.rejected).toBe(0);
    expect(stats.workers.suspended).toBe(0);

    expect(stats.bookings.total).toBe(0);
    expect(stats.bookings.pending).toBe(0);
    expect(stats.bookings.inProgress).toBe(0);
    expect(stats.bookings.completed).toBe(0);
    expect(stats.bookings.cancelled).toBe(0);

    expect(stats.revenue.actualRevenue).toBe(0);
    expect(stats.revenue.transactionCount).toBe(0);
    expect(stats.revenue.currency).toBe('INR');
    expect(stats.revenue.isAvailable).toBe(true);
  });

  it('strictly excludes demo_simulation payments from actual revenue aggregate query', async () => {
    let capturedQueryWhere: any = null;
    jest.spyOn(prisma.user, 'count').mockResolvedValue(1);
    jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([]);
    jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([]);
    jest.spyOn(prisma.paymentTransaction, 'aggregate').mockImplementation(async (args: any) => {
      capturedQueryWhere = args.where;
      return {
        _sum: { amount: 5000 as any },
        _count: { _all: 5 },
      } as any;
    });

    await getAdminDashboardStats();

    expect(capturedQueryWhere).toBeDefined();
    expect(capturedQueryWhere.status).toBe(TransactionStatus.captured);
    expect(capturedQueryWhere.NOT).toEqual({ paymentMethod: 'demo_simulation' });
  });
});
