import { BadRequestError } from '../../../common/errors/app-error.js';
import type { ReportDatePreset, ReportDateRange } from '@house-boy/shared';

export const ASIA_KOLKATA_TIMEZONE = 'Asia/Kolkata';
export const ASIA_KOLKATA_OFFSET_MINUTES = 330; // +05:30
export const ASIA_KOLKATA_OFFSET_MS = ASIA_KOLKATA_OFFSET_MINUTES * 60_000;

export function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (IST, UTC+05:30) for a given UTC Date.
 */
export function getKolkataDateString(date: Date = new Date()): string {
  const ist = new Date(date.getTime() + ASIA_KOLKATA_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}`;
}

/**
 * Parses YYYY-MM-DD string into year, month (1-based), day.
 */
export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new BadRequestError(`Invalid date format '${dateStr}', expected YYYY-MM-DD`, 'INVALID_DATE_FORMAT');
  }
  const [year, month, day] = parts as [number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new BadRequestError(`Invalid calendar date '${dateStr}'`, 'INVALID_DATE');
  }
  return { year, month, day };
}

/**
 * Converts a YYYY-MM-DD date in Asia/Kolkata to the exact UTC timestamp for 00:00:00.000 IST.
 */
export function kolkataStartOfDayUtc(dateStr: string): Date {
  const { year, month, day } = parseDateParts(dateStr);
  const istAsUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  return new Date(istAsUtcMs - ASIA_KOLKATA_OFFSET_MS);
}

/**
 * Converts a YYYY-MM-DD date in Asia/Kolkata to the exact UTC timestamp for 23:59:59.999 IST.
 */
export function kolkataEndOfDayUtc(dateStr: string): Date {
  const { year, month, day } = parseDateParts(dateStr);
  const istAsUtcMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
  return new Date(istAsUtcMs - ASIA_KOLKATA_OFFSET_MS);
}

/**
 * Adds days to a YYYY-MM-DD string in Asia/Kolkata.
 */
export function addDaysToKolkataDate(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

/**
 * Generates an array of all YYYY-MM-DD dates in [startDate, endDate] inclusive.
 */
export function generateDateBuckets(startDateStr: string, endDateStr: string): string[] {
  const buckets: string[] = [];
  let curr = startDateStr;
  while (curr <= endDateStr) {
    buckets.push(curr);
    curr = addDaysToKolkataDate(curr, 1);
  }
  return buckets;
}

/**
 * Resolves a date preset or custom range into exact Asia/Kolkata YYYY-MM-DD boundaries
 * and UTC start/end timestamps for querying MySQL records.
 */
export function resolveReportDateRange(input: {
  preset?: ReportDatePreset;
  startDate?: string;
  endDate?: string;
}): {
  range: ReportDateRange;
  startUtc: Date;
  endUtc: Date;
} {
  const preset: ReportDatePreset = input.preset || 'last_30_days';
  const todayStr = getKolkataDateString(new Date());

  let startDateStr = todayStr;
  let endDateStr = todayStr;

  switch (preset) {
    case 'today': {
      startDateStr = todayStr;
      endDateStr = todayStr;
      break;
    }
    case 'last_7_days': {
      endDateStr = todayStr;
      startDateStr = addDaysToKolkataDate(todayStr, -6); // 7 days total
      break;
    }
    case 'last_30_days': {
      endDateStr = todayStr;
      startDateStr = addDaysToKolkataDate(todayStr, -29); // 30 days total
      break;
    }
    case 'this_month': {
      const { year, month } = parseDateParts(todayStr);
      startDateStr = `${year}-${pad2(month)}-01`;
      endDateStr = todayStr;
      break;
    }
    case 'previous_month': {
      const { year, month } = parseDateParts(todayStr);
      let prevYear = year;
      let prevMonth = month - 1;
      if (prevMonth === 0) {
        prevMonth = 12;
        prevYear -= 1;
      }
      startDateStr = `${prevYear}-${pad2(prevMonth)}-01`;
      // Find last day of prev month
      const lastDayPrevMonth = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
      endDateStr = `${prevYear}-${pad2(prevMonth)}-${pad2(lastDayPrevMonth)}`;
      break;
    }
    case 'custom': {
      if (!input.startDate || !input.endDate) {
        throw new BadRequestError('Both startDate and endDate are required for custom date range', 'MISSING_DATE_RANGE');
      }
      startDateStr = input.startDate;
      endDateStr = input.endDate;
      if (startDateStr > endDateStr) {
        throw new BadRequestError('startDate must not be later than endDate', 'INVALID_DATE_RANGE');
      }
      break;
    }
    default: {
      endDateStr = todayStr;
      startDateStr = addDaysToKolkataDate(todayStr, -29);
      break;
    }
  }

  const startUtc = kolkataStartOfDayUtc(startDateStr);
  const endUtc = kolkataEndOfDayUtc(endDateStr);

  const daysCount = Math.round((endUtc.getTime() - startUtc.getTime()) / 86_400_000);

  const range: ReportDateRange = {
    preset,
    startDate: startDateStr,
    endDate: endDateStr,
    startUtc: startUtc.toISOString(),
    endUtc: endUtc.toISOString(),
    timezone: ASIA_KOLKATA_TIMEZONE,
    daysCount: Math.max(1, daysCount),
  };

  return { range, startUtc, endUtc };
}
