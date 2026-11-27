import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../../common/middleware/auth.middleware.js';
import {
  exportReportCsvHandler,
  getBookingReportsHandler,
  getCategoryReportsHandler,
  getRegistrationReportsHandler,
  getReportsOverviewHandler,
  getRevenueReportsHandler,
  getWorkerReportsHandler,
} from './admin-reports.controller.js';

export const adminReportsRouter: Router = Router();

// Enforce authentication & admin authorization on all reporting endpoints
adminReportsRouter.use(requireAuth, requireAdmin);

/**
 * GET /api/v1/admin/reports/overview
 * Platform summary metrics for selected date range
 */
adminReportsRouter.get('/overview', getReportsOverviewHandler);

/**
 * GET /api/v1/admin/reports/bookings
 * Booking volume, status distribution, and creation/completion trends
 */
adminReportsRouter.get('/bookings', getBookingReportsHandler);

/**
 * GET /api/v1/admin/reports/registrations
 * Customer & worker registration metrics and verification distribution
 */
adminReportsRouter.get('/registrations', getRegistrationReportsHandler);

/**
 * GET /api/v1/admin/reports/revenue
 * Real production captured revenue, transaction counts, and payment breakdowns
 */
adminReportsRouter.get('/revenue', getRevenueReportsHandler);

/**
 * GET /api/v1/admin/reports/services
 * Service category performance and booking share
 */
adminReportsRouter.get('/services', getCategoryReportsHandler);

/**
 * GET /api/v1/admin/reports/workers
 * Genuine worker activity, completion, cancellation, and rating metrics
 */
adminReportsRouter.get('/workers', getWorkerReportsHandler);

/**
 * GET /api/v1/admin/reports/export/:type
 * GET /api/v1/admin/reports/export?type=...
 * Server-side CSV file generation with formula-injection protection
 */
adminReportsRouter.get('/export/:type', exportReportCsvHandler);
adminReportsRouter.get('/export', exportReportCsvHandler);
