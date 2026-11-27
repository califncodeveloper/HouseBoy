import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  adminCreateCategorySchema,
  adminUpdateCategorySchema,
  adminCategoryFilterSchema,
  adminCreateServiceSchema,
  adminUpdateServiceSchema,
  adminServicesQuerySchema,
  adminCreatePricingSchema,
  adminUpdatePricingSchema,
} from '@house-boy/shared';
import {
  adminGetCategoriesHandler,
  adminCreateCategoryHandler,
  adminUpdateCategoryHandler,
  adminDeactivateCategoryHandler,
  adminGetServicesHandler,
  adminGetServiceDetailHandler,
  adminCreateServiceHandler,
  adminUpdateServiceHandler,
  adminDeactivateServiceHandler,
  adminGetServicePricingHandler,
  adminCreateServicePricingHandler,
  adminUpdateServicePricingHandler,
} from './admin-services.controller.js';

export const adminServicesRouter: Router = Router();

// Apply admin authentication to all routes in this router
adminServicesRouter.use(requireAuth, requireAdmin);

const idParamSchema = z.object({
  id: z.string().trim().min(1, 'ID must not be empty').max(80),
});

const pricingParamSchema = z.object({
  pricingId: z.string().trim().min(1, 'Pricing ID must not be empty').max(80),
});

const toggleStatusBodySchema = z.object({
  isActive: z.boolean(),
});

// ============================================================================
// Categories Routes
// ============================================================================

adminServicesRouter.get(
  '/categories',
  validateRequest({ query: adminCategoryFilterSchema }),
  adminGetCategoriesHandler
);

adminServicesRouter.post(
  '/categories',
  validateRequest({ body: adminCreateCategorySchema }),
  adminCreateCategoryHandler
);

adminServicesRouter.patch(
  '/categories/:id',
  validateRequest({ params: idParamSchema, body: adminUpdateCategorySchema }),
  adminUpdateCategoryHandler
);

adminServicesRouter.patch(
  '/categories/:id/status',
  validateRequest({ params: idParamSchema, body: toggleStatusBodySchema }),
  adminDeactivateCategoryHandler
);

// ============================================================================
// Pricing Tiers Updates (must come before /services/:id to prevent route shadowing)
// ============================================================================

adminServicesRouter.patch(
  '/pricing/:pricingId',
  validateRequest({ params: pricingParamSchema, body: adminUpdatePricingSchema }),
  adminUpdateServicePricingHandler
);

// ============================================================================
// Services Routes
// ============================================================================

adminServicesRouter.get(
  '/',
  validateRequest({ query: adminServicesQuerySchema }),
  adminGetServicesHandler
);

adminServicesRouter.post(
  '/',
  validateRequest({ body: adminCreateServiceSchema }),
  adminCreateServiceHandler
);

adminServicesRouter.get(
  '/:id',
  validateRequest({ params: idParamSchema }),
  adminGetServiceDetailHandler
);

adminServicesRouter.patch(
  '/:id',
  validateRequest({ params: idParamSchema, body: adminUpdateServiceSchema }),
  adminUpdateServiceHandler
);

adminServicesRouter.patch(
  '/:id/status',
  validateRequest({ params: idParamSchema, body: toggleStatusBodySchema }),
  adminDeactivateServiceHandler
);

// ============================================================================
// Service Pricing Listing & Creation
// ============================================================================

adminServicesRouter.get(
  '/:id/pricing',
  validateRequest({ params: idParamSchema }),
  adminGetServicePricingHandler
);

adminServicesRouter.post(
  '/:id/pricing',
  validateRequest({ params: idParamSchema, body: adminCreatePricingSchema }),
  adminCreateServicePricingHandler
);
