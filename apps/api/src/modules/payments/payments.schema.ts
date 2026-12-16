import { z } from 'zod';

export const initiatePaymentSchema = z.object({
  bookingId: z.string().uuid({ message: 'Valid booking UUID is required' }),
});

export const processDemoPaymentSchema = z.object({
  bookingId: z.string().uuid({ message: 'Valid booking UUID is required' }),
  simulatedOutcome: z
    .enum(['success', 'failure', 'pending'], {
      errorMap: () => ({ message: "simulatedOutcome must be 'success', 'failure', or 'pending'" }),
    })
    .default('success'),
  idempotencyKey: z
    .string()
    .min(8, { message: 'idempotencyKey must be at least 8 characters' })
    .max(100, { message: 'idempotencyKey cannot exceed 100 characters' }),
});

export const verifyRazorpayPaymentSchema = z.object({
  bookingId: z.string().uuid({ message: 'Valid booking UUID is required' }),
  razorpayOrderId: z.string().min(5).max(128),
  razorpayPaymentId: z.string().min(5).max(128),
  razorpaySignature: z.string().min(10).max(255),
});

export const bookingIdParamSchema = z.object({
  bookingId: z.string().uuid({ message: 'Valid booking UUID is required' }),
});

export const adminTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  type: z.enum(['all', 'demo', 'real']).optional().default('all'),
  status: z.enum(['all', 'captured', 'failed', 'initiated', 'authorized']).optional().default('all'),
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type ProcessDemoPaymentInput = z.infer<typeof processDemoPaymentSchema>;
export type VerifyRazorpayPaymentInput = z.infer<typeof verifyRazorpayPaymentSchema>;
export type AdminTransactionsQueryInput = z.infer<typeof adminTransactionsQuerySchema>;
