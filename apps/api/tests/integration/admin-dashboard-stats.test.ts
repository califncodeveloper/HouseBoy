import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import request from 'supertest';
import { Role, UserStatus, TransactionStatus, WorkerVerificationStatus, BookingStatus } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Admin Dashboard Stats Integration Tests (GET /api/v1/admin/dashboard/stats)', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-dashboard-1';
  const CUSTOMER_UID = 'fb-customer-dashboard-1';
  const WORKER_UID = 'fb-worker-dashboard-1';

  const mockAdmin = {
    id: 'user-admin-1',
    firebaseUid: ADMIN_UID,
    email: 'admin@houseboy.com',
    fullName: 'House Boy Admin',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-admin', userId: 'user-admin-1', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockCustomer = {
    id: 'user-cust-1',
    firebaseUid: CUSTOMER_UID,
    email: 'customer@houseboy.com',
    fullName: 'House Boy Customer',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-cust', userId: 'user-cust-1', role: Role.customer }],
    customerProfile: { id: 'cp-1', userId: 'user-cust-1' },
    workerProfile: null,
  };

  const mockWorker = {
    id: 'user-wrk-1',
    firebaseUid: WORKER_UID,
    email: 'worker@houseboy.com',
    fullName: 'House Boy Worker',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-wrk', userId: 'user-wrk-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: 'wp-1', userId: 'user-wrk-1', verificationStatus: WorkerVerificationStatus.approved },
  };

  function setupAuth(tokenMap: Record<string, any>) {
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      const user = tokenMap[token];
      if (!user) throw new Error('Invalid token');
      return { uid: user.firebaseUid, email: user.email } as any;
    });
    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const found = Object.values(tokenMap).find((u) => u.firebaseUid === uid);
      return (found ?? null) as any;
    });
  }

  beforeEach(() => {
    jest.restoreAllMocks();
    setupAuth({
      'admin-token': mockAdmin,
      'customer-token': mockCustomer,
      'worker-token': mockWorker,
    });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard/stats');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects non-admin customer requests with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', 'Bearer customer-token');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('rejects non-admin worker requests with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', 'Bearer worker-token');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows authorized admin to retrieve live statistics', async () => {
    // Mock Prisma counts & aggregates
    jest.spyOn(prisma.user, 'count').mockResolvedValue(15);
    jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([
      { verificationStatus: WorkerVerificationStatus.approved, _count: { _all: 8 } },
      { verificationStatus: WorkerVerificationStatus.pending, _count: { _all: 2 } },
    ] as any);
    jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
      { status: BookingStatus.completed, _count: { _all: 25 } },
      { status: BookingStatus.pending, _count: { _all: 3 } },
      { status: BookingStatus.in_progress, _count: { _all: 2 } },
      { status: BookingStatus.cancelled, _count: { _all: 1 } },
    ] as any);
    jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
      _sum: { amount: 12500 as any },
      _count: { _all: 10 },
    } as any);

    const res = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', 'Bearer admin-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();

    const data = res.body.data;
    expect(data.customers.total).toBe(15);
    expect(data.workers.total).toBe(10);
    expect(data.workers.approved).toBe(8);
    expect(data.workers.pending).toBe(2);
    expect(data.bookings.total).toBe(31);
    expect(data.bookings.completed).toBe(25);
    expect(data.bookings.pending).toBe(3);
    expect(data.bookings.inProgress).toBe(2);
    expect(data.bookings.cancelled).toBe(1);
    expect(data.revenue.actualRevenue).toBe(12500);
    expect(data.revenue.currency).toBe('INR');
    expect(data.revenue.isAvailable).toBe(true);
    expect(data.revenue.transactionCount).toBe(10);
  });
});
