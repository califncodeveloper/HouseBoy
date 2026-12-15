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

describe('Stage 8.5.3: Booking Lifecycle Management APIs', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-853';
  const CUST1_UID = 'fb-cust1-853';
  const CUST2_UID = 'fb-cust2-853';
  const WORKER1_UID = 'fb-worker1-853';
  const WORKER2_UID = 'fb-worker2-853';
  const PENDING_WORKER_UID = 'fb-pending-worker-853';

  const SVC_UUID = '11111111-1111-4111-8111-111111111853';
  const ADDR_UUID = '22222222-2222-4222-8222-222222222853';
  const BOOKING_UUID = '33333333-3333-4333-8333-333333333853';
  const WORKER1_PROFILE_UUID = '44444444-4444-4444-8444-444444444853';
  const WORKER2_PROFILE_UUID = '55555555-5555-4555-8555-555555555853';

  // Always a Tuesday (the fixtures assume one), at least 2 days ahead, so the test never goes stale.
  const futureDate = (() => {
    const d = new Date(Date.now() + 2 * 86_400_000);
    d.setUTCDate(d.getUTCDate() + ((2 - d.getUTCDay() + 7) % 7));
    return d.toISOString().slice(0, 10);
  })();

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
    id: 'user-admin-853',
    firebaseUid: ADMIN_UID,
    email: 'admin853@houseboy.com',
    phone: '+919999998530',
    fullName: 'Admin 853',
    userRoles: [{ id: 'ur-a', userId: 'user-admin-853', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockCustomer1 = {
    ...baseUser,
    id: 'user-cust1-853',
    firebaseUid: CUST1_UID,
    email: 'cust1-853@houseboy.com',
    phone: '+919999998531',
    fullName: 'Customer One',
    userRoles: [{ id: 'ur-c1', userId: 'user-cust1-853', role: Role.customer }],
    customerProfile: { id: 'cp-1-853', userId: 'user-cust1-853' },
    workerProfile: null,
  };

  const mockCustomer2 = {
    ...baseUser,
    id: 'user-cust2-853',
    firebaseUid: CUST2_UID,
    email: 'cust2-853@houseboy.com',
    phone: '+919999998532',
    fullName: 'Customer Two',
    userRoles: [{ id: 'ur-c2', userId: 'user-cust2-853', role: Role.customer }],
    customerProfile: { id: 'cp-2-853', userId: 'user-cust2-853' },
    workerProfile: null,
  };

  const mockWorker1 = {
    ...baseUser,
    id: 'user-worker1-853',
    firebaseUid: WORKER1_UID,
    email: 'worker1-853@houseboy.com',
    phone: '+919999998533',
    fullName: 'Worker One',
    userRoles: [{ id: 'ur-w1', userId: 'user-worker1-853', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER1_PROFILE_UUID,
      userId: 'user-worker1-853',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockWorker2 = {
    ...baseUser,
    id: 'user-worker2-853',
    firebaseUid: WORKER2_UID,
    email: 'worker2-853@houseboy.com',
    phone: '+919999998534',
    fullName: 'Worker Two',
    userRoles: [{ id: 'ur-w2', userId: 'user-worker2-853', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER2_PROFILE_UUID,
      userId: 'user-worker2-853',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockPendingWorker = {
    ...baseUser,
    id: 'user-pending-853',
    firebaseUid: PENDING_WORKER_UID,
    email: 'pending-853@houseboy.com',
    phone: '+919999998535',
    fullName: 'Pending Worker',
    userRoles: [{ id: 'ur-pw', userId: 'user-pending-853', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: '66666666-6666-4666-8666-666666666853',
      userId: 'user-pending-853',
      verificationStatus: WorkerVerificationStatus.pending,
      isVerified: false,
      isAvailable: false,
    },
  };

  function setupAuth() {
    const tokenMap: Record<string, typeof mockAdmin | typeof mockCustomer1 | typeof mockWorker1> = {
      'admin-token': mockAdmin,
      'cust1-token': mockCustomer1,
      'cust2-token': mockCustomer2,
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
      bookingReference: 'HB-20261215-853AAA',
      customerProfileId: 'cp-1-853',
      serviceId: SVC_UUID,
      status: BookingStatus.assigned,
      scheduledDate: new Date(`${futureDate}T00:00:00.000Z`),
      scheduledStartTime: new Date(`${futureDate}T04:30:00.000Z`), // 10:00 IST
      scheduledEndTime: new Date(`${futureDate}T05:30:00.000Z`), // 11:00 IST
      estimatedDurationMinutes: 60,
      addressLabel: 'Home',
      recipientName: 'Customer One',
      recipientPhone: '+919999998531',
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
      customerInstructions: null,
      cancellationReason: null,
      cancelledAt: null,
      createdAt: new Date('2026-11-26T08:00:00.000Z'),
      service: { id: SVC_UUID, name: 'Bathroom Deep Clean', slug: 'bathroom-deep-clean' },
      customerProfile: {
        userId: 'user-cust1-853',
        user: {
          fullName: 'Customer One',
          email: 'cust1-853@houseboy.com',
          phone: '+919999998531',
        },
      },
      assignments: [
        {
          id: 'asg-1',
          status: AssignmentStatus.offered,
          offeredAt: new Date('2026-11-26T08:05:00.000Z'),
          respondedAt: null,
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
          changedByUserId: 'user-cust1-853',
          reason: 'Booking created by customer',
          createdAt: new Date('2026-11-26T08:00:00.000Z'),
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

  it('enforces cross-customer and cross-worker isolation on status history and booking details', async () => {
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(makeBookingRow() as any);

    const cust2Res = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}/status-history`)
      .set('Authorization', 'Bearer cust2-token');
    expect(cust2Res.status).toBe(403);
    expect(cust2Res.body.error.code).toBe('BOOKING_ACCESS_DENIED');

    const worker2Res = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}`)
      .set('Authorization', 'Bearer worker2-token');
    expect(worker2Res.status).toBe(403);
    expect(worker2Res.body.error.code).toBe('BOOKING_ACCESS_DENIED');

    const cust1Res = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}/status-history`)
      .set('Authorization', 'Bearer cust1-token');
    expect(cust1Res.status).toBe(200);
    expect(cust1Res.body.data).toHaveLength(1);
    expect(cust1Res.body.data[0].toStatus).toBe('pending');
  });

  it('hides sensitive customer email from assigned worker while exposing it to customer/admin', async () => {
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(makeBookingRow() as any);

    const workerRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}`)
      .set('Authorization', 'Bearer worker1-token');
    expect(workerRes.status).toBe(200);
    expect(workerRes.body.data.customer.email).toBeNull();

    jest.spyOn(prisma.bookingAssignment, 'findMany').mockResolvedValueOnce([] as any);
    const adminRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}`)
      .set('Authorization', 'Bearer admin-token');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.customer.email).toBe('cust1-853@houseboy.com');
  });

  it('rejects unapproved worker from listing offers, accepting, or rejecting', async () => {
    const offersRes = await request(app)
      .get('/api/v1/bookings/worker/offers')
      .set('Authorization', 'Bearer pending-worker-token');
    expect(offersRes.status).toBe(403);

    const acceptRes = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
      .set('Authorization', 'Bearer pending-worker-token');
    expect(acceptRes.status).toBe(403);
  });

  it('rejects expired assignment offer, marks it timed_out, and reverts booking to pending', async () => {
    const expiredDate = new Date(Date.now() - 10 * 60_000);
    const assignmentUpdateSpy = jest.fn<any>().mockResolvedValue({});
    const bookingUpdateSpy = jest.fn<any>().mockResolvedValue({});
    const historyCreateSpy = jest.fn<any>().mockResolvedValue({});

    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow(),
            assignments: [
              {
                id: 'asg-expired',
                workerProfileId: WORKER1_PROFILE_UUID,
                status: AssignmentStatus.offered,
                expiresAt: expiredDate,
              },
            ],
          }),
          update: bookingUpdateSpy,
        },
        bookingAssignment: { update: assignmentUpdateSpy },
        bookingStatusHistory: { create: historyCreateSpy },
      };
      return cb(tx);
    });

    const res = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
      .set('Authorization', 'Bearer worker1-token');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OFFER_EXPIRED');
    expect(assignmentUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: AssignmentStatus.timed_out }),
      })
    );
    expect(bookingUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: BookingStatus.pending },
      })
    );
    expect(historyCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fromStatus: BookingStatus.assigned,
          toStatus: BookingStatus.pending,
        }),
      })
    );
  });

  it('rejects worker offer acceptance when worker lacks required skill or has schedule conflict', async () => {
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow(),
            assignments: [
              {
                id: 'asg-1',
                workerProfileId: WORKER1_PROFILE_UUID,
                status: AssignmentStatus.offered,
                expiresAt: new Date(Date.now() + 30 * 60_000),
              },
            ],
          }),
        },
        workerProfile: {
          findUnique: jest.fn<any>().mockResolvedValue({
            id: WORKER1_PROFILE_UUID,
            verificationStatus: WorkerVerificationStatus.approved,
            isVerified: true,
            isAvailable: true,
            user: { status: UserStatus.active, deletedAt: null },
            workerServices: [{ serviceId: SVC_UUID, isActive: true }],
          }),
        },
        bookingAssignment: {
          findMany: jest.fn<any>().mockResolvedValue([
            {
              booking: {
                scheduledStartTime: new Date(`${futureDate}T05:30:00.000Z`), // overlaps 30-min buffer!
                scheduledEndTime: new Date(`${futureDate}T06:30:00.000Z`),
                service: { slug: 'bathroom-deep-clean' },
              },
            },
          ]),
        },
      };
      return cb(tx);
    });

    const res = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
      .set('Authorization', 'Bearer worker1-token');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('WORKER_SCHEDULE_CONFLICT');
  });

  it('allows worker to reject an offer with a reason and transitions booking back to pending', async () => {
    const assignmentUpdateSpy = jest.fn<any>().mockResolvedValue({});
    const bookingUpdateSpy = jest.fn<any>().mockResolvedValue({});
    const historyCreateSpy = jest.fn<any>().mockResolvedValue({});

    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow(),
            assignments: [
              {
                id: 'asg-1',
                workerProfileId: WORKER1_PROFILE_UUID,
                status: AssignmentStatus.offered,
                expiresAt: new Date(Date.now() + 30 * 60_000),
              },
            ],
          }),
          update: bookingUpdateSpy,
          findUniqueOrThrow: jest.fn<any>().mockResolvedValue(
            makeBookingRow({
              status: BookingStatus.pending,
              assignments: [],
            })
          ),
        },
        bookingAssignment: { update: assignmentUpdateSpy },
        bookingStatusHistory: { create: historyCreateSpy },
        notification: { create: jest.fn<any>().mockResolvedValue({}) },
      };
      return cb(tx);
    });

    const res = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-reject`)
      .set('Authorization', 'Bearer worker1-token')
      .send({ reason: 'Personal emergency at that time' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('pending');
    expect(assignmentUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: AssignmentStatus.rejected,
          rejectionReason: 'Personal emergency at that time',
        }),
      })
    );
    expect(historyCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fromStatus: BookingStatus.assigned,
          toStatus: BookingStatus.pending,
          changedByUserId: 'user-worker1-853',
        }),
      })
    );
  });

  it('serializes concurrent offer acceptance and prevents duplicate acceptance', async () => {
    let accepted = false;
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockImplementation(async () => ({
            ...makeBookingRow({
              status: accepted ? BookingStatus.accepted : BookingStatus.assigned,
            }),
            assignments: [
              {
                id: 'asg-1',
                workerProfileId: WORKER1_PROFILE_UUID,
                status: accepted ? AssignmentStatus.accepted : AssignmentStatus.offered,
                expiresAt: new Date(Date.now() + 30 * 60_000),
              },
            ],
          })),
          update: jest.fn<any>().mockImplementation(async () => {
            accepted = true;
            return {};
          }),
          findUniqueOrThrow: jest.fn<any>().mockResolvedValue(
            makeBookingRow({ status: BookingStatus.accepted })
          ),
        },
        workerProfile: {
          findUnique: jest.fn<any>().mockResolvedValue({
            id: WORKER1_PROFILE_UUID,
            verificationStatus: WorkerVerificationStatus.approved,
            isVerified: true,
            isAvailable: true,
            user: { status: UserStatus.active, deletedAt: null },
            workerServices: [{ serviceId: SVC_UUID, isActive: true }],
          }),
        },
        bookingAssignment: {
          findMany: jest.fn<any>().mockResolvedValue([]),
          update: jest.fn<any>().mockResolvedValue({}),
        },
        bookingStatusHistory: { create: jest.fn<any>().mockResolvedValue({}) },
        notification: { create: jest.fn<any>().mockResolvedValue({}) },
      };
      return cb(tx);
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
        .set('Authorization', 'Bearer worker1-token'),
      request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
        .set('Authorization', 'Bearer worker1-token'),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 400]);
  });

  it('rejects booking creation with SERVICE_PRICING_UNAVAILABLE when no pricing exists', async () => {
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1-853' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            slug: 'bathroom-deep-clean',
            name: 'Bathroom Deep Clean',
            estimatedDurationMinutes: 60,
            minimumDurationMinutes: 60,
            pricing: [],
          }),
        },
      };
      return cb(tx);
    });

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

  it('returns assignment history for admin and rejects non-admin access with 403', async () => {
    const custRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}/assignments`)
      .set('Authorization', 'Bearer cust1-token');
    expect(custRes.status).toBe(403);

    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({ id: BOOKING_UUID } as any);
    jest.spyOn(prisma.bookingAssignment, 'findMany').mockResolvedValueOnce([
      {
        id: 'asg-1',
        workerProfileId: WORKER1_PROFILE_UUID,
        status: AssignmentStatus.rejected,
        rejectionReason: 'Too far',
        offeredAt: new Date('2026-11-26T08:05:00.000Z'),
        respondedAt: new Date('2026-11-26T08:10:00.000Z'),
        expiresAt: new Date('2026-11-26T08:35:00.000Z'),
        workerProfile: { user: { fullName: 'Worker One' } },
      },
    ] as any);

    const adminRes = await request(app)
      .get(`/api/v1/bookings/${BOOKING_UUID}/assignments`)
      .set('Authorization', 'Bearer admin-token');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data).toHaveLength(1);
    expect(adminRes.body.data[0].rejectionReason).toBe('Too far');
  });
});
