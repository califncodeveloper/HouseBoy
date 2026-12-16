import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables before validation
dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    HOST: z.string().default('0.0.0.0'),
    API_PREFIX: z.string().default('/api/v1'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string().optional(),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000,http://localhost:5173')
      .transform((val) =>
        val
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      ),
    FIREBASE_PROJECT_ID: z.string().optional(),
    FIREBASE_CLIENT_EMAIL: z.string().optional(),
    FIREBASE_STORAGE_BUCKET: z.string().optional(),
    FIREBASE_PRIVATE_KEY: z
      .string()
      .optional()
      .transform((key) => {
        if (!key) return undefined;
        // Clean up quotes and convert escaped newlines
        let cleaned = key.trim();
        if (
          (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
          (cleaned.startsWith("'") && cleaned.endsWith("'"))
        ) {
          cleaned = cleaned.slice(1, -1);
        }
        return cleaned.replace(/\\n/g, '\n');
      }),
    PAYMENT_MODE: z.enum(['mock', 'razorpay']).default('mock'),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    // Pilot service area (Chennai). Comma-separated pincodes, or * for everywhere. Pending client verification.
    SERVICEABLE_PINCODES: z
      .string()
      .default('600004,600005,600006,600008,600010,600014,600017,600018,600020,600028,600030,600034')
      .transform((val) =>
        val
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
      ),
  })
  .superRefine((data, ctx) => {
    // In production, required configurations must be strictly enforced
    if (data.NODE_ENV === 'production') {
      if (data.PAYMENT_MODE === 'mock') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['PAYMENT_MODE'],
          message: 'PAYMENT_MODE=mock is strictly prohibited in production environment',
        });
      }
      if (data.PAYMENT_MODE === 'razorpay') {
        if (!data.RAZORPAY_KEY_ID) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['RAZORPAY_KEY_ID'],
            message: 'RAZORPAY_KEY_ID is required when PAYMENT_MODE=razorpay in production',
          });
        }
        if (!data.RAZORPAY_KEY_SECRET) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['RAZORPAY_KEY_SECRET'],
            message: 'RAZORPAY_KEY_SECRET is required when PAYMENT_MODE=razorpay in production',
          });
        }
      }
      if (!data.DATABASE_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DATABASE_URL'],
          message: 'DATABASE_URL is required in production environment',
        });
      }
      if (!data.FIREBASE_PROJECT_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['FIREBASE_PROJECT_ID'],
          message: 'FIREBASE_PROJECT_ID is required in production environment',
        });
      }
      if (!data.FIREBASE_CLIENT_EMAIL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['FIREBASE_CLIENT_EMAIL'],
          message: 'FIREBASE_CLIENT_EMAIL is required in production environment',
        });
      }
      if (!data.FIREBASE_PRIVATE_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['FIREBASE_PRIVATE_KEY'],
          message: 'FIREBASE_PRIVATE_KEY is required in production environment',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown> = process.env): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formattedErrors = result.error.errors
      .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
      .join('\n');
    console.error(`\n❌ Invalid Environment Configuration:\n${formattedErrors}\n`);
    throw new Error('Environment validation failed');
  }

  return result.data;
}

export const env = validateEnv();
