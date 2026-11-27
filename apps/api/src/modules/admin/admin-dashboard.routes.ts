import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../common/middleware/auth.middleware.js';
import { getAdminDashboardStatsHandler } from './admin-dashboard.controller.js';

export const adminDashboardRouter: Router = Router();

adminDashboardRouter.use(requireAuth, requireAdmin);

/**
 * GET /api/v1/admin/dashboard/stats
 * Securely retrieves database-backed live stats for the admin dashboard.
 */
adminDashboardRouter.get('/stats', getAdminDashboardStatsHandler);
