import { z } from 'zod';

/**
 * Zod validation schema for POST /api/v1/auth/sync
 */
export const syncAuthSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { message: 'Full name must be at least 2 characters long' })
    .max(100, { message: 'Full name must not exceed 100 characters' })
    .optional(),
  email: z
    .string()
    .trim()
    .email({ message: 'Invalid email address' })
    .max(255, { message: 'Email must not exceed 255 characters' })
    .optional(),
  phone: z
    .string()
    .trim()
    .min(7, { message: 'Phone number must be at least 7 characters' })
    .max(20, { message: 'Phone number must not exceed 20 characters' })
    .regex(/^\+?[0-9\s-]{7,20}$/, { message: 'Invalid phone number format' })
    .optional()
    .nullable(),
  avatarUrl: z
    .string()
    .trim()
    .url({ message: 'Invalid avatar URL' })
    .max(512, { message: 'Avatar URL must not exceed 512 characters' })
    .optional()
    .nullable(),
  preferredLanguage: z
    .string()
    .trim()
    .min(2, { message: 'Preferred language must be at least 2 characters' })
    .max(10, { message: 'Preferred language must not exceed 10 characters' })
    .optional(),
  emergencyContactName: z
    .string()
    .trim()
    .max(100, { message: 'Emergency contact name must not exceed 100 characters' })
    .optional()
    .nullable(),
  emergencyContactPhone: z
    .string()
    .trim()
    .max(20, { message: 'Emergency contact phone must not exceed 20 characters' })
    .optional()
    .nullable(),
  specialInstructions: z
    .string()
    .trim()
    .max(1000, { message: 'Special instructions must not exceed 1000 characters' })
    .optional()
    .nullable(),
  // Explicit security controls preventing client privilege escalation
  role: z
    .string()
    .refine((val) => val.toLowerCase() !== 'admin', {
      message: 'Admin role cannot be self-assigned or requested via sync endpoint',
    })
    .optional(),
  status: z
    .never({ message: 'Account status cannot be specified or overridden by client' })
    .optional(),
  firebaseUid: z
    .never({ message: 'Firebase UID cannot be specified or overridden by client' })
    .optional(),
});

export type SyncAuthInput = z.infer<typeof syncAuthSchema>;
