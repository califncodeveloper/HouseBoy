import { z } from 'zod';

export const reportDatePresets = [
  'today',
  'last_7_days',
  'last_30_days',
  'this_month',
  'previous_month',
  'custom',
] as const;

export const reportExportTypes = [
  'bookings',
  'revenue',
  'services',
  'workers',
  'registrations',
] as const;

export const reportDateRangeQuerySchema = z
  .object({
    preset: z
      .enum(reportDatePresets)
      .optional()
      .default('last_30_days'),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be in YYYY-MM-DD format')
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be in YYYY-MM-DD format')
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.preset === 'custom') {
      if (!data.startDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'startDate is required when preset is custom',
          path: ['startDate'],
        });
      }
      if (!data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'endDate is required when preset is custom',
          path: ['endDate'],
        });
      }
      if (data.startDate && data.endDate) {
        const start = new Date(data.startDate);
        const end = new Date(data.endDate);
        if (Number.isNaN(start.getTime())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'startDate is not a valid date',
            path: ['startDate'],
          });
        }
        if (Number.isNaN(end.getTime())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'endDate is not a valid date',
            path: ['endDate'],
          });
        }
        if (data.startDate > data.endDate) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'startDate must not be later than endDate',
            path: ['startDate'],
          });
        }
      }
    }
  });

export type ReportDateRangeQueryInput = z.infer<typeof reportDateRangeQuerySchema>;

export const workerReportQuerySchema = reportDateRangeQuerySchema.and(
  z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(10),
    status: z.string().optional(),
    allWorkers: z.coerce.boolean().optional().default(false),
  })
);

export type WorkerReportQueryInput = z.infer<typeof workerReportQuerySchema>;

export const reportExportQuerySchema = reportDateRangeQuerySchema.and(
  z.object({
    type: z.enum(reportExportTypes),
  })
);

export type ReportExportQueryInput = z.infer<typeof reportExportQuerySchema>;
