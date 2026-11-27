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

describe('Stage 8.6.3: Worker Dashboard & Job Management APIs', () => {
  const app = createApp();

  const WORKER_UID = 'fb-worker-863';
  const PENDING_WORKER_UID = 'fb-worker-pending-863';
  const SUSPENDED_WORKER_UID = 'fb-worker-suspended-863';

  const WORKER_PROFILE_ID = 'wp-863-1111-1111-1111-111111111111';
  const PENDING_PROFILE_ID = 'wp-863-2222-2222-2222-222222222222';

  const baseUser = {
    avatarUrl: 'https://cdn.houseboy.com/avatars/worker-1.png',
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockApprovedWorker = {
    ...baseUser,
    id: 'user-worker-863',
    firebaseUid: WORKER_UID,
    email: 'worker863@houseboy.com',
    phone: '+919999999863',
    fullName: 'Ravi Kumar',
    userRoles: [{ id: 'ur-worker-863', userId: 'user-worker-863', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER_PROFILE_ID,
      userId: 'user-worker-863',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      experienceYears: 5,
      averageRating: 4.85,
      totalCompletedJobs: 42,
    },
  };

  const mockPendingWorker = {
    ...baseUser,
    id: 'user-worker-pending-863',
    firebaseUid: PENDING_WORKER_UID,
    email: 'pending863@houseboy.com',
    phone: '+919999999864',
    fullName: 'Pending Worker',
    userRoles: [{ id: 'ur-worker-pending-863', userId: 'user-worker-pending-863', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: PENDING_PROFILE_ID,
      userId: 'user-worker-pending-863',
      verificationStatus: WorkerVerificationStatus.pending,
      isVerified: false,
      isAvailable: false,
      experienceYears: 1,
      averageRating: 0,
      totalCompletedJobs: 0,
    },
  };

  const mockSuspendedWorker = {
    ...baseUser,
    id: 'user-worker-suspended-863',
    firebaseUid: SUSPENDED_WORKER_UID,
    status: UserStatus.suspended,
    email: 'suspended863@houseboy.com',
    phone: '+919999999865',
    fullName: 'Suspended Worker',
    userRoles: [{ id: 'ur-worker-suspended-863', userId: 'user-worker-suspended-863', role: Role.worker }],
    customerProfile: null,
    workerProfile: null,
  };

  beforeEach(() => {
    jest.restoreAllMocks();

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);

    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      if (token === 'worker-token') return { uid: WORKER_UID } as any;
      if (token === 'pending-token') return { uid: PENDING_WORKER_UID } as any;
      if (token === 'suspended-token') return { uid: SUSPENDED_WORKER_UID } as any;
      throw new Error('Invalid token');
    });

    const findUserMock = async (args: any) => {
      const uid = args.where?.firebaseUid;
      const id = args.where?.id;
      if (uid === WORKER_UID || id === 'user-worker-863') return mockApprovedWorker as any;
      if (uid === PENDING_WORKER_UID || id === 'user-worker-pending-863') return mockPendingWorker as any;
      if (uid === SUSPENDED_WORKER_UID || id === 'user-worker-suspended-863') return mockSuspendedWorker as any;
      return null;
    };
    jest.spyOn(prisma.user, 'findUnique').mockImplementation(findUserMock);
    jest.spyOn(prisma.user, 'findFirst').mockImplementation(findUserMock);

    jest.spyOn(prisma.workerProfile, 'findUnique').mockImplementation(async (args: any) => {
      if (args.where?.id === WORKER_PROFILE_ID || args.where?.userId === 'user-worker-863') {
        return mockApprovedWorker.workerProfile as any;
      }
      if (args.where?.id === PENDING_PROFILE_ID || args.where?.userId === 'user-worker-pending-863') {
        return mockPendingWorker.workerProfile as any;
      }
      return null;
    });
  });

  describe('1. GET /api/v1/workers/dashboard (Summary & Availability)', () => {
    it('returns complete dashboard summary for approved worker with authoritative counts and availability', async () => {
      jest.spyOn(prisma.booking, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.workerAvailabilityException, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.workerAvailability, 'findMany').mockResolvedValue([
        {
          id: 'wa-1',
          workerProfileId: WORKER_PROFILE_ID,
          dayOfWeek: new Date().getDay(),
          startTime: new Date('1970-01-01T00:00:00.000Z'),
          endTime: new Date('1970-01-01T23:59:00.000Z'),
          isActive: true,
        } as any,
      ]);

      jest.spyOn(prisma.booking, 'count').mockImplementation(async (args: any) => {
        const st = args?.where?.status;
        if (st === BookingStatus.assigned) return 3;
        if (st === BookingStatus.accepted) return 2;
        if (st === BookingStatus.in_progress) return 1;
        if (st === BookingStatus.completed) return 15;
        return 0;
      });

      const res = await request(app)
        .get('/api/v1/workers/dashboard')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.fullName).toBe('Ravi Kumar');
      expect(res.body.data.profile.verificationStatus).toBe('approved');
      expect(res.body.data.profile.isVerified).toBe(true);
      expect(res.body.data.availabilityStatus).toBe('available');
      expect(res.body.data.counts).toEqual({
        newOffers: 3,
        upcomingJobs: 2,
        inProgressJobs: 1,
        completedJobs: 15,
      });
      expect(res.body.data.earnings.available).toBe(false);
      expect(res.body.data.earnings.message).toMatch(/Earnings not available yet/i);
    });

    it('returns not_approved state for pending worker', async () => {
      const res = await request(app)
        .get('/api/v1/workers/dashboard')
        .set('Authorization', 'Bearer pending-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.availabilityStatus).toBe('not_approved');
      expect(res.body.data.counts).toEqual({
        newOffers: 0,
        upcomingJobs: 0,
        inProgressJobs: 0,
        completedJobs: 0,
      });
    });

    it('rejects suspended worker with 403', async () => {
      const res = await request(app)
        .get('/api/v1/workers/dashboard')
        .set('Authorization', 'Bearer suspended-token');

      expect(res.status).toBe(403);
    });

    it('detects currently_working when worker has an ongoing job', async () => {
      jest.spyOn(prisma.booking, 'findFirst').mockResolvedValue({
        id: 'active-bk-1',
        service: { name: 'Deep Cleaning' },
      } as any);

      jest.spyOn(prisma.booking, 'count').mockResolvedValue(0);

      const res = await request(app)
        .get('/api/v1/workers/dashboard')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(200);
      expect(res.body.data.availabilityStatus).toBe('currently_working');
      expect(res.body.data.availabilityMessage).toContain('Deep Cleaning');
    });
  });

  describe('2. GET /api/v1/workers/dashboard/today & /upcoming', () => {
    it('returns today schedule and upcoming jobs for approved worker', async () => {
      const mockBookingRow = {
        id: 'bk-today-1',
        bookingReference: 'HB-TODAY-001',
        serviceId: 'svc-1',
        scheduledDate: new Date('2026-11-26'),
        scheduledStartTime: new Date('2026-11-26T10:00:00.000Z'),
        scheduledEndTime: new Date('2026-11-26T12:00:00.000Z'),
        estimatedDurationMinutes: 120,
        actualStartTime: null,
        actualEndTime: null,
        pricingModel: PricingModel.fixed,
        basePrice: 500,
        taxAmount: 90,
        discountAmount: 0,
        totalAmount: 590,
        currency: 'INR',
        addressLabel: 'Home',
        addressLine1: '123 Main St',
        city: 'Chennai',
        recipientName: 'Customer Alpha',
        customerInstructions: 'Ring doorbell',
        cancellationReason: null,
        cancelledAt: null,
        status: BookingStatus.accepted,
        service: { id: 'svc-1', name: 'Plumbing Repair', slug: 'plumbing-repair', description: 'Plumbing', category: { name: 'Plumbing' } },
        customerProfile: { user: { fullName: 'Customer Alpha', email: null, phone: null } },
        assignments: [
          {
            id: 'asg-1',
            status: AssignmentStatus.accepted,
            offeredAt: new Date(),
            respondedAt: new Date(),
            expiresAt: new Date(Date.now() + 3600000),
            workerProfile: { id: WORKER_PROFILE_ID, averageRating: 4.8, user: { fullName: 'Ravi Kumar' } },
          },
        ],
        createdAt: new Date(),
      };

      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([mockBookingRow as any]);

      const resToday = await request(app)
        .get('/api/v1/workers/dashboard/today')
        .set('Authorization', 'Bearer worker-token');

      expect(resToday.status).toBe(200);
      expect(resToday.body.success).toBe(true);
      expect(Array.isArray(resToday.body.data)).toBe(true);
      expect(resToday.body.data[0].bookingReference).toBe('HB-TODAY-001');

      const resUpcoming = await request(app)
        .get('/api/v1/workers/dashboard/upcoming')
        .set('Authorization', 'Bearer worker-token');

      expect(resUpcoming.status).toBe(200);
      expect(resUpcoming.body.success).toBe(true);
      expect(resUpcoming.body.data[0].serviceName).toBe('Plumbing Repair');
    });

    it('rejects unapproved worker from accessing today schedule with 403', async () => {
      const res = await request(app)
        .get('/api/v1/workers/dashboard/today')
        .set('Authorization', 'Bearer pending-token');

      expect(res.status).toBe(403);
    });
  });

  describe('3. GET /api/v1/workers/offers & /jobs', () => {
    it('returns offers for approved worker', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(1);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          id: 'bk-offer-1',
          bookingReference: 'HB-OFFER-100',
          serviceId: 'svc-1',
          scheduledDate: new Date('2026-12-01'),
          scheduledStartTime: new Date('2026-12-01T09:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-01T11:00:00.000Z'),
          estimatedDurationMinutes: 120,
          actualStartTime: null,
          actualEndTime: null,
          pricingModel: PricingModel.fixed,
          basePrice: 800,
          taxAmount: 144,
          discountAmount: 0,
          totalAmount: 944,
          currency: 'INR',
          addressLabel: 'Apartment',
          addressLine1: '404 Ocean Drive',
          city: 'Chennai',
          recipientName: 'Customer Beta',
          customerInstructions: null,
          cancellationReason: null,
          cancelledAt: null,
          status: BookingStatus.assigned,
          service: { id: 'svc-1', name: 'Deep Cleaning', slug: 'deep-cleaning', description: 'Clean', category: { name: 'Cleaning' } },
          customerProfile: { user: { fullName: 'Customer Beta', email: null, phone: null } },
          assignments: [
            {
              id: 'asg-offer-1',
              status: AssignmentStatus.offered,
              offeredAt: new Date(),
              respondedAt: null,
              expiresAt: new Date(Date.now() + 1800000),
              workerProfile: { id: WORKER_PROFILE_ID, averageRating: 4.8, user: { fullName: 'Ravi Kumar' } },
            },
          ],
          createdAt: new Date(),
        } as any,
      ]);

      const res = await request(app)
        .get('/api/v1/workers/offers')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].bookingReference).toBe('HB-OFFER-100');
    });

    it('returns jobs list with filter and pagination', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(0);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/workers/jobs?filter=completed&page=1&limit=10')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
      expect(res.body.pagination).toBeDefined();
    });

    it('returns job history for completed and cancelled jobs', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValue(0);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/workers/jobs/history?page=1&limit=10')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
      expect(res.body.pagination).toBeDefined();
    });
  });
});
