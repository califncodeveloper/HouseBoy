import type { Response, NextFunction } from 'express';
import type { AdminCustomersQueryInput } from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendSuccess, sendPaginatedSuccess } from '../../common/utils/response.js';
import { listAdminCustomers, getAdminCustomerById } from './admin-customers.service.js';

export async function listAdminCustomersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as AdminCustomersQueryInput;
    const result = await listAdminCustomers(query);
    sendPaginatedSuccess(res, 'Customers retrieved successfully', result.items, result.pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminCustomerByIdHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerId = String(req.params.id);
    const result = await getAdminCustomerById(customerId);
    sendSuccess(res, 'Customer details retrieved successfully', result, 200);
  } catch (error) {
    next(error);
  }
}
