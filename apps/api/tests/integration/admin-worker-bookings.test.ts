import { jest } from '@jest/globals';
import request from 'supertest';
import {
  AssignmentStatus,
  BookingStatus,
  PricingModel,
  Role,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Stage 8.6: Admin & Worker Booking Management APIs', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-86';
  const WORKER_UID = 'fb-worker-86';
  const PENDING_WORKER_UID = 'fb-worker-pending-86';
  const CUSTOMER_UID = 'fb-cust-86';

  const SVC_UUID = '11111111-1111-4111-8111-111111111111';
  const BOOKING_UUID = '33333333-3333-4333-8333-333333333333';
  const WORKER_PROFILE_UUID = '44444444-4444-4444-8444-444444444444';

  const futureDate = '2026-12-10';

  const baseUser = {
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAdmin = {
    ...baseUser,
    id: 'user-admin-86',
    firebaseUid: ADMIN_UID,
    email: 'admin86@houseboy.com',
    phone: '+919999999900',
    fullName: 'Admin Dispatch',
    userRoles: [{ id: 'ur-admin', userId: 'user-admin-86', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockApprovedWorker = {
    ...baseUser,
    id: 'user-worker-86',
    firebaseUid: WORKER_UID,
    email: 'worker86@houseboy.com',
    phone: '+919999999902',
    fullName: 'Approved Worker',
    userRoles: [{ id: 'ur-worker', userId: 'user-worker-86', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER_PROFILE_UUID,
      userId: 'user-worker-86',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockPendingWorker = {
    ...baseUser,
    id: 'user-pending-worker-86',
    firebaseUid: PENDING_WORKER_UID,
    email: 'pending86@houseboy.com',
    phone: '+919999999903',
    fullName: 'Pending Worker',
    userRoles: [{ id: 'ur-pending', userId: 'user-pending-worker-86', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: '55555555-5555-4555-8555-555555555555',
      userId: 'user-pending-worker-86',
      verificationStatus: WorkerVerificationStatus.pending,
      isVerified: false,
      isAvailable: false,
    },
  };

  const mockCustomer = {
    ...baseUser,
    id: 'user-cust-86',
    firebaseUid: CUSTOMER_UID,
    email: 'cust86@houseboy.com',
    phone: '+919999999901',
    fullName: 'Customer EightSix',
    userRoles: [{ id: 'ur-cust', userId: 'user-cust-86', role: Role.customer }],
    customerProfile: { id: 'cp-86', userId: 'user-cust-86' },
    workerProfile: null,
  };

  function setupAuth() {
    const tokenMap: Record<string, typeof mockAdmin | typeof mockApprovedWorker | typeof mockPendingWorker | typeof mockCustomer> = {
      'admin-token': mockAdmin,
      'worker-token': mockApprovedWorker,
      'pending-worker-token': mockPendingWorker,
      'customer-token': mockCustomer,
    };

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

  function makeBookingRow(overrides: Record<string, unknown> = {}) {
    return {
      id: BOOKING_UUID,
      bookingReference: 'HB-20261210-AA11BB',
      customerProfileId: 'cp-86',
      serviceId: SVC_UUID,
      status: BookingStatus.pending,
      scheduledDate: new Date(`${futureDate}T00:00:00.000Z`),
      scheduledStartTime: new Date(`${futureDate}T10:00:00.000Z`),
      scheduledEndTime: new Date(`${futureDate}T12:00:00.000Z`),
      estimatedDurationMinutes: 120,
      addressLabel: 'Home',
      recipientName: 'Customer EightSix',
      recipientPhone: '+919999999901',
      addressLine1: '42 MG Road',
      addressLine2: null,
      landmark: null,
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      pricingModel: PricingModel.fixed,
      basePrice: 1000,
      taxAmount: 180,
      discountAmount: 0,
      totalAmount: 1180,
      currency: 'INR',
      customerInstructions: 'Ring doorbell twice',
      cancellationReason: null,
      cancelledAt: null,
      createdAt: new Date('2026-11-25T09:00:00.000Z'),
      service: { id: SVC_UUID, name: 'Deep Home Cleaning', slug: 'deep-home-cleaning' },
      customerProfile: {
        user: {
          fullName: 'Customer EightSix',
          email: 'cust86@houseboy.com',
          phone: '+919999999901',
        },
      },
      assignments: [],
      statusHistories: [
        {
          id: 'hist-1',
          fromStatus: null,
          toStatus: BookingStatus.pending,
          reason: 'Booking created by customer',
          createdAt: new Date('2026-11-25T09:00:00.000Z'),
        },
      ],
      ...overrides,
    };
  }

  beforeEach(() => {
    setupAuth();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns 401 for unauthenticated admin booking overview request', async () => {
    const res = await request(app).get('/api/v1/bookings/admin/overview');
    expect(res.status).toBe(401);
  });

  it('returns 403 when non-admin calls admin booking endpoints', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/admin/overview')
      .set('Authorization', 'Bearer customer-token');
    expect(res.status).toBe(403);
  });

  it('returns aggregated booking overview counts for admin', async () => {
    jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([
      { status: BookingStatus.pending, _count: { _all: 3 } },
      { status: BookingStatus.confirmed, _count: { _all: 2 } },
      { status: BookingStatus.completed, _count: { _all: 5 } },
    ] as any);

    const res = await request(app)
      .get('/api/v1/bookings/admin/overview')
      .set('Authorization', 'Bearer admin-token');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      total: 10,
      pending: 3,
      confirmed: 2,
      assigned: 0,
      accepted: 0,
      in_progress: 0,
      completed: 5,
      cancelled: 0,
    });
  });

  it('filters admin bookings by search, serviceId, date, and status', async () => {
    const countSpy = jest.spyOn(prisma.booking, 'count').mockResolvedValueOnce(1);
    const findManySpy = jest
      .spyOn(prisma.booking, 'findMany')
      .mockResolvedValueOnce([makeBookingRow()] as any);

    const res = await request(app)
      .get('/api/v1/bookings/admin')
      .query({
        search: 'HB-20261210',
        serviceId: SVC_UUID,
        date: futureDate,
        status: 'pending',
        page: '1',
        limit: '15',
      })
      .set('Authorization', 'Bearer admin-token');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].customerName).toBe('Customer EightSix');
    expect(countSpy).toHaveBeenCalledTimes(1);
    expect(findManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: BookingStatus.pending,
          serviceId: SVC_UUID,
          OR: expect.any(Array),
        }),
      })
    );
  });

  it('lists eligible workers for a service and flags schedule conflicts', async () => {
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
      id: BOOKING_UUID,
      scheduledStartTime: new Date(`${futureDate}T10:00:00.000Z`),
      scheduledEndTime: new Date(`${futureDate}T12:00:00.000Z`),
    } as any);

    jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValueOnce([
      {
        id: WORKER_PROFILE_UUID,
        averageRating: 4.8,
        totalCompletedJobs: 24,
        isAvailable: true,
        user: { fullName: 'Approved Worker' },
        assignments: [],
      },
      {
        id: '66666666-6666-4666-8666-666666666666',
        averageRating: 4.5,
        totalCompletedJobs: 10,
        isAvailable: true,
        user: { fullName: 'Busy Worker' },
        assignments: [{ id: 'asg-conflict' }],
      },
    ] as any);

    const res = await request(app)
      .get('/api/v1/bookings/admin/eligible-workers')
      .query({ serviceId: SVC_UUID, bookingId: BOOKING_UUID })
      .set('Authorization', 'Bearer admin-token');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].totalJobsCompleted).toBe(24);
    expect(res.body.data[0].hasScheduleConflict).toBe(false);
    expect(res.body.data[1].totalJobsCompleted).toBe(10);
    expect(res.body.data[1].hasScheduleConflict).toBe(true);
  });

  it('rejects unapproved worker accessing /worker/assigned with 403', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/worker/assigned')
      .set('Authorization', 'Bearer pending-worker-token');

    expect(res.status).toBe(403);
  });

  it('returns assigned bookings for approved worker', async () => {
    jest.spyOn(prisma.booking, 'count').mockResolvedValueOnce(1);
    jest.spyOn(prisma.booking, 'findMany').mockResolvedValueOnce([
      makeBookingRow({
        status: BookingStatus.assigned,
        assignments: [
          {
            status: AssignmentStatus.offered,
            workerProfile: {
              id: WORKER_PROFILE_UUID,
              averageRating: 4.8,
              user: { fullName: 'Approved Worker' },
            },
          },
        ],
      }),
    ] as any);

    const res = await request(app)
      .get('/api/v1/bookings/worker/assigned')
      .set('Authorization', 'Bearer worker-token');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('assigned');
  });

  it('enforces worker status transitions and rejects invalid jumps', async () => {
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow({ status: BookingStatus.assigned }),
            customerProfile: { userId: 'user-cust-86' },
            assignments: [{ id: 'asg-1', workerProfileId: WORKER_PROFILE_UUID }],
          }),
        },
      };
      return cb(tx);
    });

    const invalidRes = await request(app)
      .patch(`/api/v1/bookings/${BOOKING_UUID}/worker-status`)
      .set('Authorization', 'Bearer worker-token')
      .send({ status: 'completed' });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });
});
