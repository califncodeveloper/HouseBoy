import { jest } from '@jest/globals';
import {
  AssignmentStatus,
  BookingStatus,
  PricingModel,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { prisma } from '../../src/config/database.js';
import {
  listEligibleWorkersForService,
  assignWorkerToBooking,
} from '../../src/modules/bookings/bookings.service.js';
import {
  BadRequestError,
  ConflictError,
} from '../../src/common/errors/app-error.js';

describe('Worker Assignment & Eligibility Verification', () => {
  const SERVICE_ID = 'svc-clean-01';
  const BOOKING_ID = 'bkg-test-01';
  const WORKER_PROFILE_ID_1 = 'wp-test-01';
  const WORKER_PROFILE_ID_2 = 'wp-test-02';
  const ADMIN_USER_ID = 'usr-admin-01';

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Test 1: Eligible workers can be retrieved with valid Prisma schema fields and ordering
  it('1. retrieves eligible workers using valid schema fields and orders by rating and totalCompletedJobs', async () => {
    const findUniqueBookingSpy = jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
      id: BOOKING_ID,
      scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
      scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
    } as any);

    const findManyWorkerSpy = jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValueOnce([
      {
        id: WORKER_PROFILE_ID_1,
        averageRating: 4.9,
        totalCompletedJobs: 42,
        isAvailable: true,
        user: { fullName: 'Star Worker' },
        assignments: [],
      },
      {
        id: WORKER_PROFILE_ID_2,
        averageRating: 4.7,
        totalCompletedJobs: 15,
        isAvailable: true,
        user: { fullName: 'Skilled Worker' },
        assignments: [{ id: 'asg-conflict-1' }],
      },
    ] as any);

    const result = await listEligibleWorkersForService({
      serviceId: SERVICE_ID,
      bookingId: BOOKING_ID,
    });

    expect(findUniqueBookingSpy).toHaveBeenCalledWith({
      where: { id: BOOKING_ID },
      select: {
        id: true,
        scheduledStartTime: true,
        scheduledEndTime: true,
      },
    });

    expect(findManyWorkerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: {
            status: UserStatus.active,
            deletedAt: null,
          },
          workerServices: {
            some: {
              serviceId: SERVICE_ID,
              isActive: true,
            },
          },
        }),
        orderBy: [
          { averageRating: 'desc' },
          { totalCompletedJobs: 'desc' },
          { id: 'asc' },
        ],
        select: expect.objectContaining({
          id: true,
          averageRating: true,
          totalCompletedJobs: true,
          isAvailable: true,
        }),
      })
    );

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      workerProfileId: WORKER_PROFILE_ID_1,
      fullName: 'Star Worker',
      averageRating: 4.9,
      totalJobsCompleted: 42,
      isAvailable: true,
      hasScheduleConflict: false,
    });
    expect(result[1]).toEqual({
      workerProfileId: WORKER_PROFILE_ID_2,
      fullName: 'Skilled Worker',
      averageRating: 4.7,
      totalJobsCompleted: 15,
      isAvailable: true,
      hasScheduleConflict: true,
    });
  });

  // Test 2: Workers are filtered by approval and active status
  it('2. filters out unapproved or inactive workers on assignment', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_ID }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.pending,
          isVerified: false,
          isAvailable: true,
          user: { id: 'w-u-1', fullName: 'Pending Guy', status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SERVICE_ID, isActive: true }],
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await expect(
      assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
        workerProfileId: WORKER_PROFILE_ID_1,
      })
    ).rejects.toThrow(BadRequestError);
  });

  // Test 3: Workers without the required service qualification are excluded
  it('3. excludes workers lacking active service qualification mapping', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_ID }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { id: 'w-u-1', fullName: 'Electrician Only', status: UserStatus.active, deletedAt: null },
          workerServices: [], // no match for deep cleaning
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await expect(
      assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
        workerProfileId: WORKER_PROFILE_ID_1,
      })
    ).rejects.toThrow(BadRequestError);
  });

  // Test 4: Unavailable workers are excluded
  it('4. excludes workers marked isAvailable = false', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_ID }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: false, // on break / turned off
          user: { id: 'w-u-1', fullName: 'Off-duty Worker', status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SERVICE_ID, isActive: true }],
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await expect(
      assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
        workerProfileId: WORKER_PROFILE_ID_1,
      })
    ).rejects.toThrow(BadRequestError);
  });

  // Test 5: Workers with scheduling conflicts are excluded
  it('5. excludes workers with overlapping active booking assignments', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_ID }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { id: 'w-u-1', fullName: 'Busy Worker', status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SERVICE_ID, isActive: true }],
        }),
      },
      bookingAssignment: {
        findMany: jest.fn<any>().mockResolvedValue([
          {
            id: 'asg-overlap-1',
            status: AssignmentStatus.accepted,
            expiresAt: new Date('2026-12-10T23:59:59.000Z'),
            booking: {
              status: BookingStatus.assigned,
              scheduledStartTime: new Date('2026-12-10T11:00:00.000Z'),
              scheduledEndTime: new Date('2026-12-10T13:00:00.000Z'),
            },
          },
        ]),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await expect(
      assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
        workerProfileId: WORKER_PROFILE_ID_1,
      })
    ).rejects.toThrow(ConflictError);
  });

  // Test 6: Assignment succeeds when an eligible worker exists
  it('6. successfully assigns an eligible worker and creates an assignment offer', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_ID }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          bookingReference: 'HB-20261210-001',
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
        update: jest.fn<any>().mockResolvedValue({ id: BOOKING_ID, status: BookingStatus.assigned }),
        findUniqueOrThrow: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          bookingReference: 'HB-20261210-001',
          customerId: 'cust-user-1',
          customerProfileId: 'cp-1',
          serviceId: SERVICE_ID,
          addressId: 'addr-1',
          status: BookingStatus.assigned,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          pricingModel: PricingModel.fixed,
          basePrice: 500,
          hourlyRate: null,
          unitPrice: null,
          units: null,
          totalAmount: 500,
          addressSnapshot: { addressLine1: '123 Main St', city: 'Chennai', postalCode: '600001' },
          specialInstructions: null,
          rescheduledFromId: null,
          cancellationReason: null,
          cancelledAt: null,
          actualStartTime: null,
          actualEndTime: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { user: { fullName: 'Customer One', email: 'cust@hb.com', phone: '9999999999' } },
          assignments: [
            {
              id: 'asg-created-1',
              workerProfileId: WORKER_PROFILE_ID_1,
              status: AssignmentStatus.offered,
              assignedAt: new Date(),
              respondedAt: null,
              expiresAt: new Date(Date.now() + 30 * 60_000),
              rejectionReason: null,
              workerProfile: {
                id: WORKER_PROFILE_ID_1,
                averageRating: 4.8,
                user: { fullName: 'Eligible Worker', phone: '8888888888' },
              },
            },
          ],
          statusHistories: [],
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { id: 'w-u-1', fullName: 'Eligible Worker', status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SERVICE_ID, isActive: true }],
        }),
      },
      bookingAssignment: {
        findMany: jest.fn<any>().mockResolvedValue([]), // no conflicting assignments
        updateMany: jest.fn<any>().mockResolvedValue({ count: 0 }),
        create: jest.fn<any>().mockResolvedValue({ id: 'asg-created-1' }),
      },
      bookingStatusHistory: {
        create: jest.fn<any>().mockResolvedValue({ id: 'bsh-1' }),
      },
      notification: {
        create: jest.fn<any>().mockResolvedValue({ id: 'notif-1' }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    const result = await assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
      workerProfileId: WORKER_PROFILE_ID_1,
      expiresInMinutes: 45,
    });

    expect(result.status).toBe(BookingStatus.assigned);
    expect(result.assignedWorker?.fullName).toBe('Eligible Worker');
    expect(mockTx.bookingAssignment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bookingId: BOOKING_ID,
        workerProfileId: WORKER_PROFILE_ID_1,
        status: AssignmentStatus.offered,
      }),
    });
  });

  // Test 7: No worker is assigned when no eligible worker exists
  it('7. throws ConflictError when server-side auto-assignment finds no qualified candidate', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockImplementation(async (sql: any) => {
        const text = sql?.strings ? sql.strings.join('') : String(sql);
        if (text.includes('SELECT id FROM bookings')) {
          return [{ id: BOOKING_ID }];
        }
        // lockQualifiedWorkersForService
        return [];
      }),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await expect(
      assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
        // no workerProfileId provided -> triggers auto-match
      })
    ).rejects.toThrow(ConflictError);
  });

  // Test 8: Existing booking concurrency protections still work
  it('8. preserves deterministic global lock ordering (Level 1 booking -> Level 2 worker)', async () => {
    const lockedTables: string[] = [];

    const mockTx = {
      $queryRaw: jest.fn<any>().mockImplementation(async (sql: any) => {
        const text = sql?.strings ? sql.strings.join('') : String(sql);
        if (text.includes('SELECT id FROM bookings')) {
          lockedTables.push('Level 1: bookings');
          return [{ id: BOOKING_ID }];
        }
        if (text.includes('SELECT id FROM worker_profiles')) {
          lockedTables.push('Level 2: worker_profiles');
          return [{ id: WORKER_PROFILE_ID_1 }];
        }
        return [];
      }),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          status: BookingStatus.confirmed,
          bookingReference: 'HB-20261210-002',
          serviceId: SERVICE_ID,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { userId: 'cust-user-1' },
        }),
        update: jest.fn<any>().mockResolvedValue({ id: BOOKING_ID, status: BookingStatus.assigned }),
        findUniqueOrThrow: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          bookingReference: 'HB-20261210-002',
          customerId: 'cust-user-1',
          customerProfileId: 'cp-1',
          serviceId: SERVICE_ID,
          addressId: 'addr-1',
          status: BookingStatus.assigned,
          scheduledDate: new Date('2026-12-10'),
          scheduledStartTime: new Date('2026-12-10T10:00:00.000Z'),
          scheduledEndTime: new Date('2026-12-10T12:00:00.000Z'),
          pricingModel: PricingModel.fixed,
          basePrice: 500,
          hourlyRate: null,
          unitPrice: null,
          units: null,
          totalAmount: 500,
          addressSnapshot: { addressLine1: '123 Main St', city: 'Chennai', postalCode: '600001' },
          specialInstructions: null,
          rescheduledFromId: null,
          cancellationReason: null,
          cancelledAt: null,
          actualStartTime: null,
          actualEndTime: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          service: { id: SERVICE_ID, name: 'Home Deep Cleaning', slug: 'home-deep-cleaning' },
          customerProfile: { user: { fullName: 'Customer One', email: 'cust@hb.com', phone: '9999999999' } },
          assignments: [],
          statusHistories: [],
        }),
      },
      workerProfile: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: WORKER_PROFILE_ID_1,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { id: 'w-u-1', fullName: 'Eligible Worker', status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SERVICE_ID, isActive: true }],
        }),
      },
      bookingAssignment: {
        findMany: jest.fn<any>().mockResolvedValue([]),
        updateMany: jest.fn<any>().mockResolvedValue({ count: 0 }),
        create: jest.fn<any>().mockResolvedValue({ id: 'asg-created-2' }),
      },
      bookingStatusHistory: {
        create: jest.fn<any>().mockResolvedValue({ id: 'bsh-2' }),
      },
      notification: {
        create: jest.fn<any>().mockResolvedValue({ id: 'notif-2' }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

    await assignWorkerToBooking(BOOKING_ID, ADMIN_USER_ID, {
      workerProfileId: WORKER_PROFILE_ID_1,
    });

    expect(lockedTables).toEqual([
      'Level 1: bookings',
      'Level 2: worker_profiles',
    ]);
  });
});
