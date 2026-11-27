import { z } from 'zod';

export const apiErrorDetailSchema = z.object({
  code: z.string().optional(),
  message: z.string().optional(),
  details: z.unknown().optional(),
});

export type ApiErrorDetailSchema = z.infer<typeof apiErrorDetailSchema>;

/**
 * Helper to create a typed Zod API response schema for any data payload
 */
export const createApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    message: z.string(),
    data: dataSchema.optional(),
    error: apiErrorDetailSchema.nullable().optional(),
  });

/**
 * Basic Zod API response validation schema
 */
export const baseApiResponseSchema = createApiResponseSchema(z.unknown());

export type BaseApiResponseSchema = z.infer<typeof baseApiResponseSchema>;
