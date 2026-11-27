import { z } from 'zod';

export const createReviewSchema = z
  .object({
    bookingId: z.string().trim().uuid({ message: 'Valid booking ID is required' }),
    rating: z.coerce
      .number()
      .int({ message: 'Rating must be a whole number' })
      .min(1, { message: 'Rating must be at least 1' })
      .max(5, { message: 'Rating cannot exceed 5' }),
    comment: z
      .string()
      .trim()
      .max(1000, { message: 'Review comment cannot exceed 1000 characters' })
      .optional()
      .nullable(),
  })
  .strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const getWorkerReviewsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .default('1')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1, {
      message: 'Page must be a positive integer greater than or equal to 1',
    }),
  limit: z
    .string()
    .optional()
    .default('20')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1 && val <= 100, {
      message: 'Limit must be an integer between 1 and 100',
    }),
});

export type GetWorkerReviewsQuery = z.infer<typeof getWorkerReviewsQuerySchema>;

export const getAdminReviewsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .default('1')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1, {
      message: 'Page must be a positive integer greater than or equal to 1',
    }),
  limit: z
    .string()
    .optional()
    .default('20')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1 && val <= 100, {
      message: 'Limit must be an integer between 1 and 100',
    }),
  rating: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || (!isNaN(val) && val >= 1 && val <= 5), {
      message: 'Rating filter must be an integer between 1 and 5',
    }),
  workerProfileId: z.string().trim().uuid().optional(),
  search: z.string().trim().optional(),
});

export type GetAdminReviewsQuery = z.infer<typeof getAdminReviewsQuerySchema>;
