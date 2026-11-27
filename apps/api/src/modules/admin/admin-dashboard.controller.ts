import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendSuccess } from '../../common/utils/response.js';
import { getAdminDashboardStats } from './admin-dashboard.service.js';

/**
 * GET /api/v1/admin/dashboard/stats
 * Handler for admin live statistics retrieval.
 */
export async function getAdminDashboardStatsHandler(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await getAdminDashboardStats();
    sendSuccess(res, 'Admin dashboard statistics retrieved successfully', stats, 200);
  } catch (error) {
    next(error);
  }
}
