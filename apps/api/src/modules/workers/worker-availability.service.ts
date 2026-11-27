import {
  AvailabilityExceptionType,
  Prisma,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import {
  type DayAvailabilityDto,
  type SetWeeklyAvailabilityInput,
  type CreateAvailabilityExceptionInput,
  type UpdateAvailabilityExceptionInput,
  type WorkerWeeklyAvailabilityDto,
  type WorkerAvailabilityExceptionDto,
  type WorkerAvailabilityOverviewDto,
  type AvailabilityExceptionTypeValue,
} from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import {
  formatDateYYYYMMDD,
  formatUtcToChennaiHHMM,
  getChennaiDateString,
  getChennaiDayOfWeek,
  parseChennaiSlotToUtc,
  parseDateOnlyUtc,
  parseMysqlTimeToMinutes,
  parseHHMMToMinutes,
  pad2,
} from '../bookings/scheduling.utils.js';

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/**
 * Converts HH:mm string to a dummy Date object with UTC time representing HH:mm:00
 * for saving to MySQL @db.Time(0) columns in Prisma.
 */
export function timeStringToMysqlTime(timeHHMM: string): Date {
  const [h, m] = timeHHMM.split(':').map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) {
    throw new BadRequestError('Invalid time format', 'INVALID_TIME_FORMAT');
  }
  // Prisma interprets DateTime on @db.Time as UTC HH:mm:00
  return new Date(Date.UTC(1970, 0, 1, h, m, 0, 0));
}

/**
 * Formats a MySQL @db.Time(0) Date or string into HH:mm
 */
export function mysqlTimeToHHMM(timeVal: Date | string | null | undefined): string | null {
  if (!timeVal) return null;
  if (timeVal instanceof Date) {
    return `${pad2(timeVal.getUTCHours())}:${pad2(timeVal.getUTCMinutes())}`;
  }
  const parts = timeVal.split(':');
  return `${parts[0]?.padStart(2, '0')}:${parts[1]?.padStart(2, '0')}`;
}

/**
 * Validates that a worker exists, belongs to user, and is approved.
 */
export async function assertWorkerProfileApproved(userId: string) {
  const worker = await prisma.workerProfile.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          status: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!worker) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  if (worker.user.status !== UserStatus.active || worker.user.deletedAt !== null) {
    throw new ForbiddenError(
      'Worker user account is inactive or suspended',
      'WORKER_ACCOUNT_INACTIVE'
    );
  }

  if (
    worker.verificationStatus !== WorkerVerificationStatus.approved ||
    !worker.isVerified
  ) {
    throw new ForbiddenError(
      'Only approved and verified workers can configure working availability',
      'WORKER_NOT_APPROVED'
    );
  }

  return worker;
}

export async function getWorkerWeeklySchedule(workerProfileId: string): Promise<WorkerWeeklyAvailabilityDto> {
  const worker = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    select: {
      id: true,
      isAvailable: true,
      updatedAt: true,
      availabilities: {
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      },
    },
  });

  if (!worker) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  const schedule: DayAvailabilityDto[] = [];

  for (let dow = 0; dow <= 6; dow++) {
    const dayRows = worker.availabilities.filter((a) => a.dayOfWeek === dow && a.isActive);
    const dayName = DAY_NAMES[dow] ?? 'Unknown';
    if (dayRows.length === 0) {
      schedule.push({
        dayOfWeek: dow,
        dayName,
        isEnabled: false,
        periods: [],
      });
    } else {
      schedule.push({
        dayOfWeek: dow,
        dayName,
        isEnabled: true,
        periods: dayRows.map((r) => ({
          startTime: mysqlTimeToHHMM(r.startTime) ?? '09:00',
          endTime: mysqlTimeToHHMM(r.endTime) ?? '17:00',
        })),
      });
    }
  }

  return {
    workerProfileId: worker.id,
    isAvailable: worker.isAvailable,
    schedule,
    updatedAt: worker.updatedAt.toISOString(),
  };
}

export async function updateWorkerWeeklySchedule(
  workerProfileId: string,
  input: SetWeeklyAvailabilityInput
): Promise<WorkerWeeklyAvailabilityDto> {
  // Execute in a transaction: replace existing availabilities with new ones
  await prisma.$transaction(async (tx) => {
    // 1. Delete existing availability records
    await tx.workerAvailability.deleteMany({
      where: { workerProfileId },
    });

    // 2. Prepare new records
    const recordsToCreate: Array<{
      workerProfileId: string;
      dayOfWeek: number;
      startTime: Date;
      endTime: Date;
      isActive: boolean;
    }> = [];

    for (const day of input.schedule) {
      if (day.isEnabled && day.periods.length > 0) {
        for (const period of day.periods) {
          recordsToCreate.push({
            workerProfileId,
            dayOfWeek: day.dayOfWeek,
            startTime: timeStringToMysqlTime(period.startTime),
            endTime: timeStringToMysqlTime(period.endTime),
            isActive: true,
          });
        }
      }
    }

    if (recordsToCreate.length > 0) {
      await tx.workerAvailability.createMany({
        data: recordsToCreate,
      });
    }

    // Touch workerProfile updatedAt
    await tx.workerProfile.update({
      where: { id: workerProfileId },
      data: { updatedAt: new Date() },
    });
  });

  return getWorkerWeeklySchedule(workerProfileId);
}

export async function getWorkerExceptions(
  workerProfileId: string,
  query?: { startDate?: string; endDate?: string }
): Promise<WorkerAvailabilityExceptionDto[]> {
  const whereClause: Prisma.WorkerAvailabilityExceptionWhereInput = {
    workerProfileId,
  };

  if (query?.startDate || query?.endDate) {
    whereClause.exceptionDate = {};
    if (query.startDate) {
      whereClause.exceptionDate.gte = parseDateOnlyUtc(query.startDate);
    }
    if (query.endDate) {
      whereClause.exceptionDate.lte = parseDateOnlyUtc(query.endDate);
    }
  }

  const exceptions = await prisma.workerAvailabilityException.findMany({
    where: whereClause,
    orderBy: [{ exceptionDate: 'asc' }, { startTime: 'asc' }],
  });

  return exceptions.map((ex) => ({
    id: ex.id,
    workerProfileId: ex.workerProfileId,
    exceptionDate: formatDateYYYYMMDD(ex.exceptionDate),
    exceptionType: ex.exceptionType as AvailabilityExceptionTypeValue,
    startTime: mysqlTimeToHHMM(ex.startTime),
    endTime: mysqlTimeToHHMM(ex.endTime),
    reason: ex.reason,
    createdAt: ex.createdAt.toISOString(),
  }));
}

export async function createWorkerException(
  workerProfileId: string,
  input: CreateAvailabilityExceptionInput
): Promise<WorkerAvailabilityExceptionDto> {
  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const exceptionDateUtc = parseDateOnlyUtc(input.exceptionDate);
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (exceptionDateUtc < todayUtc) {
    throw new BadRequestError('Cannot create an availability exception in the past', 'PAST_DATE_NOT_ALLOWED');
  }

  // Check if there are active bookings for this worker overlapping this leave/unavailability
  const dayStartUtc = parseChennaiSlotToUtc(input.exceptionDate, '00:00');
  const dayEndUtc = parseChennaiSlotToUtc(input.exceptionDate, '23:59');

  const exStartUtc = input.startTime
    ? parseChennaiSlotToUtc(input.exceptionDate, input.startTime)
    : dayStartUtc;
  const exEndUtc = input.endTime
    ? parseChennaiSlotToUtc(input.exceptionDate, input.endTime)
    : new Date(dayEndUtc.getTime() + 60_000);

  // If this exception is leave or unavailable, verify worker doesn't have an active or started booking
  if (
    input.exceptionType === AvailabilityExceptionType.leave ||
    input.exceptionType === AvailabilityExceptionType.unavailable
  ) {
    const overlappingActiveAssignment = await prisma.bookingAssignment.findFirst({
      where: {
        workerProfileId,
        status: { in: ['offered', 'accepted'] },
        booking: {
          status: { in: ['confirmed', 'assigned', 'accepted', 'in_progress'] },
          scheduledStartTime: { lt: exEndUtc },
          scheduledEndTime: { gt: exStartUtc },
        },
      },
      include: {
        booking: true,
      },
    });

    if (overlappingActiveAssignment) {
      throw new ConflictError(
        `Cannot schedule leave or unavailability: you have an active booking (${overlappingActiveAssignment.booking.bookingReference}) during this time. Please contact support or fulfill your commitment.`,
        'BOOKING_CONFLICT_WITH_LEAVE'
      );
    }
  }

  // Check overlapping exceptions on the same date
  const existingOnDate = await prisma.workerAvailabilityException.findMany({
    where: {
      workerProfileId,
      exceptionDate: exceptionDateUtc,
    },
  });

  for (const existing of existingOnDate) {
    // If either existing or new is full day
    if (
      (!existing.startTime && !existing.endTime) ||
      (!input.startTime && !input.endTime)
    ) {
      throw new ConflictError(
        'An exception (or full-day entry) already exists for this date',
        'OVERLAPPING_EXCEPTION'
      );
    }

    if (existing.startTime && existing.endTime && input.startTime && input.endTime) {
      const exStart = parseMysqlTimeToMinutes(existing.startTime);
      const exEnd = parseMysqlTimeToMinutes(existing.endTime);
      const newStart = parseHHMMToMinutes(input.startTime);
      const newEnd = parseHHMMToMinutes(input.endTime);

      if (exStart < newEnd && exEnd > newStart) {
        throw new ConflictError(
          'The requested time period overlaps with an existing exception on this date',
          'OVERLAPPING_EXCEPTION'
        );
      }
    }
  }

  const created = await prisma.workerAvailabilityException.create({
    data: {
      workerProfileId,
      exceptionDate: exceptionDateUtc,
      exceptionType: input.exceptionType as AvailabilityExceptionType,
      startTime: input.startTime ? timeStringToMysqlTime(input.startTime) : null,
      endTime: input.endTime ? timeStringToMysqlTime(input.endTime) : null,
      reason: input.reason?.trim() || null,
    },
  });

  return {
    id: created.id,
    workerProfileId: created.workerProfileId,
    exceptionDate: formatDateYYYYMMDD(created.exceptionDate),
    exceptionType: created.exceptionType as AvailabilityExceptionTypeValue,
    startTime: mysqlTimeToHHMM(created.startTime),
    endTime: mysqlTimeToHHMM(created.endTime),
    reason: created.reason,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function updateWorkerException(
  workerProfileId: string,
  exceptionId: string,
  input: UpdateAvailabilityExceptionInput
): Promise<WorkerAvailabilityExceptionDto> {
  const existing = await prisma.workerAvailabilityException.findFirst({
    where: {
      id: exceptionId,
      workerProfileId,
    },
  });

  if (!existing) {
    throw new NotFoundError('Availability exception not found', 'EXCEPTION_NOT_FOUND');
  }

  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const exceptionDateUtc = existing.exceptionDate;
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (exceptionDateUtc < todayUtc) {
    throw new BadRequestError(
      'Cannot modify past availability exceptions to protect booking history integrity',
      'PAST_EXCEPTION_IMMUTABLE'
    );
  }

  const newType = (input.exceptionType ?? existing.exceptionType) as AvailabilityExceptionType;
  const newStartTime = input.startTime !== undefined
    ? (input.startTime ? timeStringToMysqlTime(input.startTime) : null)
    : existing.startTime;
  const newEndTime = input.endTime !== undefined
    ? (input.endTime ? timeStringToMysqlTime(input.endTime) : null)
    : existing.endTime;

  const updated = await prisma.workerAvailabilityException.update({
    where: { id: exceptionId },
    data: {
      exceptionType: newType,
      startTime: newStartTime,
      endTime: newEndTime,
      reason: input.reason !== undefined ? (input.reason?.trim() || null) : existing.reason,
    },
  });

  return {
    id: updated.id,
    workerProfileId: updated.workerProfileId,
    exceptionDate: formatDateYYYYMMDD(updated.exceptionDate),
    exceptionType: updated.exceptionType as AvailabilityExceptionTypeValue,
    startTime: mysqlTimeToHHMM(updated.startTime),
    endTime: mysqlTimeToHHMM(updated.endTime),
    reason: updated.reason,
    createdAt: updated.createdAt.toISOString(),
  };
}

export async function deleteWorkerException(
  workerProfileId: string,
  exceptionId: string
): Promise<void> {
  const existing = await prisma.workerAvailabilityException.findFirst({
    where: {
      id: exceptionId,
      workerProfileId,
    },
  });

  if (!existing) {
    throw new NotFoundError('Availability exception not found', 'EXCEPTION_NOT_FOUND');
  }

  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const exceptionDateUtc = existing.exceptionDate;
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (exceptionDateUtc < todayUtc) {
    throw new BadRequestError(
      'Cannot delete past availability exceptions to protect booking history integrity',
      'PAST_EXCEPTION_IMMUTABLE'
    );
  }

  await prisma.workerAvailabilityException.delete({
    where: { id: exceptionId },
  });
}

export async function getAdminWorkerAvailabilityOverview(
  workerProfileId: string
): Promise<WorkerAvailabilityOverviewDto> {
  const weekly = await getWorkerWeeklySchedule(workerProfileId);
  const exceptions = await getWorkerExceptions(workerProfileId);

  return {
    workerProfileId,
    isAvailable: weekly.isAvailable,
    weeklySchedule: weekly.schedule,
    exceptions,
  };
}
