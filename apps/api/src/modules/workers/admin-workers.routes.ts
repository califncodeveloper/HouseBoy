import { Router } from 'express';
import { requireAdmin, requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  adminWorkerApproveSchema,
  adminWorkerIdParamsSchema,
  adminWorkerReasonSchema,
  adminWorkersQuerySchema,
  availabilityQuerySchema,
} from '@house-boy/shared';
import {
  approveAdminWorkerHandler,
  getAdminWorkerDetailHandler,
  getAdminWorkerDocumentsHandler,
  listAdminWorkersHandler,
  rejectAdminWorkerHandler,
  suspendAdminWorkerHandler,
} from './admin-workers.controller.js';
import {
  getAdminWorkerAvailabilityHandler,
  getAdminWorkerExceptionsHandler,
  getAdminWorkerAvailabilityOverviewHandler,
} from './worker-availability.controller.js';

export const adminWorkersRouter: Router = Router();

adminWorkersRouter.use(requireAuth, requireAdmin);

adminWorkersRouter.get(
  '/',
  validateRequest({ query: adminWorkersQuerySchema }),
  listAdminWorkersHandler
);

adminWorkersRouter.get(
  '/:id',
  validateRequest({ params: adminWorkerIdParamsSchema }),
  getAdminWorkerDetailHandler
);

adminWorkersRouter.get(
  '/:id/documents',
  validateRequest({ params: adminWorkerIdParamsSchema }),
  getAdminWorkerDocumentsHandler
);

// Admin availability endpoints (Read-only)
adminWorkersRouter.get(
  '/:id/availability',
  validateRequest({ params: adminWorkerIdParamsSchema }),
  getAdminWorkerAvailabilityHandler
);

adminWorkersRouter.get(
  '/:id/availability/overview',
  validateRequest({ params: adminWorkerIdParamsSchema }),
  getAdminWorkerAvailabilityOverviewHandler
);

adminWorkersRouter.get(
  '/:id/availability/exceptions',
  validateRequest({ params: adminWorkerIdParamsSchema, query: availabilityQuerySchema }),
  getAdminWorkerExceptionsHandler
);

adminWorkersRouter.post(
  '/:id/approve',
  validateRequest({ params: adminWorkerIdParamsSchema, body: adminWorkerApproveSchema }),
  approveAdminWorkerHandler
);

adminWorkersRouter.post(
  '/:id/reject',
  validateRequest({ params: adminWorkerIdParamsSchema, body: adminWorkerReasonSchema }),
  rejectAdminWorkerHandler
);

adminWorkersRouter.post(
  '/:id/suspend',
  validateRequest({ params: adminWorkerIdParamsSchema, body: adminWorkerReasonSchema }),
  suspendAdminWorkerHandler
);
