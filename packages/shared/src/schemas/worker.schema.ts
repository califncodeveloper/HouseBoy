import { z } from 'zod';
import {
  WORKER_ALLOWED_DOCUMENT_MIME_TYPES,
  WORKER_DOCUMENT_TYPES,
  WORKER_MAX_DOCUMENT_SIZE_BYTES,
  WORKER_VERIFICATION_STATUSES,
} from '../constants';

const phoneRegex = /^[+]?[0-9]{10,15}$/;

export const createWorkerProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be at most 100 characters'),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Phone number must be 10 to 15 digits (optional + prefix)'),
  avatarUrl: z
    .string()
    .trim()
    .url('Avatar URL must be a valid URL')
    .max(512)
    .optional()
    .nullable(),
  bio: z
    .string()
    .trim()
    .min(10, 'Professional summary must be at least 10 characters')
    .max(1500, 'Professional summary must be at most 1500 characters'),
  experienceYears: z.coerce
    .number()
    .min(0, 'Experience years cannot be negative')
    .max(60, 'Experience years cannot exceed 60'),
  serviceIds: z
    .array(z.string().uuid('Each serviceId must be a valid UUID'))
    .min(1, 'Select at least one active service skill')
    .max(25, 'You can select up to 25 services'),
});

export type CreateWorkerProfileInput = z.infer<typeof createWorkerProfileSchema>;

export const updateWorkerProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must be at most 100 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Phone number must be 10 to 15 digits (optional + prefix)')
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .url('Avatar URL must be a valid URL')
      .max(512)
      .optional()
      .nullable(),
    bio: z
      .string()
      .trim()
      .min(10, 'Professional summary must be at least 10 characters')
      .max(1500, 'Professional summary must be at most 1500 characters')
      .optional(),
    experienceYears: z.coerce
      .number()
      .min(0, 'Experience years cannot be negative')
      .max(60, 'Experience years cannot exceed 60')
      .optional(),
    isAvailable: z.boolean().optional(),
    serviceIds: z
      .array(z.string().uuid('Each serviceId must be a valid UUID'))
      .min(1, 'Select at least one active service skill')
      .max(25, 'You can select up to 25 services')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export type UpdateWorkerProfileInput = z.infer<typeof updateWorkerProfileSchema>;

export const uploadWorkerDocumentSchema = z.object({
  documentType: z.enum(WORKER_DOCUMENT_TYPES, {
    errorMap: () => ({ message: 'Invalid verification document type' }),
  }),
  documentNumber: z
    .string()
    .trim()
    .min(4, 'Document number must be at least 4 characters')
    .max(50, 'Document number must be at most 50 characters')
    .optional(),
  fileName: z
    .string()
    .trim()
    .min(1, 'File name is required')
    .max(180, 'File name is too long'),
  mimeType: z.enum(WORKER_ALLOWED_DOCUMENT_MIME_TYPES, {
    errorMap: () => ({
      message: 'Unsupported file type. Allowed types: JPEG, PNG, PDF',
    }),
  }),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .positive('File must not be empty')
    .max(
      WORKER_MAX_DOCUMENT_SIZE_BYTES,
      `File size must not exceed ${Math.round(WORKER_MAX_DOCUMENT_SIZE_BYTES / (1024 * 1024))} MB`
    ),
  contentBase64: z
    .string()
    .trim()
    .min(8, 'Document file content is required')
    .max(10_000_000, 'Encoded document payload exceeds maximum size'),
});

export type UploadWorkerDocumentInput = z.infer<typeof uploadWorkerDocumentSchema>;

export const adminWorkersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  verificationStatus: z.enum(WORKER_VERIFICATION_STATUSES).optional(),
  serviceId: z.string().uuid().optional(),
  isAvailable: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export type AdminWorkersQueryInput = z.infer<typeof adminWorkersQuerySchema>;

export const adminWorkerIdParamsSchema = z.object({
  id: z.string().uuid('Worker profile ID must be a valid UUID'),
});

export type AdminWorkerIdParams = z.infer<typeof adminWorkerIdParamsSchema>;

export const adminWorkerApproveSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export type AdminWorkerApproveInput = z.infer<typeof adminWorkerApproveSchema>;

export const adminWorkerReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'A reason of at least 5 characters is required')
    .max(500, 'Reason must be at most 500 characters'),
});

export type AdminWorkerReasonInput = z.infer<typeof adminWorkerReasonSchema>;

export const workerJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  filter: z.enum(['upcoming', 'in_progress', 'completed', 'cancelled', 'all']).optional(),
  status: z.string().optional(),
});

export type WorkerJobsQueryInput = z.infer<typeof workerJobsQuerySchema>;
