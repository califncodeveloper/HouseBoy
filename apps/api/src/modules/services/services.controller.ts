import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginatedSuccess } from '../../common/utils/response.js';
import {
  getActiveCategories,
  getServices,
  getServiceByIdOrSlug,
  getPopularServices,
} from './services.service.js';
import type {
  GetServiceCategoriesQuery,
  GetServicesQuery,
  GetPopularServicesQuery,
  GetServiceByIdParams,
} from './services.schema.js';

/**
 * GET /api/v1/services/categories
 * Retrieves active service categories.
 */
export async function getCategoriesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetServiceCategoriesQuery;
    const categories = await getActiveCategories(query);
    sendSuccess(res, 'Service categories retrieved successfully', categories, 200);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/services
 * Retrieves paginated service catalogue with filtering and search.
 */
export async function getServicesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetServicesQuery;
    const { items, pagination } = await getServices(query);
    sendPaginatedSuccess(res, 'Services retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/services/popular
 * Retrieves popular active services.
 */
export async function getPopularServicesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetPopularServicesQuery;
    const limit = query.limit ?? 6;
    const popularServices = await getPopularServices(limit);
    sendSuccess(res, 'Popular services retrieved successfully', popularServices, 200);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/services/:id
 * Retrieves service details by UUID or slug.
 */
export async function getServiceByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params = req.params as unknown as GetServiceByIdParams;
    const service = await getServiceByIdOrSlug(params.id);
    sendSuccess(res, 'Service details retrieved successfully', service, 200);
  } catch (error) {
    next(error);
  }
}
