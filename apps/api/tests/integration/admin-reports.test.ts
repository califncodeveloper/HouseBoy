import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import request from 'supertest';
import {
  BookingStatus,
  Role,
  TransactionStatus,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Admin Reports Integration Tests (GET /api/v1/admin/reports/*)', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-reports-1';
  const CUSTOMER_UID = 'fb-customer-reports-1';
  const WORKER_UID = 'fb-worker-reports-1';

  const mockAdmin = {
    id: 'user-admin-rep-1',
    firebaseUid: ADMIN_UID,
    email: 'admin@houseboy.com',
    fullName: 'House Boy Admin',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-a1', userId: 'user-admin-rep-1', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockCustomer = {
    id: 'user-cust-rep-1',
    firebaseUid: CUSTOMER_UID,
    email: 'customer@houseboy.com',
    fullName: 'House Boy Customer',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-c1', userId: 'user-cust-rep-1', role: Role.customer }],
    customerProfile: { id: 'cp-1', userId: 'user-cust-rep-1' },
    workerProfile: null,
  };

  const mockWorker = {
    id: 'user-wrk-rep-1',
    firebaseUid: WORKER_UID,
    email: 'worker@houseboy.com',
    fullName: 'House Boy Worker',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-w1', userId: 'user-wrk-rep-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: 'wp-1',
      userId: 'user-wrk-rep-1',
      verificationStatus: WorkerVerificationStatus.approved,
    },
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

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/admin/reports/overview');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects customer requests with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview')
        .set('Authorization', 'Bearer customer-token');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('rejects worker requests with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview')
        .set('Authorization', 'Bearer worker-token');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Validation & Date Filters', () => {
    it('validates custom date range and rejects startDate > endDate with 400', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview?preset=custom&startDate=2026-12-01&endDate=2026-11-01')
        .set('Authorization', 'Bearer admin-token');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('validates missing dates for custom preset with 400', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/overview?preset=custom')
        .set('Authorization', 'Bearer admin-token');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Overview Report Endpoint (GET /api/v1/admin/reports/overview)', () => {
    it('returns platform overview metrics for admin', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(20);
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
        { status: BookingStatus.completed, _count: { _all: 12 } },
        { status: BookingStatus.in_progress, _count: { _all: 4 } },
        { status: BookingStatus.pending, _count: { _all: 2 } },
        { status: BookingStatus.cancelled, _count: { _all: 2 } },
      ] as any);
      jest.spyOn(prisma.user, 'count').mockResolvedValue(15);
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(5);
      jest.spyOn(prisma.paymentTransaction, 'aggregate').mockResolvedValue({
        _sum: { amount: 24500.0 as any },
        _count: { _all: 12 },
      } as any);

      const res = await request(app)
        .get('/api/v1/admin/reports/overview?preset=last_30_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.totalBookings).toBe(20);
      expect(res.body.data.summary.completedBookings).toBe(12);
      expect(res.body.data.summary.capturedRevenue).toBe(24500);
      expect(res.body.data.summary.currency).toBe('INR');
      expect(res.body.data.dateRange.preset).toBe('last_30_days');
      expect(res.body.data.dateRange.timezone).toBe('Asia/Kolkata');
    });
  });

  describe('Bookings Report Endpoint (GET /api/v1/admin/reports/bookings)', () => {
    it('returns booking volume, status distribution, and daily timeline', async () => {
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValue([
        { status: BookingStatus.completed, _count: { _all: 8 } },
        { status: BookingStatus.cancelled, _count: { _all: 2 } },
      ] as any);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/bookings?preset=last_7_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.total).toBe(10);
      expect(res.body.data.statusDistribution.length).toBe(2);
      expect(res.body.data.timeline.length).toBe(7);
    });
  });

  describe('Registrations Report Endpoint (GET /api/v1/admin/reports/registrations)', () => {
    it('returns registration trajectories and worker approval distribution', async () => {
      jest.spyOn(prisma.user, 'count')
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(30);
      jest.spyOn(prisma.workerProfile, 'count')
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(10);
      jest.spyOn(prisma.workerProfile, 'groupBy').mockResolvedValue([
        { verificationStatus: WorkerVerificationStatus.approved, _count: { _all: 8 } },
      ] as any);
      jest.spyOn(prisma.user, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/registrations?preset=last_7_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.newCustomers).toBe(3);
      expect(res.body.data.summary.newWorkers).toBe(1);
      expect(res.body.data.workerVerificationDistribution.length).toBe(4);
    });
  });

  describe('Revenue Report Endpoint (GET /api/v1/admin/reports/revenue)', () => {
    it('returns captured production revenue and payment breakdowns', async () => {
      jest.spyOn(prisma.paymentTransaction, 'findMany').mockResolvedValue([
        {
          id: 'tx-test-1',
          amount: 1999.0 as any,
          provider: 'razorpay',
          paymentMethod: 'card',
          createdAt: new Date(),
          payment: { id: 'p-1', status: 'paid' },
        },
      ] as any);
      jest.spyOn(prisma.refund, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/revenue?preset=last_30_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.capturedRevenue).toBe(1999);
      expect(res.body.data.summary.currency).toBe('INR');
      expect(res.body.data.providerBreakdown.length).toBe(1);
    });
  });

  describe('Service Category Report Endpoint (GET /api/v1/admin/reports/services)', () => {
    it('returns category breakdown and booking shares', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValue([
        { id: 'cat-1', name: 'Cleaning', slug: 'cleaning', displayOrder: 1 },
      ] as any);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          id: 'b-1',
          status: BookingStatus.completed,
          service: { categoryId: 'cat-1' },
          payment: null,
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/admin/reports/services?preset=last_30_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalBookings).toBe(1);
      expect(res.body.data.categories[0].name).toBe('Cleaning');
      expect(res.body.data.categories[0].sharePercentage).toBe(100);
    });
  });

  describe('Worker Performance Report Endpoint (GET /api/v1/admin/reports/workers)', () => {
    it('returns worker performance list with pagination', async () => {
      jest.spyOn(prisma.workerProfile, 'count').mockResolvedValue(1);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([
        {
          id: 'wp-1',
          userId: 'u-1',
          verificationStatus: WorkerVerificationStatus.approved,
          averageRating: 4.8 as any,
          totalReviews: 10,
          totalCompletedJobs: 25,
          createdAt: new Date(),
          user: {
            id: 'u-1',
            fullName: 'Amit Kumar',
            email: 'amit@example.com',
            phone: '9876543210',
          },
          assignments: [],
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/admin/reports/workers?page=1&limit=10')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.workers.length).toBe(1);
      expect(res.body.data.workers[0].fullName).toBe('Amit Kumar');
      expect(res.body.data.pagination.page).toBe(1);
    });
  });

  describe('CSV Export Endpoints (GET /api/v1/admin/reports/export/:type)', () => {
    it('exports bookings report CSV with Content-Disposition attachment', async () => {
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/export/bookings?preset=last_7_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename=');
      expect(res.headers['content-disposition']).toContain('houseboy_bookings_report_');
    });

    it('exports revenue report CSV with Content-Disposition attachment', async () => {
      jest.spyOn(prisma.paymentTransaction, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/export/revenue?preset=last_30_days')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('houseboy_revenue_report_');
    });

    it('rejects unsupported export types with 400 Bad Request', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/export/unsupported_type')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
