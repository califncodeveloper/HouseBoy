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

describe('Customer Booking Module APIs (Stage 8.5)', () => {
  const app = createApp();

  const CUST_1_UID = 'fb-cust-1';
  const CUST_2_UID = 'fb-cust-2';
  const WORKER_UID = 'fb-worker-1';
  const ADMIN_UID = 'fb-admin-1';

  const SVC_UUID = '11111111-1111-4111-8111-111111111111';
  const ADDR_UUID = '22222222-2222-4222-8222-222222222222';
  const BOOKING_UUID = '33333333-3333-4333-8333-333333333333';
  const WORKER_PROFILE_UUID = '44444444-4444-4444-8444-444444444444';

  const futureDate = (() => {
    const d = new Date(Date.now() + 2 * 86_400_000);
    return d.toISOString().slice(0, 10);
  })();

  const mockCustomer1 = {
    id: 'user-cust-1',
    firebaseUid: CUST_1_UID,
    email: 'cust1@example.com',
    phone: '+919999999901',
    fullName: 'Customer One',
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    userRoles: [{ id: 'ur-1', userId: 'user-cust-1', role: Role.customer }],
    customerProfile: { id: 'cp-1', userId: 'user-cust-1' },
    workerProfile: null,
  };

  const mockCustomer2 = {
    ...mockCustomer1,
    id: 'user-cust-2',
    firebaseUid: CUST_2_UID,
    email: 'cust2@example.com',
    fullName: 'Customer Two',
    userRoles: [{ id: 'ur-2', userId: 'user-cust-2', role: Role.customer }],
    customerProfile: { id: 'cp-2', userId: 'user-cust-2' },
  };

  const mockWorker = {
    ...mockCustomer1,
    id: 'user-worker-1',
    firebaseUid: WORKER_UID,
    email: 'worker@example.com',
    fullName: 'Worker One',
    userRoles: [{ id: 'ur-3', userId: 'user-worker-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER_PROFILE_UUID,
      userId: 'user-worker-1',
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
    },
  };

  const mockAdmin = {
    ...mockCustomer1,
    id: 'user-admin-1',
    firebaseUid: ADMIN_UID,
    email: 'admin@example.com',
    fullName: 'Admin User',
    userRoles: [{ id: 'ur-4', userId: 'user-admin-1', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  function setupAuth(tokenMap: Record<string, typeof mockCustomer1 | typeof mockWorker | typeof mockAdmin>) {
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
      bookingReference: `HB-${futureDate.replace(/-/g, '')}-ABC123`,
      customerProfileId: 'cp-1',
      serviceId: SVC_UUID,
      status: BookingStatus.pending,
      scheduledDate: new Date(`${futureDate}T00:00:00.000Z`),
      scheduledStartTime: new Date(`${futureDate}T10:00:00.000Z`),
      scheduledEndTime: new Date(`${futureDate}T12:00:00.000Z`),
      estimatedDurationMinutes: 120,
      addressLabel: 'Home',
      recipientName: 'Customer One',
      recipientPhone: '+919999999901',
      addressLine1: '123 Main Street',
      addressLine2: null,
      landmark: null,
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      pricingModel: PricingModel.fixed,
      basePrice: '1000.00',
      taxAmount: '180.00',
      discountAmount: '0.00',
      totalAmount: '1180.00',
      currency: 'INR',
      customerInstructions: 'Ring bell twice',
      cancellationReason: null,
      cancelledAt: null,
      createdAt: new Date(),
      service: {
        id: SVC_UUID,
        name: 'Deep Home Cleaning',
        slug: 'deep-home-cleaning',
      },
      assignments: [],
      statusHistories: [
        {
          id: 'bsh-1',
          fromStatus: null,
          toStatus: BookingStatus.pending,
          reason: 'Booking created by customer',
          createdAt: new Date(),
        },
      ],
      ...overrides,
    };
  }

  beforeEach(() => {
    setupAuth({
      'tok-cust-1': mockCustomer1,
      'tok-cust-2': mockCustomer2,
      'tok-worker-1': mockWorker as any,
      'tok-admin-1': mockAdmin as any,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Authentication & Authorization Safeguards', () => {
    it('rejects unauthenticated booking creation with 401', async () => {
      const res = await request(app).post('/api/v1/bookings').send({
        serviceId: SVC_UUID,
        addressId: ADDR_UUID,
        scheduledDate: futureDate,
        scheduledTimeSlot: '10:00',
      });
      expect(res.status).toBe(401);
    });

    it('rejects client-submitted arbitrary pricing, status, or customerId fields (400)', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
          totalAmount: 1,
          status: 'confirmed',
          customerProfileId: 'cp-2',
        });
      expect(res.status).toBe(400);
    });

    it('rejects missing required fields with 400 validation error', async () => {
      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({ serviceId: SVC_UUID });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/bookings — Creation & Validation', () => {
    it('creates a fixed-price booking transactionally with server-derived pricing and address snapshot', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            name: 'Deep Home Cleaning',
            estimatedDurationMinutes: 120,
            minimumDurationMinutes: 60,
            pricing: [
              {
                pricingModel: PricingModel.fixed,
                basePrice: '1000.00',
                currency: 'INR',
                taxRatePercent: '18.00',
              },
            ],
          }),
        },
        customerAddress: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: ADDR_UUID,
            customerProfileId: 'cp-1',
            label: 'Home',
            recipientName: 'Customer One',
            recipientPhone: '+919999999901',
            addressLine1: '123 Main Street',
            addressLine2: null,
            landmark: null,
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
            latitude: null,
            longitude: null,
          }),
        },
        booking: {
          findFirst: jest.fn<any>().mockResolvedValue(null),
          create: jest.fn<any>().mockResolvedValue(makeBookingRow()),
        },
        notification: {
          create: jest.fn<any>().mockResolvedValue({ id: 'notif-1' }),
        },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
          customerInstructions: 'Ring bell twice',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalAmount).toBe(1180);
      expect(res.body.data.status).toBe('pending');
      expect(res.body.data.address.addressLine1).toBe('123 Main Street');
      expect(mockTx.booking.create).toHaveBeenCalledTimes(1);
    });

    it('rejects inactive or non-existent service with 404 SERVICE_NOT_FOUND', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1' }]),
        service: { findFirst: jest.fn<any>().mockResolvedValue(null) },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICE_NOT_FOUND');
    });

    it('rejects unpriced (Rate pending) service with 400 SERVICE_PRICING_UNAVAILABLE', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            name: 'Unpriced Service',
            estimatedDurationMinutes: 60,
            minimumDurationMinutes: 60,
            pricing: [],
          }),
        },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SERVICE_PRICING_UNAVAILABLE');
    });

    it('rejects invalid or another customer address with 404 ADDRESS_NOT_FOUND', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            name: 'Deep Home Cleaning',
            estimatedDurationMinutes: 60,
            minimumDurationMinutes: 60,
            pricing: [
              {
                pricingModel: PricingModel.fixed,
                basePrice: '500.00',
                currency: 'INR',
                taxRatePercent: '18.00',
              },
            ],
          }),
        },
        customerAddress: {
          findFirst: jest.fn<any>().mockResolvedValue(null),
        },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    });

    it('rejects duplicate or overlapping booking time slot with 409 BOOKING_TIME_CONFLICT', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-1' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            name: 'Deep Home Cleaning',
            estimatedDurationMinutes: 120,
            minimumDurationMinutes: 60,
            pricing: [
              {
                pricingModel: PricingModel.fixed,
                basePrice: '500.00',
                currency: 'INR',
                taxRatePercent: '18.00',
              },
            ],
          }),
        },
        customerAddress: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: ADDR_UUID,
            customerProfileId: 'cp-1',
            label: 'Home',
            recipientName: 'Customer One',
            recipientPhone: '+919999999901',
            addressLine1: '123 Main Street',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
          }),
        },
        booking: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: BOOKING_UUID,
            bookingReference: 'HB-EXISTING-1',
          }),
        },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('BOOKING_TIME_CONFLICT');
    });
  });

  describe('GET /api/v1/bookings/available-slots', () => {
    it('returns slots and marks conflicting customer booking slots unavailable', async () => {
      const futureDayOfWeek = new Date(`${futureDate}T00:00:00.000Z`).getUTCDay();
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValue({
        id: SVC_UUID,
        slug: 'deep-home-cleaning',
        estimatedDurationMinutes: 60,
        minimumDurationMinutes: 60,
      } as any);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([
        {
          id: WORKER_PROFILE_UUID,
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { status: UserStatus.active, deletedAt: null },
          workerServices: [{ serviceId: SVC_UUID, isActive: true }],
          availabilities: [
            {
              dayOfWeek: futureDayOfWeek,
              startTime: new Date('1970-01-01T08:00:00.000Z'),
              endTime: new Date('1970-01-01T20:00:00.000Z'),
              isActive: true,
            },
          ],
          availabilityExceptions: [],
          assignments: [],
        },
      ] as any);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([
        {
          // 10:00 - 11:00 IST (UTC+05:30) = 04:30 - 05:30 UTC
          scheduledStartTime: new Date(`${futureDate}T04:30:00.000Z`),
          scheduledEndTime: new Date(`${futureDate}T05:30:00.000Z`),
        },
      ] as any);

      const res = await request(app)
        .get(`/api/v1/bookings/available-slots?serviceId=${SVC_UUID}&date=${futureDate}`)
        .set('Authorization', 'Bearer tok-cust-1');

      expect(res.status).toBe(200);
      const slot10 = res.body.data.slots.find((s: any) => s.time === '10:00');
      const slot12 = res.body.data.slots.find((s: any) => s.time === '12:00');
      expect(slot10.available).toBe(false);
      expect(slot12.available).toBe(true);
    });

    it('rejects past date with 400 PAST_DATE_NOT_ALLOWED', async () => {
      const res = await request(app)
        .get(`/api/v1/bookings/available-slots?serviceId=${SVC_UUID}&date=2020-01-01`)
        .set('Authorization', 'Bearer tok-cust-1');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('PAST_DATE_NOT_ALLOWED');
    });
  });

  describe('Cross-Customer Isolation & Cancellation', () => {
    it('rejects cross-customer booking detail access with 403 BOOKING_ACCESS_DENIED', async () => {
      jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(
        makeBookingRow({ customerProfileId: 'cp-1' }) as any
      );

      const res = await request(app)
        .get(`/api/v1/bookings/${BOOKING_UUID}`)
        .set('Authorization', 'Bearer tok-cust-2');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('BOOKING_ACCESS_DENIED');
    });

    it('allows customer to cancel an eligible pending booking', async () => {
      const cancelledRow = makeBookingRow({
        status: BookingStatus.cancelled,
        cancellationReason: 'Plan changed',
        cancelledAt: new Date(),
      });

      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow(),
            assignments: [],
          }),
          update: jest.fn<any>().mockResolvedValue(cancelledRow),
          findUniqueOrThrow: jest.fn<any>().mockResolvedValue(cancelledRow),
        },
        bookingStatusHistory: { create: jest.fn<any>().mockResolvedValue({ id: 'bsh-2' }) },
        notification: { create: jest.fn<any>().mockResolvedValue({ id: 'notif-2' }) },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .patch(`/api/v1/bookings/${BOOKING_UUID}/cancel`)
        .set('Authorization', 'Bearer tok-cust-1')
        .send({ reason: 'Plan changed' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('cancelled');
    });

    it('rejects cancelling an already completed booking with 400 INVALID_STATUS_TRANSITION', async () => {
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow({ status: BookingStatus.completed }),
            assignments: [],
          }),
        },
      };
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .patch(`/api/v1/bookings/${BOOKING_UUID}/cancel`)
        .set('Authorization', 'Bearer tok-cust-1')
        .send({ reason: 'Too late' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('Admin & Worker Role Enforcement', () => {
    it('forbids customer from accessing admin bookings endpoint (403)', async () => {
      const res = await request(app)
        .get('/api/v1/bookings/admin')
        .set('Authorization', 'Bearer tok-cust-1');
      expect(res.status).toBe(403);
    });

    it('allows admin to assign an approved worker to a confirmed booking', async () => {
      const assignedRow = makeBookingRow({
        status: BookingStatus.assigned,
        assignments: [
          {
            status: AssignmentStatus.offered,
            workerProfile: {
              id: WORKER_PROFILE_UUID,
              averageRating: '4.80',
              user: { fullName: 'Worker One' },
            },
          },
        ],
      });

      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: BOOKING_UUID }]),
        booking: {
          findUnique: jest.fn<any>().mockResolvedValue({
            ...makeBookingRow({ status: BookingStatus.confirmed }),
            customerProfile: { userId: 'user-cust-1' },
          }),
          update: jest.fn<any>().mockResolvedValue(assignedRow),
          findUniqueOrThrow: jest.fn<any>().mockResolvedValue(assignedRow),
        },
        workerProfile: {
          findUnique: jest.fn<any>().mockResolvedValue({
            id: WORKER_PROFILE_UUID,
            verificationStatus: WorkerVerificationStatus.approved,
            isVerified: true,
            isAvailable: true,
            user: { id: 'user-worker-1', fullName: 'Worker One', status: UserStatus.active },
            workerServices: [{ id: 'ws-1', serviceId: SVC_UUID, isActive: true }],
          }),
        },
        bookingAssignment: {
          findFirst: jest.fn<any>().mockResolvedValue(null),
          findMany: jest.fn<any>().mockResolvedValue([]),
          updateMany: jest.fn<any>().mockResolvedValue({ count: 0 }),
          create: jest.fn<any>().mockResolvedValue({ id: 'ba-1' }),
        },
        bookingStatusHistory: { create: jest.fn<any>().mockResolvedValue({ id: 'bsh-3' }) },
        notification: { create: jest.fn<any>().mockResolvedValue({ id: 'notif-3' }) },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const res = await request(app)
        .post(`/api/v1/bookings/${BOOKING_UUID}/assign`)
        .set('Authorization', 'Bearer tok-admin-1')
        .send({ workerProfileId: WORKER_PROFILE_UUID });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('assigned');
      expect(res.body.data.assignedWorker.fullName).toBe('Worker One');
    });
  });
});
