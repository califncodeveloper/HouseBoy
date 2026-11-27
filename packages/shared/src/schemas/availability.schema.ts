import { z } from 'zod';
import { AvailabilityExceptionType } from '../enums/availability-exception.enum';

const timeHHMMRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateYYYYMMDDRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const workingPeriodSchema = z
  .object({
    startTime: z.string().regex(timeHHMMRegex, 'Start time must be in HH:mm 24-hour format'),
    endTime: z.string().regex(timeHHMMRegex, 'End time must be in HH:mm 24-hour format'),
  })
  .refine(
    (data) => {
      const [sh, sm] = data.startTime.split(':').map(Number);
      const [eh, em] = data.endTime.split(':').map(Number);
      return (sh ?? 0) * 60 + (sm ?? 0) < (eh ?? 0) * 60 + (em ?? 0);
    },
    { message: 'Start time must be strictly earlier than end time', path: ['endTime'] }
  );

export const dayAvailabilitySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    isEnabled: z.boolean(),
    periods: z.array(workingPeriodSchema).default([]),
  })
  .refine(
    (data) => {
      if (!data.isEnabled) return true;
      if (data.periods.length === 0) return false;
      // Ensure periods are sorted and non-overlapping
      const sorted = [...data.periods].sort((a, b) => {
        const [aH, aM] = a.startTime.split(':').map(Number);
        const [bH, bM] = b.startTime.split(':').map(Number);
        return (aH ?? 0) * 60 + (aM ?? 0) - ((bH ?? 0) * 60 + (bM ?? 0));
      });

      for (let i = 0; i < sorted.length - 1; i++) {
        const cur = sorted[i]!;
        const next = sorted[i + 1]!;
        const [curEndH, curEndM] = cur.endTime.split(':').map(Number);
        const [nextStartH, nextStartM] = next.startTime.split(':').map(Number);
        if ((curEndH ?? 0) * 60 + (curEndM ?? 0) > (nextStartH ?? 0) * 60 + (nextStartM ?? 0)) {
          return false;
        }
      }
      return true;
    },
    {
      message: 'Active days must have at least one non-overlapping working period',
      path: ['periods'],
    }
  );

export const setWeeklyAvailabilitySchema = z
  .object({
    schedule: z.array(dayAvailabilitySchema).length(7, 'Schedule must include exactly 7 days (0=Sunday to 6=Saturday)'),
  })
  .refine(
    (data) => {
      const days = new Set(data.schedule.map((s) => s.dayOfWeek));
      return days.size === 7;
    },
    { message: 'Schedule must contain each day of the week exactly once (0 to 6)', path: ['schedule'] }
  );

export type SetWeeklyAvailabilityInput = z.infer<typeof setWeeklyAvailabilitySchema>;

export const createAvailabilityExceptionSchema = z
  .object({
    exceptionDate: z.string().regex(dateYYYYMMDDRegex, 'Date must be in YYYY-MM-DD format'),
    exceptionType: z.enum([
      AvailabilityExceptionType.LEAVE,
      AvailabilityExceptionType.UNAVAILABLE,
      AvailabilityExceptionType.CUSTOM_HOURS,
    ]),
    startTime: z.string().regex(timeHHMMRegex, 'Start time must be HH:mm').optional().nullable(),
    endTime: z.string().regex(timeHHMMRegex, 'End time must be HH:mm').optional().nullable(),
    reason: z.string().trim().max(255, 'Reason must not exceed 255 characters').optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.exceptionType === AvailabilityExceptionType.CUSTOM_HOURS) {
        if (!data.startTime || !data.endTime) return false;
        const [sh, sm] = data.startTime.split(':').map(Number);
        const [eh, em] = data.endTime.split(':').map(Number);
        return (sh ?? 0) * 60 + (sm ?? 0) < (eh ?? 0) * 60 + (em ?? 0);
      }
      // For leave / unavailable: either both null (full day) or both present with start < end
      if ((data.startTime && !data.endTime) || (!data.startTime && data.endTime)) {
        return false;
      }
      if (data.startTime && data.endTime) {
        const [sh, sm] = data.startTime.split(':').map(Number);
        const [eh, em] = data.endTime.split(':').map(Number);
        return (sh ?? 0) * 60 + (sm ?? 0) < (eh ?? 0) * 60 + (em ?? 0);
      }
      return true;
    },
    {
      message: 'Custom hours requires valid start and end times; Partial unavailability requires start before end',
      path: ['startTime'],
    }
  );

export type CreateAvailabilityExceptionInput = z.infer<typeof createAvailabilityExceptionSchema>;

export const updateAvailabilityExceptionSchema = z
  .object({
    exceptionType: z
      .enum([
        AvailabilityExceptionType.LEAVE,
        AvailabilityExceptionType.UNAVAILABLE,
        AvailabilityExceptionType.CUSTOM_HOURS,
      ])
      .optional(),
    startTime: z.string().regex(timeHHMMRegex, 'Start time must be HH:mm').optional().nullable(),
    endTime: z.string().regex(timeHHMMRegex, 'End time must be HH:mm').optional().nullable(),
    reason: z.string().trim().max(255, 'Reason must not exceed 255 characters').optional().nullable(),
  })
  .refine(
    (data) => {
      if ((data.startTime && !data.endTime) || (!data.startTime && data.endTime)) {
        // If one is provided, both must be provided or updated together
        return false;
      }
      if (data.startTime && data.endTime) {
        const [sh, sm] = data.startTime.split(':').map(Number);
        const [eh, em] = data.endTime.split(':').map(Number);
        return (sh ?? 0) * 60 + (sm ?? 0) < (eh ?? 0) * 60 + (em ?? 0);
      }
      return true;
    },
    {
      message: 'Partial times must have start time earlier than end time',
      path: ['startTime'],
    }
  );

export type UpdateAvailabilityExceptionInput = z.infer<typeof updateAvailabilityExceptionSchema>;

export const exceptionIdParamSchema = z.object({
  id: z.string().uuid('Exception ID must be a valid UUID'),
});

export const availabilityQuerySchema = z.object({
  startDate: z.string().regex(dateYYYYMMDDRegex, 'Start date must be YYYY-MM-DD').optional(),
  endDate: z.string().regex(dateYYYYMMDDRegex, 'End date must be YYYY-MM-DD').optional(),
});
