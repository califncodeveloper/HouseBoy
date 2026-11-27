import {
  AssignmentStatus,
  AvailabilityExceptionType,
  BookingStatus,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { BadRequestError } from '../../common/errors/app-error.js';

export const CHENNAI_TIMEZONE = 'Asia/Kolkata';
export const CHENNAI_OFFSET_MINUTES = 330; // UTC+05:30
export const CHENNAI_OFFSET_MS = CHENNAI_OFFSET_MINUTES * 60_000;

export const STANDARD_BUFFER_MINUTES = 30;
export const HEAVY_BUFFER_MINUTES = 45;
export const HEAVY_BUFFER_SERVICE_SLUGS = new Set([
  'full-home-deep-cleaning',
  'single-room-accent-wall-painting',
  'single-room-accent-wall',
]);

export const STANDARD_SLOT_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
export const MIN_LEAD_TIME_MINUTES = 60;
export const MAX_ADVANCE_DAYS = 30;

export function pad2(num: number): string {
  return num.toString().padStart(2, '0');
}

export function getServiceBufferMinutes(serviceSlug: string): number {
  return HEAVY_BUFFER_SERVICE_SLUGS.has(serviceSlug)
    ? HEAVY_BUFFER_MINUTES
    : STANDARD_BUFFER_MINUTES;
}

/**
 * Returns YYYY-MM-DD in Chennai local time (Asia/Kolkata, UTC+05:30).
 */
export function getChennaiDateString(date: Date = new Date()): string {
  const ist = new Date(date.getTime() + CHENNAI_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}`;
}

/**
 * Parses YYYY-MM-DD as a UTC midnight Date object for MySQL @db.Date comparisons.
 */
export function parseDateOnlyUtc(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new BadRequestError('Invalid date format', 'INVALID_DATE');
  }
  const [year, month, day] = parts;
  const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new BadRequestError('Invalid calendar date', 'INVALID_DATE');
  }
  return dt;
}

export function formatDateYYYYMMDD(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Adds N calendar days to a YYYY-MM-DD date string.
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const base = parseDateOnlyUtc(dateStr);
  const shifted = new Date(base.getTime() + days * 86_400_000);
  return formatDateYYYYMMDD(shifted);
}

/**
 * Parses a Chennai local date (YYYY-MM-DD) and time (HH:mm) into an absolute UTC Date.
 */
export function parseChennaiSlotToUtc(dateStr: string, timeHHMM: string): Date {
  const dateOnly = parseDateOnlyUtc(dateStr);
  const [hours, minutes] = timeHHMM.split(':').map(Number);
  if (
    hours === undefined ||
    minutes === undefined ||
    Number.isNaN(hours) ||
    Number.isNaN(minutes)
  ) {
    throw new BadRequestError('Invalid time slot format', 'INVALID_TIME_SLOT');
  }
  const istAsUtcMs = Date.UTC(
    dateOnly.getUTCFullYear(),
    dateOnly.getUTCMonth(),
    dateOnly.getUTCDate(),
    hours,
    minutes,
    0,
    0
  );
  return new Date(istAsUtcMs - CHENNAI_OFFSET_MS);
}

/**
 * Formats an absolute UTC Date as HH:mm in Chennai local time (Asia/Kolkata).
 */
export function formatUtcToChennaiHHMM(date: Date): string {
  const ist = new Date(date.getTime() + CHENNAI_OFFSET_MS);
  return `${pad2(ist.getUTCHours())}:${pad2(ist.getUTCMinutes())}`;
}

/**
 * Returns day of week (0 = Sunday .. 6 = Saturday) for YYYY-MM-DD.
 */
export function getChennaiDayOfWeek(dateStr: string): number {
  return parseDateOnlyUtc(dateStr).getUTCDay();
}

/**
 * Extracts minutes since midnight from a MySQL @db.Time(0) value (Date or HH:mm[:ss] string).
 */
export function parseMysqlTimeToMinutes(timeVal: Date | string): number {
  if (timeVal instanceof Date) {
    return timeVal.getUTCHours() * 60 + timeVal.getUTCMinutes();
  }
  const parts = timeVal.split(':').map(Number);
  return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
}

export function parseHHMMToMinutes(timeHHMM: string): number {
  const [h, m] = timeHHMM.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export interface SchedulableWorkerRecord {
  id: string;
  verificationStatus: WorkerVerificationStatus;
  isVerified: boolean;
  isAvailable: boolean;
  user: {
    status: UserStatus;
    deletedAt: Date | null;
  };
  workerServices: Array<{
    serviceId: string;
    isActive: boolean;
  }>;
  availabilities: Array<{
    dayOfWeek: number;
    startTime: Date | string;
    endTime: Date | string;
    isActive: boolean;
  }>;
  availabilityExceptions: Array<{
    exceptionDate: Date;
    exceptionType: AvailabilityExceptionType;
    startTime: Date | string | null;
    endTime: Date | string | null;
  }>;
  assignments: Array<{
    status: AssignmentStatus;
    expiresAt: Date;
    booking: {
      status: BookingStatus;
      scheduledStartTime: Date;
      scheduledEndTime: Date;
    };
  }>;
}

/**
 * Evaluates whether a single worker is qualified, active, approved,
 * scheduled to work, exception-free, and conflict-free (including buffer)
 * for [slotStartUtc, slotEndUtc] on dateStr (YYYY-MM-DD in Asia/Kolkata).
 */
export function isWorkerAvailableForSlot(
  worker: SchedulableWorkerRecord,
  serviceId: string,
  dateStr: string,
  slotStartUtc: Date,
  slotEndUtc: Date,
  bufferMinutes: number,
  now: Date
): boolean {
  if (
    worker.verificationStatus !== WorkerVerificationStatus.approved ||
    !worker.isVerified ||
    !worker.isAvailable ||
    worker.user.status !== UserStatus.active ||
    worker.user.deletedAt !== null
  ) {
    return false;
  }

  const hasSkill = worker.workerServices.some(
    (ws) => ws.serviceId === serviceId && ws.isActive
  );
  if (!hasSkill) {
    return false;
  }

  const dayOfWeek = getChennaiDayOfWeek(dateStr);
  const slotStartMin = parseHHMMToMinutes(formatUtcToChennaiHHMM(slotStartUtc));
  const durationMin = Math.round((slotEndUtc.getTime() - slotStartUtc.getTime()) / 60_000);
  const slotEndMin = slotStartMin + durationMin;

  if (slotEndMin > 24 * 60) {
    return false;
  }

  // Filter exceptions for the target date
  const dayExceptions = worker.availabilityExceptions.filter(
    (ex) => formatDateYYYYMMDD(ex.exceptionDate) === dateStr
  );

  const customWindows: Array<{ startMin: number; endMin: number }> = [];

  for (const ex of dayExceptions) {
    if (
      ex.exceptionType === AvailabilityExceptionType.leave ||
      ex.exceptionType === AvailabilityExceptionType.unavailable
    ) {
      if (ex.startTime === null && ex.endTime === null) {
        return false; // Full-day leave/unavailable
      }
      if (ex.startTime !== null && ex.endTime !== null) {
        const exStart = parseMysqlTimeToMinutes(ex.startTime);
        const exEnd = parseMysqlTimeToMinutes(ex.endTime);
        if (exStart < slotEndMin && exEnd > slotStartMin) {
          return false; // Partial-day unavailability overlaps slot
        }
      }
    } else if (
      ex.exceptionType === AvailabilityExceptionType.custom_hours &&
      ex.startTime !== null &&
      ex.endTime !== null
    ) {
      customWindows.push({
        startMin: parseMysqlTimeToMinutes(ex.startTime),
        endMin: parseMysqlTimeToMinutes(ex.endTime),
      });
    }
  }

  const workingWindows =
    customWindows.length > 0
      ? customWindows
      : worker.availabilities
          .filter((av) => av.isActive && av.dayOfWeek === dayOfWeek)
          .map((av) => ({
            startMin: parseMysqlTimeToMinutes(av.startTime),
            endMin: parseMysqlTimeToMinutes(av.endTime),
          }));

  const fitsWorkingWindow = workingWindows.some(
    (w) => w.startMin <= slotStartMin && w.endMin >= slotEndMin
  );
  if (!fitsWorkingWindow) {
    return false;
  }

  // Check active booking assignment conflicts including documented buffer
  const bufferMs = bufferMinutes * 60_000;
  const reqStartMs = slotStartUtc.getTime();
  const reqEndMs = slotEndUtc.getTime();

  const hasConflict = worker.assignments.some((a) => {
    if (a.booking.status === BookingStatus.cancelled) {
      return false;
    }
    if (a.status === AssignmentStatus.offered && a.expiresAt <= now) {
      return false;
    }
    if (
      a.status !== AssignmentStatus.offered &&
      a.status !== AssignmentStatus.accepted
    ) {
      return false;
    }

    const existingStartMs = a.booking.scheduledStartTime.getTime();
    const existingEndMs = a.booking.scheduledEndTime.getTime();

    return existingStartMs < reqEndMs + bufferMs && existingEndMs + bufferMs > reqStartMs;
  });

  return !hasConflict;
}
