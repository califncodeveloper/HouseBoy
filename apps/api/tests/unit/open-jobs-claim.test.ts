import { jest } from '@jest/globals';
import {
  AssignmentStatus,
  BookingStatus,
  PricingModel,
  UserStatus,
  WorkerVerificationStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../src/config/database.js';
import { claimOpenJob } from '../../src/modules/bookings/bookings.service.js';

const BOOKING_ID = 'bk-open-1';
const future = new Date(Date.now() + 24 * 3600_000);

function makeBookingRow() {
  return {
    id: BOOKING_ID,
    bookingReference: 'HB-OPEN-001',
    customerProfileId: 'cp-1',
    serviceId: 'svc-1',
    scheduledDate: future,
    scheduledStartTime: future,
    scheduledEndTime: new Date(future.getTime() + 3600_000),
    estimatedDurationMinutes: 60,
    actualStartTime: null,
    actualEndTime: null,
    pricingModel: PricingModel.fixed,
    basePrice: 500,
    taxAmount: 90,
    discountAmount: 0,
    totalAmount: 590,
    currency: 'INR',
    addressLabel: 'Home',
    recipientName: 'Customer',
    recipientPhone: null,
    addressLine1: '1 Main St',
    addressLine2: null,
    landmark: null,
    city: 'Chennai',
    state: 'TN',
    postalCode: '600001',
    customerInstructions: null,
    cancellationReason: null,
    cancelledAt: null,
    status: BookingStatus.accepted,
    service: { id: 'svc-1', name: 'Tap Fix', slug: 'tap-fix', description: null, category: { name: 'Plumbing' } },
    customerProfile: { user: { fullName: 'Customer', email: null, phone: null } },
    assignments: [],
    statusHistories: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/** In-memory stand-in for the DB: one shared "has an active assignment" flag, like uq_ba_active_booking. */
function installFakeDb(opts: { uniqueViolationOnCreate?: boolean } = {}) {
  const db = { assigned: false, winner: '' };

  jest.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) => {
    const tx: any = {
      $queryRaw: async () => [{ id: 'locked' }],
      booking: {
        findUnique: async () => ({
          id: BOOKING_ID,
          bookingReference: 'HB-OPEN-001',
          serviceId: 'svc-1',
          status: BookingStatus.confirmed,
          scheduledStartTime: future,
          scheduledEndTime: new Date(future.getTime() + 3600_000),
          service: { id: 'svc-1', name: 'Tap Fix', slug: 'tap-fix' },
          customerProfile: { userId: 'customer-user' },
          assignments: db.assigned ? [{ id: 'a1', status: AssignmentStatus.accepted }] : [],
        }),
        update: async () => ({}),
        findUniqueOrThrow: async () => makeBookingRow(),
      },
      workerProfile: {
        findUnique: async () => ({
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          user: { status: UserStatus.active, deletedAt: null },
          workerServices: [{ id: 'ws-1' }],
        }),
      },
      bookingAssignment: {
        findMany: async () => [],
        create: async ({ data }: any) => {
          if (opts.uniqueViolationOnCreate) {
            throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
          }
          db.assigned = true;
          db.winner = data.workerProfileId;
          return {};
        },
      },
      bookingStatusHistory: { createMany: async () => ({}) },
      notification: { create: async () => ({ id: 'n1', userId: 'customer-user' }), findFirst: async () => null },
    };
    return fn(tx);
  }) as any);

  return db;
}

describe('claimOpenJob: first worker to accept wins', () => {
  it('gives the job to the first claimant and rejects the second with JOB_ALREADY_TAKEN', async () => {
    const db = installFakeDb();

    const detail = await claimOpenJob(BOOKING_ID, 'worker-A', 'user-A');
    expect(detail.bookingReference).toBe('HB-OPEN-001');
    expect(db.winner).toBe('worker-A');

    await expect(claimOpenJob(BOOKING_ID, 'worker-B', 'user-B')).rejects.toMatchObject({
      code: 'JOB_ALREADY_TAKEN',
    });
    expect(db.winner).toBe('worker-A');
  });

  it('maps a database unique-index violation (true simultaneous race) to JOB_ALREADY_TAKEN', async () => {
    installFakeDb({ uniqueViolationOnCreate: true });
    await expect(claimOpenJob(BOOKING_ID, 'worker-C', 'user-C')).rejects.toMatchObject({
      code: 'JOB_ALREADY_TAKEN',
    });
  });

  it('refuses a worker claiming a booking made from their own customer account', async () => {
    const db = installFakeDb();
    await expect(claimOpenJob(BOOKING_ID, 'worker-A', 'customer-user')).rejects.toMatchObject({
      code: 'OWN_BOOKING_NOT_ALLOWED',
    });
    expect(db.assigned).toBe(false);
  });
});
