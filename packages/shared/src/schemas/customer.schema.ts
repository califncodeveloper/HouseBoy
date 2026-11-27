import { z } from 'zod';
import { CUSTOMER_ALLOWED_PHOTO_MIME_TYPES } from '../constants';

export const updateCustomerProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, { message: 'Full name must be at least 2 characters long' })
      .max(100, { message: 'Full name must not exceed 100 characters' })
      .optional(),
    preferredLanguage: z
      .string()
      .trim()
      .min(2, { message: 'Language code must be at least 2 characters' })
      .max(10, { message: 'Language code must not exceed 10 characters' })
      .optional(),
    emergencyContactName: z
      .string()
      .trim()
      .max(100, { message: 'Emergency contact name must not exceed 100 characters' })
      .nullable()
      .optional(),
    emergencyContactPhone: z
      .string()
      .trim()
      .min(7, { message: 'Emergency contact phone must be at least 7 digits' })
      .max(20, { message: 'Emergency contact phone must not exceed 20 characters' })
      .nullable()
      .optional(),
    specialInstructions: z
      .string()
      .trim()
      .max(1000, { message: 'Special instructions must not exceed 1000 characters' })
      .nullable()
      .optional(),
  })
  .strict();

export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileSchema>;

export const uploadCustomerPhotoSchema = z.object({
  contentBase64: z.string().min(1, { message: 'File content in base64 is required' }),
  mimeType: z.enum(CUSTOMER_ALLOWED_PHOTO_MIME_TYPES, {
    errorMap: () => ({ message: 'Only JPEG and PNG images are allowed' }),
  }),
  fileName: z.string().trim().max(255).optional(),
});

export type UploadCustomerPhotoInput = z.infer<typeof uploadCustomerPhotoSchema>;

export const updateCustomerPreferencesSchema = z
  .object({
    preferredLanguage: z.string().trim().min(2).max(10).optional(),
    promotionalNotifications: z.boolean().optional(),
  })
  .strict();

export type UpdateCustomerPreferencesInput = z.infer<typeof updateCustomerPreferencesSchema>;

export const customerAccountDeletionRequestSchema = z.object({
  confirmation: z.literal('DELETE', {
    errorMap: () => ({ message: 'Confirmation must be exactly "DELETE"' }),
  }),
  reason: z.string().trim().max(500).optional(),
});

export type CustomerAccountDeletionRequestInput = z.infer<
  typeof customerAccountDeletionRequestSchema
>;

export const adminCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'pending']).optional(),
});

export type AdminCustomersQueryInput = z.infer<typeof adminCustomersQuerySchema>;
