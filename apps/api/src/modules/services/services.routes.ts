import { Router } from 'express';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  getServiceCategoriesQuerySchema,
  getServicesQuerySchema,
  getPopularServicesQuerySchema,
  getServiceByIdParamsSchema,
} from './services.schema.js';
import {
  getCategoriesHandler,
  getServicesHandler,
  getPopularServicesHandler,
  getServiceByIdHandler,
} from './services.controller.js';
import { adminServicesRouter } from './admin-services.routes.js';

export const servicesRouter: Router = Router();

/**
 * Admin protected routes alias: /api/v1/services/admin/*
 */
servicesRouter.use('/admin', adminServicesRouter);

/**
 * GET /api/v1/services/categories
 * Public read-only: Retrieves active service categories.
 */
servicesRouter.get(
  '/categories',
  validateRequest({ query: getServiceCategoriesQuerySchema }),
  getCategoriesHandler
);

/**
 * GET /api/v1/services/popular
 * Public read-only: Retrieves popular active services (mounted before /:id to prevent route shadowing).
 */
servicesRouter.get(
  '/popular',
  validateRequest({ query: getPopularServicesQuerySchema }),
  getPopularServicesHandler
);

/**
 * GET /api/v1/services
 * Public read-only: Retrieves paginated service catalogue.
 */
servicesRouter.get(
  '/',
  validateRequest({ query: getServicesQuerySchema }),
  getServicesHandler
);

/**
 * GET /api/v1/services/:id
 * Public read-only: Retrieves service details by UUID or unique slug.
 */
servicesRouter.get(
  '/:id',
  validateRequest({ params: getServiceByIdParamsSchema }),
  getServiceByIdHandler
);
