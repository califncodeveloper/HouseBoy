import { describe, it, expect } from '@jest/globals';
import {
  isWorkerAvailableForSlot,
  type SchedulableWorkerRecord,
  parseChennaiSlotToUtc,
} from '../../src/modules/bookings/scheduling.utils';
import {
  AssignmentStatus,
  AvailabilityExceptionType,
  BookingStatus,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';

describe('Stage 8.6.2: isWorkerAvailableForSlot Unit Tests', () => {
  const serviceId = 'svc-cleaning-01';
  const testDateStr = '2026-12-01'; // A Tuesday (dayOfWeek = 2)
  const now = new Date('2026-11-26T10:00:00Z');

  const createBaseWorker = (overrides?: Partial<SchedulableWorkerRecord>): SchedulableWorkerRecord => ({
    id: 'wkp-test-01',
    verificationStatus: WorkerVerificationStatus.approved,
    isVerified: true,
    isAvailable: true,
    user: {
      status: UserStatus.active,
      deletedAt: null,
    },
    workerServices: [
      {
        serviceId,
        isActive: true,
      },
    ],
    availabilities: [
      {
        dayOfWeek: 2, // Tuesday
        startTime: '09:00',
        endTime: '18:00',
        isActive: true,
      },
    ],
    availabilityExceptions: [],
    assignments: [],
    ...overrides,
  });

  it('allows booking strictly within working hours without conflicts', () => {
    const worker = createBaseWorker();
    const slotStart = parseChennaiSlotToUtc(testDateStr, '10:00');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '12:00');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30, // 30 min buffer
      now
    );

    expect(available).toBe(true);
  });

  it('rejects booking when slot falls outside working hours (e.g., 08:00)', () => {
    const worker = createBaseWorker();
    const slotStart = parseChennaiSlotToUtc(testDateStr, '08:00');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '10:00');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30,
      now
    );

    expect(available).toBe(false);
  });

  it('rejects booking when worker has split shift and booking falls in the break', () => {
    // Worker works 09:00 - 13:00 and 14:00 - 18:00 (Break from 13:00 to 14:00)
    const worker = createBaseWorker({
      availabilities: [
        {
          dayOfWeek: 2,
          startTime: '09:00',
          endTime: '13:00',
          isActive: true,
        },
        {
          dayOfWeek: 2,
          startTime: '14:00',
          endTime: '18:00',
          isActive: true,
        },
      ],
    });

    // Booking from 12:30 to 13:30 crosses into break
    const slotStart = parseChennaiSlotToUtc(testDateStr, '12:30');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '13:30');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30,
      now
    );

    expect(available).toBe(false);
  });

  it('rejects booking during full-day leave exception', () => {
    const worker = createBaseWorker({
      availabilityExceptions: [
        {
          exceptionDate: new Date('2026-12-01T00:00:00Z'),
          exceptionType: AvailabilityExceptionType.leave,
          startTime: null,
          endTime: null,
        },
      ],
    });

    const slotStart = parseChennaiSlotToUtc(testDateStr, '10:00');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '12:00');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30,
      now
    );

    expect(available).toBe(false);
  });

  it('rejects booking during partial-day unavailability exception (14:00 - 16:00)', () => {
    const worker = createBaseWorker({
      availabilityExceptions: [
        {
          exceptionDate: new Date('2026-12-01T00:00:00Z'),
          exceptionType: AvailabilityExceptionType.unavailable,
          startTime: '14:00',
          endTime: '16:00',
        },
      ],
    });

    // Booking at 14:30 overlaps unavailability
    const slotStart = parseChennaiSlotToUtc(testDateStr, '14:30');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '15:30');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30,
      now
    );

    expect(available).toBe(false);
  });

  it('rejects booking when buffer of an existing booking overlaps requested slot', () => {
    const existingStart = parseChennaiSlotToUtc(testDateStr, '10:00');
    const existingEnd = parseChennaiSlotToUtc(testDateStr, '12:00');

    const worker = createBaseWorker({
      assignments: [
        {
          status: AssignmentStatus.accepted,
          expiresAt: new Date(now.getTime() + 600_000),
          booking: {
            status: BookingStatus.accepted,
            scheduledStartTime: existingStart,
            scheduledEndTime: existingEnd,
          },
        },
      ],
    });

    // Requested slot 12:15 to 13:15 is inside the 30-min buffer of existing (12:00 + 30m = 12:30)
    const slotStart = parseChennaiSlotToUtc(testDateStr, '12:15');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '13:15');

    const available = isWorkerAvailableForSlot(
      worker,
      serviceId,
      testDateStr,
      slotStart,
      slotEnd,
      30,
      now
    );

    expect(available).toBe(false);
  });

  it('rejects unapproved or suspended workers', () => {
    const suspendedWorker = createBaseWorker({
      verificationStatus: WorkerVerificationStatus.suspended,
    });
    const slotStart = parseChennaiSlotToUtc(testDateStr, '10:00');
    const slotEnd = parseChennaiSlotToUtc(testDateStr, '12:00');

    expect(
      isWorkerAvailableForSlot(suspendedWorker, serviceId, testDateStr, slotStart, slotEnd, 30, now)
    ).toBe(false);
  });
});
