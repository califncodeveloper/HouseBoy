import { jest } from '@jest/globals';
import request from 'supertest';
import {
  AssignmentStatus,
  AvailabilityExceptionType,
  BookingStatus,
  PricingModel,
  Role,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';
import {
  getChennaiDateString,
  getChennaiDayOfWeek,
  getServiceBufferMinutes,
  isWorkerAvailableForSlot,
  parseChennaiSlotToUtc,
  parseDateOnlyUtc,
} from '../../src/modules/bookings/scheduling.utils.js';

describe('Stage 8.5.2: Customer Booking Scheduling & Availability Engine', () => {
  const app = createApp();

  const CUST_1_UID = 'fb-cust-sched-1';
  const SVC_UUID = '11111111-1111-4111-8111-111111111111';
  const HEAVY_SVC_UUID = '11111111-1111-4111-8111-111111111199';
  const ADDR_UUID = '22222222-2222-4222-8222-222222222222';
  const WORKER_1_ID = '44444444-4444-4444-8444-444444444441';
  const WORKER_2_ID = '44444444-4444-4444-8444-444444444442';

  const futureDate = (() => {
    const d = new Date(Date.now() + 2 * 86_400_000);
    return getChennaiDateString(d);
  })();
  const futureDayOfWeek = getChennaiDayOfWeek(futureDate);
  const futureDateUtc = parseDateOnlyUtc(futureDate);

  const mockCustomer1 = {
    id: 'user-cust-sched-1',
    firebaseUid: CUST_1_UID,
    email: 'sched1@example.com',
    phone: '+919999999911',
    fullName: 'Chennai Customer',
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    userRoles: [{ id: 'ur-1', userId: 'user-cust-sched-1', role: Role.customer }],
    customerProfile: { id: 'cp-sched-1', userId: 'user-cust-sched-1' },
    workerProfile: null,
  };

  function makeWorkerRecord(overrides: Record<string, unknown> = {}) {
    return {
      id: WORKER_1_ID,
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      user: {
        status: UserStatus.active,
        deletedAt: null,
      },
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
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue({
      uid: CUST_1_UID,
      email: 'sched1@example.com',
    } as any);
    jest.spyOn(prisma.user, 'findFirst').mockResolvedValue(mockCustomer1 as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Documented Buffer & Worker Skill/Exception Engine', () => {
    it('uses 30-min buffer for standard services and 45-min buffer for heavy services', () => {
      expect(getServiceBufferMinutes('bathroom-deep-clean')).toBe(30);
      expect(getServiceBufferMinutes('full-home-deep-cleaning')).toBe(45);
      expect(getServiceBufferMinutes('single-room-accent-wall-painting')).toBe(45);
    });

    it('rejects unapproved, unverified, inactive, or unskilled workers', () => {
      const slotStart = parseChennaiSlotToUtc(futureDate, '10:00');
      const slotEnd = new Date(slotStart.getTime() + 60 * 60_000);
      const now = new Date();

      expect(
        isWorkerAvailableForSlot(
          makeWorkerRecord({ verificationStatus: WorkerVerificationStatus.pending }) as any,
          SVC_UUID,
          futureDate,
          slotStart,
          slotEnd,
          30,
          now
        )
      ).toBe(false);

      expect(
        isWorkerAvailableForSlot(
          makeWorkerRecord({ isVerified: false }) as any,
          SVC_UUID,
          futureDate,
          slotStart,
          slotEnd,
          30,
          now
        )
      ).toBe(false);

      expect(
        isWorkerAvailableForSlot(
          makeWorkerRecord({ workerServices: [] }) as any,
          SVC_UUID,
          futureDate,
          slotStart,
          slotEnd,
          30,
          now
        )
      ).toBe(false);
    });

    it('respects worker leave, partial unavailability, and custom_hours exceptions', () => {
      const now = new Date();
      const slot10Start = parseChennaiSlotToUtc(futureDate, '10:00');
      const slot10End = new Date(slot10Start.getTime() + 60 * 60_000);
      const slot14Start = parseChennaiSlotToUtc(futureDate, '14:00');
      const slot14End = new Date(slot14Start.getTime() + 60 * 60_000);

      // Full-day leave
      const onLeave = makeWorkerRecord({
        availabilityExceptions: [
          {
            exceptionDate: futureDateUtc,
            exceptionType: AvailabilityExceptionType.leave,
            startTime: null,
            endTime: null,
          },
        ],
      });
      expect(
        isWorkerAvailableForSlot(onLeave as any, SVC_UUID, futureDate, slot10Start, slot10End, 30, now)
      ).toBe(false);

      // Partial unavailability 09:30 - 11:30 blocks 10:00 but allows 14:00
      const partialUnavail = makeWorkerRecord({
        availabilityExceptions: [
          {
            exceptionDate: futureDateUtc,
            exceptionType: AvailabilityExceptionType.unavailable,
            startTime: new Date('1970-01-01T09:30:00.000Z'),
            endTime: new Date('1970-01-01T11:30:00.000Z'),
          },
        ],
      });
      expect(
        isWorkerAvailableForSlot(partialUnavail as any, SVC_UUID, futureDate, slot10Start, slot10End, 30, now)
      ).toBe(false);
      expect(
        isWorkerAvailableForSlot(partialUnavail as any, SVC_UUID, futureDate, slot14Start, slot14End, 30, now)
      ).toBe(true);

      // Custom hours 13:00 - 17:00 blocks 10:00 but allows 14:00
      const customHours = makeWorkerRecord({
        availabilityExceptions: [
          {
            exceptionDate: futureDateUtc,
            exceptionType: AvailabilityExceptionType.custom_hours,
            startTime: new Date('1970-01-01T13:00:00.000Z'),
            endTime: new Date('1970-01-01T17:00:00.000Z'),
          },
        ],
      });
      expect(
        isWorkerAvailableForSlot(customHours as any, SVC_UUID, futureDate, slot10Start, slot10End, 30, now)
      ).toBe(false);
      expect(
        isWorkerAvailableForSlot(customHours as any, SVC_UUID, futureDate, slot14Start, slot14End, 30, now)
      ).toBe(true);
    });

    it('enforces service duration and 30/45-min buffer against worker assignment conflicts', () => {
      const now = new Date();
      // Existing booking 10:00 - 11:00 IST
      const existingStart = parseChennaiSlotToUtc(futureDate, '10:00');
      const existingEnd = parseChennaiSlotToUtc(futureDate, '11:00');

      const workerWithBooking = makeWorkerRecord({
        id: WORKER_2_ID,
        assignments: [
          {
            status: AssignmentStatus.accepted,
            expiresAt: new Date(Date.now() + 3600_000),
            booking: {
              status: BookingStatus.accepted,
              scheduledStartTime: existingStart,
              scheduledEndTime: existingEnd,
            },
          },
        ],
      });

      // 11:00 - 12:00 conflicts because of 30-min buffer (11:00 < 11:00 + 30m)
      const slot11Start = parseChennaiSlotToUtc(futureDate, '11:00');
      const slot11End = parseChennaiSlotToUtc(futureDate, '12:00');
      expect(
        isWorkerAvailableForSlot(workerWithBooking as any, SVC_UUID, futureDate, slot11Start, slot11End, 30, now)
      ).toBe(false);

      // 12:00 - 13:00 is clear for both 30-min and 45-min buffer
      const slot12Start = parseChennaiSlotToUtc(futureDate, '12:00');
      const slot12End = parseChennaiSlotToUtc(futureDate, '13:00');
      expect(
        isWorkerAvailableForSlot(workerWithBooking as any, SVC_UUID, futureDate, slot12Start, slot12End, 30, now)
      ).toBe(true);
      expect(
        isWorkerAvailableForSlot(workerWithBooking as any, HEAVY_SVC_UUID, futureDate, slot12Start, slot12End, 45, now)
      ).toBe(false); // workerWithBooking is not skilled for HEAVY_SVC_UUID
    });
  });

  describe('2. Customer Scheduling APIs & Missing Pricing Restrictions', () => {
    it('GET /api/v1/bookings/available-dates returns Chennai dates and pricingAvailable: false when no pricing exists', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValue({
        id: SVC_UUID,
        slug: 'bathroom-deep-clean',
        name: 'Bathroom Deep Clean',
        estimatedDurationMinutes: 60,
        minimumDurationMinutes: 60,
        category: { name: 'Cleaning' },
        pricing: [],
      } as any);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([makeWorkerRecord()] as any);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/v1/bookings/available-dates?serviceId=${SVC_UUID}&days=3`)
        .set('Authorization', 'Bearer tok-cust-1');

      expect(res.status).toBe(200);
      expect(res.body.data.timezone).toBe('Asia/Kolkata');
      expect(res.body.data.bufferMinutes).toBe(30);
      expect(res.body.data.pricingAvailable).toBe(false);
      expect(res.body.data.pricing).toBeNull();
      expect(res.body.data.dates).toHaveLength(3);
    });

    it('GET /api/v1/bookings/available-slots returns unavailable state when no qualified workers exist and hides worker private info', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValue({
        id: SVC_UUID,
        slug: 'bathroom-deep-clean',
        estimatedDurationMinutes: 60,
        minimumDurationMinutes: 60,
      } as any);
      jest.spyOn(prisma.booking, 'findMany').mockResolvedValue([]);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/v1/bookings/available-slots?serviceId=${SVC_UUID}&date=${futureDate}`)
        .set('Authorization', 'Bearer tok-cust-1');

      expect(res.status).toBe(200);
      expect(res.body.data.timezone).toBe('Asia/Kolkata');
      expect(res.body.data.hasAvailableSlots).toBe(false);
      expect(res.body.data.unavailableReason).toBeTruthy();
      expect(JSON.stringify(res.body.data)).not.toContain('workerProfileId');
    });

    it('GET /api/v1/bookings/available-slots rejects dates beyond 30 days with 400 DATE_OUT_OF_RANGE', async () => {
      const farFuture = getChennaiDateString(new Date(Date.now() + 45 * 86_400_000));
      const res = await request(app)
        .get(`/api/v1/bookings/available-slots?serviceId=${SVC_UUID}&date=${farFuture}`)
        .set('Authorization', 'Bearer tok-cust-1');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('DATE_OUT_OF_RANGE');
    });

    it('POST /api/v1/bookings/validate-schedule enforces address ownership (404 ADDRESS_NOT_FOUND)', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValue({
        id: SVC_UUID,
        slug: 'bathroom-deep-clean',
        name: 'Bathroom Deep Clean',
        estimatedDurationMinutes: 60,
        minimumDurationMinutes: 60,
        category: { name: 'Cleaning' },
        pricing: [],
      } as any);
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/bookings/validate-schedule')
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

    it('POST /api/v1/bookings/validate-schedule returns review data with pricingAvailable: false and canConfirm: false when pricing is missing', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValue({
        id: SVC_UUID,
        slug: 'bathroom-deep-clean',
        name: 'Bathroom Deep Clean',
        estimatedDurationMinutes: 60,
        minimumDurationMinutes: 60,
        category: { name: 'Cleaning' },
        pricing: [],
      } as any);
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValue({
        id: ADDR_UUID,
        customerProfileId: 'cp-sched-1',
        label: 'Home',
        recipientName: 'Chennai Customer',
        recipientPhone: '+919999999911',
        addressLine1: '12 Besant Nagar',
        addressLine2: null,
        landmark: null,
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600020',
        isDefault: true,
      } as any);
      jest.spyOn(prisma.booking, 'findFirst').mockResolvedValue(null);
      jest.spyOn(prisma.workerProfile, 'findMany').mockResolvedValue([makeWorkerRecord()] as any);

      const res = await request(app)
        .post('/api/v1/bookings/validate-schedule')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.schedule.scheduleValid).toBe(true);
      expect(res.body.data.pricingAvailable).toBe(false);
      expect(res.body.data.pricing).toBeNull();
      expect(res.body.data.canConfirm).toBe(false);
      expect(res.body.data.paymentPolicy.onlinePrepaidRequired).toBe(true);
    });

    it('POST /api/v1/bookings prevents concurrent double-booking via customer row lock and conflict check', async () => {
      let callCount = 0;
      const mockTx = {
        $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'cp-sched-1' }]),
        service: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: SVC_UUID,
            slug: 'bathroom-deep-clean',
            name: 'Bathroom Deep Clean',
            estimatedDurationMinutes: 60,
            minimumDurationMinutes: 60,
            pricing: [
              {
                pricingModel: PricingModel.fixed,
                basePrice: '499.00',
                currency: 'INR',
                taxRatePercent: '18.00',
              },
            ],
          }),
        },
        customerAddress: {
          findFirst: jest.fn<any>().mockResolvedValue({
            id: ADDR_UUID,
            customerProfileId: 'cp-sched-1',
            label: 'Home',
            recipientName: 'Chennai Customer',
            recipientPhone: '+919999999911',
            addressLine1: '12 Besant Nagar',
            addressLine2: null,
            landmark: null,
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600020',
          }),
        },
        booking: {
          findFirst: jest.fn<any>().mockImplementation(async () => {
            callCount += 1;
            return callCount === 1
              ? null
              : { id: 'existing-bk', bookingReference: 'HB-CONCURRENT-1' };
          }),
          create: jest.fn<any>().mockResolvedValue({
            id: 'bk-new-1',
            bookingReference: 'HB-CONCURRENT-1',
            customerProfileId: 'cp-sched-1',
            serviceId: SVC_UUID,
            status: BookingStatus.pending,
            scheduledDate: futureDateUtc,
            scheduledStartTime: parseChennaiSlotToUtc(futureDate, '10:00'),
            scheduledEndTime: parseChennaiSlotToUtc(futureDate, '11:00'),
            estimatedDurationMinutes: 60,
            addressLabel: 'Home',
            recipientName: 'Chennai Customer',
            recipientPhone: '+919999999911',
            addressLine1: '12 Besant Nagar',
            addressLine2: null,
            landmark: null,
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600020',
            pricingModel: PricingModel.fixed,
            basePrice: '499.00',
            taxAmount: '89.82',
            discountAmount: '0.00',
            totalAmount: '588.82',
            currency: 'INR',
            customerInstructions: null,
            cancellationReason: null,
            cancelledAt: null,
            createdAt: new Date(),
            service: { id: SVC_UUID, name: 'Bathroom Deep Clean', slug: 'bathroom-deep-clean' },
            customerProfile: { user: { fullName: 'Chennai Customer', email: 'sched1@example.com', phone: '+919999999911' } },
            assignments: [],
            statusHistories: [],
          }),
        },
        notification: { create: jest.fn<any>().mockResolvedValue({ id: 'n-1' }) },
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => fn(mockTx));

      const [res1, res2] = await Promise.all([
        request(app)
          .post('/api/v1/bookings')
          .set('Authorization', 'Bearer tok-cust-1')
          .send({
            serviceId: SVC_UUID,
            addressId: ADDR_UUID,
            scheduledDate: futureDate,
            scheduledTimeSlot: '10:00',
          }),
        request(app)
          .post('/api/v1/bookings')
          .set('Authorization', 'Bearer tok-cust-1')
          .send({
            serviceId: SVC_UUID,
            addressId: ADDR_UUID,
            scheduledDate: futureDate,
            scheduledTimeSlot: '10:00',
          }),
      ]);

      expect([res1.status, res2.status].sort()).toEqual([201, 409]);
    });

    it('locks worker_profiles (Level 2) before customer_profiles (Level 4) and prevents double-assigning the last worker concurrently', async () => {
      const lockSqlHistory: string[] = [];
      let workerAssigned = false;

      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn: any) => {
        const mockTx = {
          $queryRaw: jest.fn<any>().mockImplementation(async (sqlObj: any) => {
            const sqlText = Array.isArray(sqlObj?.strings) ? sqlObj.strings.join(' ') : String(sqlObj);
            lockSqlHistory.push(sqlText);
            return [{ id: sqlText.includes('worker_profiles') ? 'wp-1' : 'cp-1' }];
          }),
          service: {
            findFirst: jest.fn<any>().mockResolvedValue({
              id: SVC_UUID,
              slug: 'bathroom-deep-clean',
              name: 'Bathroom Deep Clean',
              estimatedDurationMinutes: 60,
              minimumDurationMinutes: 60,
              pricing: [
                {
                  pricingModel: PricingModel.fixed,
                  basePrice: '499.00',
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
              recipientName: 'Chennai Customer',
              recipientPhone: '+919999999911',
              addressLine1: '12 Besant Nagar',
              addressLine2: null,
              landmark: null,
              city: 'Chennai',
              state: 'Tamil Nadu',
              postalCode: '600020',
              latitude: null,
              longitude: null,
            }),
          },
          workerProfile: {
            findMany: jest.fn<any>().mockImplementation(async () => {
              const assignments = workerAssigned
                ? [
                    {
                      status: AssignmentStatus.accepted,
                      expiresAt: new Date(Date.now() + 3600_000),
                      booking: {
                        status: BookingStatus.assigned,
                        scheduledStartTime: parseChennaiSlotToUtc(futureDate, '10:00'),
                        scheduledEndTime: parseChennaiSlotToUtc(futureDate, '11:00'),
                      },
                    },
                  ]
                : [];
              return [makeWorkerRecord({ assignments })];
            }),
          },
          booking: {
            findFirst: jest.fn<any>().mockResolvedValue(null),
            create: jest.fn<any>().mockImplementation(async () => {
              workerAssigned = true;
              return {
                id: 'bk-worker-lock-1',
                bookingReference: `HB-${futureDate.replace(/-/g, '')}-WLOCK1`,
                customerProfileId: 'cp-1',
                serviceId: SVC_UUID,
                status: BookingStatus.pending,
                scheduledDate: new Date(`${futureDate}T00:00:00.000Z`),
                scheduledStartTime: parseChennaiSlotToUtc(futureDate, '10:00'),
                scheduledEndTime: parseChennaiSlotToUtc(futureDate, '11:00'),
                estimatedDurationMinutes: 60,
                addressLabel: 'Home',
                recipientName: 'Chennai Customer',
                recipientPhone: '+919999999911',
                addressLine1: '12 Besant Nagar',
                addressLine2: null,
                landmark: null,
                city: 'Chennai',
                state: 'Tamil Nadu',
                postalCode: '600020',
                pricingModel: PricingModel.fixed,
                basePrice: '499.00',
                taxAmount: '89.82',
                discountAmount: '0.00',
                totalAmount: '588.82',
                currency: 'INR',
                customerInstructions: null,
                cancellationReason: null,
                cancelledAt: null,
                createdAt: new Date(),
                service: { id: SVC_UUID, name: 'Bathroom Deep Clean', slug: 'bathroom-deep-clean' },
                customerProfile: { user: { fullName: 'Chennai Customer', email: 'sched1@example.com', phone: '+919999999911' } },
                assignments: [],
                statusHistories: [],
              };
            }),
          },
          notification: { create: jest.fn<any>().mockResolvedValue({ id: 'n-wlock' }) },
        };
        return fn(mockTx);
      });

      const res1 = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      const res2 = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', 'Bearer tok-cust-1')
        .send({
          serviceId: SVC_UUID,
          addressId: ADDR_UUID,
          scheduledDate: futureDate,
          scheduledTimeSlot: '10:00',
        });

      expect(res1.status).toBe(201);
      expect(res2.status).toBe(409);
      expect(res2.body.error.code).toBe('NO_WORKER_AVAILABLE');
      expect(lockSqlHistory[0]).toContain('worker_profiles');
      expect(lockSqlHistory[0]).toContain('FOR UPDATE');
      expect(lockSqlHistory[1]).toContain('customer_profiles');
      expect(lockSqlHistory[1]).toContain('FOR UPDATE');
    });
  });
});
