import { z } from 'zod';
import { PricingModel } from '../enums/pricing-model.enum';

export const getServiceCategoriesQuerySchema = z.object({
  includeServicesCount: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val !== 'false'),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
});

export type GetServiceCategoriesQuery = z.infer<typeof getServiceCategoriesQuerySchema>;

export const getServicesQuerySchema = z.object({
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
    .refine((val) => !isNaN(val) && val >= 1 && val <= 50, {
      message: 'Limit must be an integer between 1 and 50',
    }),
  category: z.string().trim().min(1).optional(),
  categoryId: z.string().trim().uuid().optional(),
  categorySlug: z.string().trim().min(1).optional(),
  search: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  pricingModel: z.nativeEnum(PricingModel).optional(),
  sort: z.enum(['name', 'duration', 'createdAt']).optional(),
  sortBy: z.enum(['name', 'duration', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  order: z.enum(['asc', 'desc']).optional(),
});

export type GetServicesQuery = z.infer<typeof getServicesQuerySchema>;

export const getServiceByIdParamsSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, { message: 'Service identifier must not be empty' })
    .max(80, { message: 'Service identifier must not exceed 80 characters' }),
});

export type GetServiceByIdParams = z.infer<typeof getServiceByIdParamsSchema>;

export const getPopularServicesQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .default('6')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1 && val <= 20, {
      message: 'Limit must be an integer between 1 and 20',
    }),
});

export type GetPopularServicesQuery = z.infer<typeof getPopularServicesQuerySchema>;

// ============================================================================
// Stage 8.4.4: Admin Service Management Zod Schemas
// ============================================================================

export const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const adminCreateCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100),
  slug: z
    .string()
    .trim()
    .regex(slugRegex, 'Slug must contain only lowercase alphanumeric characters and hyphens')
    .max(60)
    .optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  iconUrl: z.string().trim().max(512).optional().nullable(),
  displayOrder: z.number().int().min(0).default(0).optional(),
  isActive: z.boolean().default(true).optional(),
});

export type AdminCreateCategoryInputSchema = z.infer<typeof adminCreateCategorySchema>;

export const adminUpdateCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100).optional(),
  slug: z
    .string()
    .trim()
    .regex(slugRegex, 'Slug must contain only lowercase alphanumeric characters and hyphens')
    .max(60)
    .optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  iconUrl: z.string().trim().max(512).optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export type AdminUpdateCategoryInputSchema = z.infer<typeof adminUpdateCategorySchema>;

export const adminCategoryFilterSchema = z.object({
  isActive: z
    .enum(['true', 'false', 'all'])
    .optional()
    .default('all'),
});

export type AdminCategoryFilterSchema = z.infer<typeof adminCategoryFilterSchema>;

export const adminCreateServiceSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID'),
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(150),
  slug: z
    .string()
    .trim()
    .regex(slugRegex, 'Slug must contain only lowercase alphanumeric characters and hyphens')
    .max(80)
    .optional(),
  shortDescription: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  estimatedDurationMinutes: z.number().int().min(15).max(1440).default(60).optional(),
  minimumDurationMinutes: z.number().int().min(15).max(1440).default(60).optional(),
  isActive: z.boolean().default(true).optional(),
  initialPricing: z
    .object({
      pricingModel: z.nativeEnum(PricingModel),
      basePrice: z.number().min(0, 'Base price must be a non-negative number'),
      currency: z.string().trim().default('INR').optional(),
      taxRatePercent: z.number().min(0).max(100).default(0).optional(),
      effectiveFrom: z.string().datetime().optional(),
      effectiveTo: z.string().datetime().nullable().optional(),
    })
    .optional(),
});

export type AdminCreateServiceInputSchema = z.infer<typeof adminCreateServiceSchema>;

export const adminUpdateServiceSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID').optional(),
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(150).optional(),
  slug: z
    .string()
    .trim()
    .regex(slugRegex, 'Slug must contain only lowercase alphanumeric characters and hyphens')
    .max(80)
    .optional(),
  shortDescription: z.string().trim().max(300).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  estimatedDurationMinutes: z.number().int().min(15).max(1440).optional(),
  minimumDurationMinutes: z.number().int().min(15).max(1440).optional(),
  isActive: z.boolean().optional(),
});

export type AdminUpdateServiceInputSchema = z.infer<typeof adminUpdateServiceSchema>;

export const adminServicesQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .default('1')
    .transform((val) => parseInt(val, 10))
    .refine((v) => !isNaN(v) && v >= 1, { message: 'Page must be >= 1' }),
  limit: z
    .string()
    .optional()
    .default('20')
    .transform((val) => parseInt(val, 10))
    .refine((v) => !isNaN(v) && v >= 1 && v <= 50, { message: 'Limit must be 1-50' }),
  categoryId: z.string().uuid().optional(),
  category: z.string().trim().optional(),
  search: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  isActive: z.enum(['true', 'false', 'all']).optional(),
  pricingModel: z.nativeEnum(PricingModel).optional(),
  sortBy: z.enum(['name', 'duration', 'createdAt', 'updatedAt']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export type AdminServicesQuerySchema = z.infer<typeof adminServicesQuerySchema>;

export const adminCreatePricingSchema = z.object({
  pricingModel: z.nativeEnum(PricingModel),
  basePrice: z.number().min(0, 'Base price must be a non-negative number'),
  currency: z.string().trim().default('INR').optional(),
  taxRatePercent: z.number().min(0).max(100).default(0).optional(),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true).optional(),
});

export type AdminCreatePricingInputSchema = z.infer<typeof adminCreatePricingSchema>;

export const adminUpdatePricingSchema = z.object({
  basePrice: z.number().min(0, 'Base price must be a non-negative number').optional(),
  currency: z.string().trim().optional(),
  taxRatePercent: z.number().min(0).max(100).optional(),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type AdminUpdatePricingInputSchema = z.infer<typeof adminUpdatePricingSchema>;

