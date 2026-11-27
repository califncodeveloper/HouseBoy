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

describe('Stage 8.5.4: Service Execution & Completion APIs', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-854';
  const CUST1_UID = 'fb-cust1-854';
  const WORKER1_UID = 'fb-worker1-854';
  const WORKER2_UID = 'fb-worker2-854';
  const PENDING_WORKER_UID = 'fb-pending-worker-854';

  const SVC_UUID = '11111111-1111-4111-8111-111111111854';
  const ADDR_UUID = '22222222-2222-4222-8222-222222222854';
  const BOOKING_UUID = '33333333-3333-4333-8333-333333333854';
  const WORKER1_PROFILE_UUID = '44444444-4444-4444-8444-444444444854';
  const WORKER2_PROFILE_UUID = '55555555-5555-4555-8555-555555555854';

  const futureDate = '2026-12-20';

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
    id: 'user-admin-854',
    firebaseUid: ADMIN_UID,
    email: 'admin854@houseboy.com',
    phone: '+919999998540',
    fullName: 'Admin 854',
    userRoles: [{ id: 'ur-a-854', userId: 'user-admin-854', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockCustomer1 = {
    ...baseUser,
    id: 'user-cust1-854',
    firebaseUid: CUST1_UID,
    email: 'cust1-854@houseboy.com',
    phone: '+919999998541',
    fullName: 'Customer One',
    userRoles: [{ id: 'ur-c1-854', userId: 'user-cust1-854', role: Role.customer }],
    customerProfile: { id: 'cp-1-854', userId: 'user-cust1-854' },
    workerProfile: null,
  };

  const mockWorker1 = {
    ...baseUser,
    id: 'user-worker1-854',
    firebaseUid: WORKER1_UID,
    email: 'worker1-854@houseboy.com',
    phone: '+919999998542',
    fullName: 'Worker One',
    userRoles: [{ id: 'ur-w1-854', userId: 'user-worker1-854', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER1_PROFILE_UUID,
      userId: 'user-worker1-854',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockWorker2 = {
    ...baseUser,
    id: 'user-worker2-854',
    firebaseUid: WORKER2_UID,
    email: 'worker2-854@houseboy.com',
    phone: '+919999998543',
    fullName: 'Worker Two',
    userRoles: [{ id: 'ur-w2-854', userId: 'user-worker2-854', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER2_PROFILE_UUID,
      userId: 'user-worker2-854',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockPendingWorker = {
    ...baseUser,
    id: 'user-pending-854',
    firebaseUid: PENDING_WORKER_UID,
    email: 'pending-854@houseboy.com',
    phone: '+919999998544',
    fullName: 'Pending Worker',
    userRoles: [{ id: 'ur-pw-854', userId: 'user-pending-854', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: '66666666-6666-4666-8666-666666666854',
      userId: 'user-pending-854',
      verificationStatus: WorkerVerificationStatus.pending,
      isVerified: false,
      isAvailable: false,
    },
  };

  function setupAuth() {
    const tokenMap: Record<string, typeof mockAdmin | typeof mockCustomer1 | typeof mockWorker1> = {
      'admin-token': mockAdmin,
      'cust1-token': mockCustomer1,
      'worker1-token': mockWorker1,
      'worker2-token': mockWorker2,
      'pending-worker-token': mockPendingWorker,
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
      bookingReference: 'HB-20261220-854AAA',
      customerProfileId: 'cp-1-854',
      serviceId: SVC_UUID,
      status: BookingStatus.accepted,
      scheduledDate: new Date(`${futureDate}T00:00:00.000Z`),
      scheduledStartTime: new Date(`${futureDate}T04:30:00.000Z`),
      scheduledEndTime: new Date(`${futureDate}T05:30:00.000Z`),
      estimatedDurationMinutes: 60,
      actualStartTime: null,
      actualEndTime: null,
      addressLabel: 'Home',
      recipientName: 'Customer One',
      recipientPhone: '+919999998541',
      addressLine1: '12 Anna Salai',
      addressLine2: null,
      landmark: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600002',
      pricingModel: PricingModel.fixed,
      basePrice: 500,
      taxAmount: 90,
      discountAmount: 0,
      totalAmount: 590,
      currency: 'INR',
      customerInstructions: 'Please ring bell',
      cancellationReason: null,
      cancelledAt: null,
      createdAt: new Date('2026-11-26T08:00:00.000Z'),
      service: { id: SVC_UUID, name: 'Bathroom Deep Clean', slug: 'bathroom-deep-clean' },
      customerProfile: {
        userId: 'user-cust1-854',
        user: {
          fullName: 'Customer One',
          email: 'cust1-854@houseboy.com',
          phone: '+919999998541',
        },
      },
      assignments: [
        {
          id: 'asg-854',
          workerProfileId: WORKER1_PROFILE_UUID,
          status: AssignmentStatus.accepted,
          offeredAt: new Date('2026-11-26T08:05:00.000Z'),
          respondedAt: new Date('2026-11-26T08:10:00.000Z'),
          expiresAt: new Date(Date.now() + 30 * 60_000),
          workerProfile: {
            id: WORKER1_PROFILE_UUID,
            averageRating: 4.9,
            user: { fullName: 'Worker One' },
          },
        },
      ],
      statusHistories: [
        {
          id: 'hist-1',
          fromStatus: null,
          toStatus: BookingStatus.pending,
          changedByUserId: 'user-cust1-854',
          reason: 'Booking created by customer',
          createdAt: new Date('2026-11-26T08:00:00.000Z'),
        },
        {
          id: 'hist-2',
          fromStatus: BookingStatus.assigned,
          toStatus: BookingStatus.accepted,
          changedByUserId: 'user-worker1-854',
          reason: 'Offer accepted by worker',
          createdAt: new Date('2026-11-26T08:10:00.000Z'),
        },
      ],
      ...overrides,
    };
  }

  function mockExecutionTransaction(initialState: {
    status: BookingStatus;
    actualStartTime?: Date | null;
    actualEndTime?: Date | null;
    assignmentStatus?: AssignmentStatus;
    workerAssigned?: boolean;
    workerApproved?: boolean;
  }) {
    let currentStatus = initialState.status;
    let currentStartTime = initialState.actualStartTime ?? null;
    let currentEndTime = initialState.actualEndTime ?? null;
    const historyRows = [...makeBookingRow().statusHistories];

    const txLockSpy = jest.fn(async () => [{ id: BOOKING_UUID }]);
    let txQueue = Promise.resolve();

    jest.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) => {
      const run = txQueue.then(async () => {
        const tx = {
          $queryRaw: txLockSpy,
          booking: {
            findUnique: jest.fn(async () =>
              makeBookingRow({
                status: currentStatus,
                actualStartTime: currentStartTime,
                actualEndTime: currentEndTime,
                assignments:
                  initialState.workerAssigned === false
                    ? []
                    : [
                        {
                          id: 'asg-854',
                          workerProfileId: WORKER1_PROFILE_UUID,
                          status: initialState.assignmentStatus ?? AssignmentStatus.accepted,
                          offeredAt: new Date('2026-11-26T08:05:00.000Z'),
                          respondedAt: new Date('2026-11-26T08:10:00.000Z'),
                          expiresAt: new Date(Date.now() + 30 * 60_000),
                          workerProfile: {
                            id: WORKER1_PROFILE_UUID,
                            averageRating: 4.9,
                            user: { fullName: 'Worker One' },
                          },
                        },
                      ],
              })
            ),
            update: jest.fn(async (args: any) => {
              currentStatus = args.data.status;
              if (args.data.actualStartTime) currentStartTime = args.data.actualStartTime;
              if (args.data.actualEndTime) currentEndTime = args.data.actualEndTime;
              return makeBookingRow({
                status: currentStatus,
                actualStartTime: currentStartTime,
                actualEndTime: currentEndTime,
              });
            }),
            findUniqueOrThrow: jest.fn(async () =>
              makeBookingRow({
                status: currentStatus,
                actualStartTime: currentStartTime,
                actualEndTime: currentEndTime,
                statusHistories: historyRows,
              })
            ),
          },
          workerProfile: {
            findUnique: jest.fn(async () => ({
              id: WORKER1_PROFILE_UUID,
              verificationStatus:
                initialState.workerApproved === false
                  ? WorkerVerificationStatus.suspended
                  : WorkerVerificationStatus.approved,
              isVerified: initialState.workerApproved !== false,
              isAvailable: true,
              user: { status: UserStatus.active, deletedAt: null },
            })),
          },
          bookingStatusHistory: {
            create: jest.fn(async (args: any) => {
              const entry = {
                id: `hist-${historyRows.length + 1}`,
                fromStatus: args.data.fromStatus,
                toStatus: args.data.toStatus,
                changedByUserId: args.data.changedByUserId,
                reason: args.data.reason,
                createdAt: new Date(),
              };
              historyRows.push(entry);
              return entry;
            }),
          },
          notification: {
            create: jest.fn(async () => ({ id: 'notif-1' })),
          },
        };
        return fn(tx);
      });
      txQueue = run.catch(() => undefined);
      return run;
    }) as any);

    return { txLockSpy };
  }

  beforeEach(() => {
    setupAuth();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('allows assigned, active, approved worker to start an accepted booking and records actualStartTime', async () => {
    const { txLockSpy } = mockExecutionTransaction({ status: BookingStatus.accepted });

    const res = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
      .set('Authorization', 'Bearer worker1-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('in_progress');
    expect(res.body.data.actualStartTime).toBeTruthy();
    expect(res.body.data.actualEndTime).toBeNull();
    expect(res.body.data.customer.email).toBeNull();
    expect(
      res.body.data.statusHistory.some(
        (h: any) => h.fromStatus === 'accepted' && h.toStatus === 'in_progress'
      )
    ).toBe(true);
    expect(txLockSpy).toHaveBeenCalledTimes(2); // Booking + WorkerProfile locks
  });

  it('rejects unauthorized worker and unapproved worker from starting service', async () => {
    mockExecutionTransaction({ status: BookingStatus.accepted, workerAssigned: false });

    const otherWorkerRes = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
      .set('Authorization', 'Bearer worker2-token');
    expect(otherWorkerRes.status).toBe(403);
    expect(otherWorkerRes.body.error.code).toBe('WORKER_NOT_ASSIGNED');

    const pendingWorkerRes = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
      .set('Authorization', 'Bearer pending-worker-token');
    expect(pendingWorkerRes.status).toBe(403);
  });

  it('rejects starting cancelled, pending/expired, or completed bookings', async () => {
    for (const badStatus of [
      BookingStatus.cancelled,
      BookingStatus.pending,
      BookingStatus.completed,
    ]) {
      mockExecutionTransaction({ status: badStatus });

      const res = await request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
        .set('Authorization', 'Bearer worker1-token');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    }
  });

  it('allows assigned worker to complete an in_progress booking and records actualEndTime', async () => {
    const startedAt = new Date('2026-12-20T04:35:00.000Z');
    mockExecutionTransaction({
      status: BookingStatus.in_progress,
      actualStartTime: startedAt,
    });

    const res = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-complete`)
      .set('Authorization', 'Bearer worker1-token');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.data.actualStartTime).toBe(startedAt.toISOString());
    expect(res.body.data.actualEndTime).toBeTruthy();
    expect(
      res.body.data.statusHistory.some(
        (h: any) => h.fromStatus === 'in_progress' && h.toStatus === 'completed'
      )
    ).toBe(true);
  });

  it('prevents duplicate completion and completing non-in_progress bookings', async () => {
    mockExecutionTransaction({
      status: BookingStatus.completed,
      actualStartTime: new Date('2026-12-20T04:35:00.000Z'),
      actualEndTime: new Date('2026-12-20T05:30:00.000Z'),
    });

    const dupRes = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-complete`)
      .set('Authorization', 'Bearer worker1-token');
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    mockExecutionTransaction({ status: BookingStatus.accepted });
    const earlyRes = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-complete`)
      .set('Authorization', 'Bearer worker1-token');
    expect(earlyRes.status).toBe(400);
    expect(earlyRes.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('serializes concurrent start requests safely so only one succeeds', async () => {
    mockExecutionTransaction({ status: BookingStatus.accepted });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
        .set('Authorization', 'Bearer worker1-token'),
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
        .set('Authorization', 'Bearer worker1-token'),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 400]);
  });

  it('serializes concurrent completion requests safely so only one succeeds', async () => {
    mockExecutionTransaction({
      status: BookingStatus.in_progress,
      actualStartTime: new Date('2026-12-20T04:35:00.000Z'),
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-complete`)
        .set('Authorization', 'Bearer worker1-token'),
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-complete`)
        .set('Authorization', 'Bearer worker1-token'),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 400]);
  });

  it('exposes service progress and completion timestamps to owning customer and admin', async () => {
    const startedAt = new Date('2026-12-20T04:35:00.000Z');
    const endedAt = new Date('2026-12-20T05:28:00.000Z');

    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(
      makeBookingRow({
        status: BookingStatus.completed,
        actualStartTime: startedAt,
        actualEndTime: endedAt,
      }) as any
    );
    jest.spyOn(prisma.bookingAssignment, 'findMany').mockResolvedValue([] as any);

    const custRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}`)
      .set('Authorization', 'Bearer cust1-token');
    expect(custRes.status).toBe(200);
    expect(custRes.body.data.status).toBe('completed');
    expect(custRes.body.data.actualStartTime).toBe(startedAt.toISOString());
    expect(custRes.body.data.actualEndTime).toBe(endedAt.toISOString());
    expect(custRes.body.data.assignedWorker.fullName).toBe('Worker One');

    const adminRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}`)
      .set('Authorization', 'Bearer admin-token');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.actualStartTime).toBe(startedAt.toISOString());
    expect(adminRes.body.data.actualEndTime).toBe(endedAt.toISOString());
    expect(adminRes.body.data.statusHistory).toHaveLength(2);
  });

  it('continues enforcing SERVICE_PRICING_UNAVAILABLE when pricing is absent', async () => {
    jest.spyOn(prisma, '$transaction').mockImplementation((async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn(async () => [{ id: 'cp-1-854' }]),
        service: {
          findFirst: jest.fn(async () => ({
            id: SVC_UUID,
            slug: 'bathroom-deep-clean',
            name: 'Bathroom Deep Clean',
            estimatedDurationMinutes: 60,
            minimumDurationMinutes: 60,
            pricing: [],
          })),
        },
      };
      return cb(tx);
    }) as any);

    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', 'Bearer cust1-token')
      .send({
        serviceId: SVC_UUID,
        addressId: ADDR_UUID,
        scheduledDate: futureDate,
        scheduledTimeSlot: '10:00',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SERVICE_PRICING_UNAVAILABLE');
  });
});
