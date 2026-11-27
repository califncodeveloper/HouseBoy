import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';
import {
  AvailabilityExceptionType,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';

describe('Stage 8.6.2: Worker Availability & Scheduling APIs', () => {
  const app = createApp();
  const approvedWorkerUserId = 'a1111111-1111-4111-8111-111111111111';
  const approvedWorkerProfileId = 'b2222222-2222-4222-8222-222222222222';
  const pendingWorkerUserId = 'c3333333-3333-4333-8333-333333333333';
  const pendingWorkerProfileId = 'd4444444-4444-4444-8444-444444444444';
  const adminUserId = 'e5555555-5555-4555-8555-555555555555';

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
  });

  describe('1. GET & PUT /api/v1/workers/availability (Weekly Schedule)', () => {
    it('returns 7-day default structure for approved worker without existing schedule', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockImplementation(async (args: any) => {
        if (args.where.userId) {
          return {
            id: approvedWorkerProfileId,
            userId: approvedWorkerUserId,
            verificationStatus: WorkerVerificationStatus.approved,
            isVerified: true,
            user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
          } as any;
        }
        if (args.where.id) {
          return {
            id: approvedWorkerProfileId,
            isAvailable: true,
            updatedAt: new Date('2026-11-26T00:00:00Z'),
            availabilities: [],
          } as any;
        }
        return null;
      });

      const res = await request(app)
        .get('/api/v1/workers/availability')
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.schedule).toHaveLength(7);
      expect(res.body.data.schedule[0].dayName).toBe('Sunday');
      expect(res.body.data.schedule[0].isEnabled).toBe(false);
    });

    it('rejects unapproved or suspended workers with 403', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-pending-worker',
        email: 'pending@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: pendingWorkerUserId,
        firebaseUid: 'fb-pending-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: pendingWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.pending,
          isVerified: false,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: pendingWorkerProfileId,
        userId: pendingWorkerUserId,
        verificationStatus: WorkerVerificationStatus.pending,
        isVerified: false,
        user: { id: pendingWorkerUserId, status: UserStatus.active, deletedAt: null },
      } as any);

      const res = await request(app)
        .get('/api/v1/workers/availability')
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('WORKER_NOT_APPROVED');
    });

    it('updates weekly schedule transactionally with valid non-overlapping periods', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockImplementation(async (args: any) => {
        if (args.where.userId) {
          return {
            id: approvedWorkerProfileId,
            userId: approvedWorkerUserId,
            verificationStatus: WorkerVerificationStatus.approved,
            isVerified: true,
            user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
          } as any;
        }
        if (args.where.id) {
          return {
            id: approvedWorkerProfileId,
            isAvailable: true,
            updatedAt: new Date('2026-11-26T00:00:00Z'),
            availabilities: [],
          } as any;
        }
        return null;
      });

      const deleteManyMock = jest.fn<any>().mockResolvedValue({ count: 5 });
      const createManyMock = jest.fn<any>().mockResolvedValue({ count: 5 });
      const updateMock = jest.fn<any>().mockResolvedValue({});

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        return callback({
          workerAvailability: {
            deleteMany: deleteManyMock,
            createMany: createManyMock,
          },
          workerProfile: {
            update: updateMock,
          },
        });
      });

      const validSchedule = [
        { dayOfWeek: 0, dayName: 'Sunday', isEnabled: false, periods: [] },
        {
          dayOfWeek: 1,
          dayName: 'Monday',
          isEnabled: true,
          periods: [
            { startTime: '09:00', endTime: '13:00' },
            { startTime: '14:00', endTime: '18:00' },
          ],
        },
        {
          dayOfWeek: 2,
          dayName: 'Tuesday',
          isEnabled: true,
          periods: [{ startTime: '09:00', endTime: '17:00' }],
        },
        {
          dayOfWeek: 3,
          dayName: 'Wednesday',
          isEnabled: true,
          periods: [{ startTime: '09:00', endTime: '17:00' }],
        },
        {
          dayOfWeek: 4,
          dayName: 'Thursday',
          isEnabled: true,
          periods: [{ startTime: '09:00', endTime: '17:00' }],
        },
        {
          dayOfWeek: 5,
          dayName: 'Friday',
          isEnabled: true,
          periods: [{ startTime: '09:00', endTime: '17:00' }],
        },
        {
          dayOfWeek: 6,
          dayName: 'Saturday',
          isEnabled: true,
          periods: [{ startTime: '09:00', endTime: '14:00' }],
        },
      ];

      const res = await request(app)
        .put('/api/v1/workers/availability')
        .set('Authorization', 'Bearer token')
        .send({ schedule: validSchedule });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(deleteManyMock).toHaveBeenCalledWith({
        where: { workerProfileId: approvedWorkerProfileId },
      });
      expect(createManyMock).toHaveBeenCalled();
    });

    it('rejects invalid weekly schedule when start time is equal or after end time', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: approvedWorkerProfileId,
        userId: approvedWorkerUserId,
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
      } as any);

      const invalidSchedule = [
        { dayOfWeek: 0, dayName: 'Sunday', isEnabled: false, periods: [] },
        {
          dayOfWeek: 1,
          dayName: 'Monday',
          isEnabled: true,
          periods: [{ startTime: '18:00', endTime: '09:00' }], // Invalid!
        },
        { dayOfWeek: 2, dayName: 'Tuesday', isEnabled: false, periods: [] },
        { dayOfWeek: 3, dayName: 'Wednesday', isEnabled: false, periods: [] },
        { dayOfWeek: 4, dayName: 'Thursday', isEnabled: false, periods: [] },
        { dayOfWeek: 5, dayName: 'Friday', isEnabled: false, periods: [] },
        { dayOfWeek: 6, dayName: 'Saturday', isEnabled: false, periods: [] },
      ];

      const res = await request(app)
        .put('/api/v1/workers/availability')
        .set('Authorization', 'Bearer token')
        .send({ schedule: invalidSchedule });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. Exceptions & Leave Management', () => {
    it('creates full-day leave for future date and protects confirmed bookings', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: approvedWorkerProfileId,
        userId: approvedWorkerUserId,
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
      } as any);

      // No overlapping bookings or exceptions
      jest.spyOn(prisma.bookingAssignment, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.workerAvailabilityException, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.workerAvailabilityException, 'create').mockResolvedValue({
        id: 'ex-leave-01',
        workerProfileId: approvedWorkerProfileId,
        exceptionDate: new Date(Date.UTC(2026, 11, 20)),
        exceptionType: AvailabilityExceptionType.leave,
        startTime: null,
        endTime: null,
        reason: 'Personal holiday',
        createdAt: new Date(),
      } as any);

      const res = await request(app)
        .post('/api/v1/workers/availability/exceptions')
        .set('Authorization', 'Bearer token')
        .send({
          exceptionDate: '2026-12-20',
          exceptionType: 'leave',
          reason: 'Personal holiday',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.exceptionDate).toBe('2026-12-20');
      expect(res.body.data.startTime).toBeNull();
    });

    it('rejects leave when worker has an active booking on that date and time', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: approvedWorkerProfileId,
        userId: approvedWorkerUserId,
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
      } as any);

      // Has active booking conflict
      jest.spyOn(prisma.bookingAssignment, 'findFirst').mockResolvedValue({
        id: 'asg-conflict-01',
        workerProfileId: approvedWorkerProfileId,
        booking: {
          bookingReference: 'HB-20261220-ABC',
          status: 'confirmed',
        },
      } as any);

      const res = await request(app)
        .post('/api/v1/workers/availability/exceptions')
        .set('Authorization', 'Bearer token')
        .send({
          exceptionDate: '2026-12-20',
          exceptionType: 'leave',
          reason: 'Doctor visit',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('BOOKING_CONFLICT_WITH_LEAVE');
    });

    it('rejects deleting past exceptions to preserve booking audit integrity', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-approved-worker',
        email: 'approved@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: approvedWorkerUserId,
        firebaseUid: 'fb-approved-worker',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'worker' }],
        workerProfile: {
          id: approvedWorkerProfileId,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
        },
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: approvedWorkerProfileId,
        userId: approvedWorkerUserId,
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        user: { id: approvedWorkerUserId, status: UserStatus.active, deletedAt: null },
      } as any);

      jest.spyOn(prisma.workerAvailabilityException, 'findFirst').mockResolvedValue({
        id: 'e69ff812-4f94-4d8b-90f7-5d070b4a4cb3',
        workerProfileId: approvedWorkerProfileId,
        exceptionDate: new Date(Date.UTC(2025, 0, 1)), // In the past!
      } as any);

      const res = await request(app)
        .delete('/api/v1/workers/availability/exceptions/e69ff812-4f94-4d8b-90f7-5d070b4a4cb3')
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('PAST_EXCEPTION_IMMUTABLE');
    });
  });

  describe('3. Admin Availability Overview API', () => {
    it('allows admin to inspect worker availability overview in read-only mode', async () => {
      jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
        uid: 'fb-admin',
        email: 'admin@houseboy.test',
      } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValue({
        id: adminUserId,
        firebaseUid: 'fb-admin',
        status: UserStatus.active,
        deletedAt: null,
        userRoles: [{ role: 'admin' }],
      } as any);

      jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
        id: approvedWorkerProfileId,
        isAvailable: true,
        updatedAt: new Date('2026-11-26T00:00:00Z'),
        availabilities: [
          {
            dayOfWeek: 1,
            startTime: new Date(Date.UTC(1970, 0, 1, 9, 0)),
            endTime: new Date(Date.UTC(1970, 0, 1, 18, 0)),
            isActive: true,
          },
        ],
      } as any);

      jest.spyOn(prisma.workerAvailabilityException, 'findMany').mockResolvedValue([
        {
          id: 'ex-01',
          workerProfileId: approvedWorkerProfileId,
          exceptionDate: new Date(Date.UTC(2026, 11, 25)),
          exceptionType: 'leave',
          startTime: null,
          endTime: null,
          reason: 'Christmas',
          createdAt: new Date(),
        },
      ] as any);

      const res = await request(app)
        .get(`/api/v1/admin/workers/${approvedWorkerProfileId}/availability/overview`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.weeklySchedule).toBeDefined();
      expect(res.body.data.exceptions).toHaveLength(1);
      expect(res.body.data.exceptions[0].reason).toBe('Christmas');
    });
  });
});
