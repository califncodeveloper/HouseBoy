import type { Request, Response, NextFunction } from 'express';
import { sendSuccess, sendPaginatedSuccess } from '../../common/utils/response.js';
import {
  adminGetCategories,
  adminCreateCategory,
  adminUpdateCategory,
  adminToggleCategoryStatus,
  adminGetServices,
  adminGetServiceDetail,
  adminCreateService,
  adminUpdateService,
  adminToggleServiceStatus,
  adminGetServicePricing,
  adminCreateServicePricing,
  adminUpdateServicePricing,
} from './admin-services.service.js';
import type {
  AdminCreateCategoryInput,
  AdminUpdateCategoryInput,
  AdminCreateServiceInput,
  AdminUpdateServiceInput,
  AdminCreatePricingInput,
  AdminUpdatePricingInput,
  AdminServicesQuerySchema,
} from '@house-boy/shared';

// ============================================================================
// Categories Handlers
// ============================================================================

export async function adminGetCategoriesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const isActiveFilter = req.query.isActive as 'true' | 'false' | 'all' | undefined;
    const categories = await adminGetCategories(isActiveFilter);
    sendSuccess(res, 'Admin categories retrieved successfully', categories, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminCreateCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as AdminCreateCategoryInput;
    const category = await adminCreateCategory(body);
    sendSuccess(res, 'Category created successfully', category, 201);
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id as string;
    const body = req.body as AdminUpdateCategoryInput;
    const category = await adminUpdateCategory(id, body);
    sendSuccess(res, 'Category updated successfully', category, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminDeactivateCategoryHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id as string;
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : false;
    const category = await adminToggleCategoryStatus(id, isActive);
    sendSuccess(
      res,
      isActive ? 'Category activated successfully' : 'Category deactivated successfully',
      category,
      200
    );
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Services Handlers
// ============================================================================

export async function adminGetServicesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as AdminServicesQuerySchema;
    const { items, pagination } = await adminGetServices(query);
    sendPaginatedSuccess(res, 'Admin services retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminGetServiceDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id as string;
    const service = await adminGetServiceDetail(id);
    sendSuccess(res, 'Service details retrieved successfully', service, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminCreateServiceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as AdminCreateServiceInput;
    const service = await adminCreateService(body);
    sendSuccess(res, 'Service created successfully', service, 201);
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateServiceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id as string;
    const body = req.body as AdminUpdateServiceInput;
    const service = await adminUpdateService(id, body);
    sendSuccess(res, 'Service updated successfully', service, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminDeactivateServiceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = req.params.id as string;
    const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : false;
    const service = await adminToggleServiceStatus(id, isActive);
    sendSuccess(
      res,
      isActive ? 'Service activated successfully' : 'Service deactivated successfully',
      service,
      200
    );
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Pricing Handlers
// ============================================================================

export async function adminGetServicePricingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const serviceId = req.params.id as string;
    const pricings = await adminGetServicePricing(serviceId);
    sendSuccess(res, 'Service pricing tiers retrieved successfully', pricings, 200);
  } catch (error) {
    next(error);
  }
}

export async function adminCreateServicePricingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const serviceId = req.params.id as string;
    const body = req.body as AdminCreatePricingInput;
    const pricing = await adminCreateServicePricing(serviceId, body);
    sendSuccess(res, 'Service pricing tier created successfully', pricing, 201);
  } catch (error) {
    next(error);
  }
}

export async function adminUpdateServicePricingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const pricingId = req.params.pricingId as string;
    const body = req.body as AdminUpdatePricingInput;
    const pricing = await adminUpdateServicePricing(pricingId, body);
    sendSuccess(res, 'Service pricing tier updated successfully', pricing, 200);
  } catch (error) {
    next(error);
  }
}
