import { Router } from 'express';
import { bookingIdParamsSchema } from '@house-boy/shared';
import { requireActiveUser, requireApprovedWorker, requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  createWorkerProfileSchema,
  updateWorkerProfileSchema,
  uploadWorkerDocumentSchema,
  setWeeklyAvailabilitySchema,
  createAvailabilityExceptionSchema,
  updateAvailabilityExceptionSchema,
  exceptionIdParamSchema,
  availabilityQuerySchema,
  getWorkerReviewsQuerySchema,
} from '@house-boy/shared';
import { getWorkerReviewsHandler } from '../reviews/reviews.controller.js';
import {
  createMyWorkerProfileHandler,
  getMyVerificationHandler,
  getMyVerificationStatusHandler,
  getMyWorkerProfileHandler,
  updateMyWorkerProfileHandler,
  uploadMyVerificationDocumentHandler,
} from './workers.controller.js';
import {
  getMyAvailabilityHandler,
  updateMyAvailabilityHandler,
  getMyExceptionsHandler,
  createMyExceptionHandler,
  updateMyExceptionHandler,
  deleteMyExceptionHandler,
} from './worker-availability.controller.js';
import {
  getWorkerDashboardSummaryHandler,
  getWorkerTodayScheduleHandler,
  getWorkerUpcomingJobsHandler,
  getWorkerJobsHandler,
  getWorkerJobHistoryHandler,
  getWorkerOffersHandler,
  getOpenJobsHandler,
  claimOpenJobHandler,
} from './worker-dashboard.controller.js';
import { adminWorkersRouter } from './admin-workers.routes.js';

export const workersRouter: Router = Router();

workersRouter.use(requireAuth, requireActiveUser);

// Dashboard & Job Management (Stage 8.6.3)
workersRouter.get('/dashboard', getWorkerDashboardSummaryHandler);
workersRouter.get('/dashboard/today', requireApprovedWorker, getWorkerTodayScheduleHandler);
workersRouter.get('/dashboard/upcoming', requireApprovedWorker, getWorkerUpcomingJobsHandler);
workersRouter.get('/offers', requireApprovedWorker, getWorkerOffersHandler);
workersRouter.get('/open-jobs', requireApprovedWorker, getOpenJobsHandler);
workersRouter.post(
  '/open-jobs/:id/claim',
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema }),
  claimOpenJobHandler
);
workersRouter.get('/jobs', requireApprovedWorker, getWorkerJobsHandler);
workersRouter.get('/jobs/history', requireApprovedWorker, getWorkerJobHistoryHandler);

workersRouter.get('/profile', getMyWorkerProfileHandler);

workersRouter.post(
  '/profile',
  validateRequest({ body: createWorkerProfileSchema }),
  createMyWorkerProfileHandler
);

workersRouter.patch(
  '/profile',
  validateRequest({ body: updateWorkerProfileSchema }),
  updateMyWorkerProfileHandler
);

workersRouter.get('/verification', getMyVerificationHandler);

workersRouter.post(
  '/verification/documents',
  validateRequest({ body: uploadWorkerDocumentSchema }),
  uploadMyVerificationDocumentHandler
);

workersRouter.get('/verification/status', getMyVerificationStatusHandler);

// Availability & Schedule Management (Stage 8.6.2)
workersRouter.get('/availability', getMyAvailabilityHandler);
workersRouter.put(
  '/availability',
  validateRequest({ body: setWeeklyAvailabilitySchema }),
  updateMyAvailabilityHandler
);
workersRouter.get(
  '/availability/exceptions',
  validateRequest({ query: availabilityQuerySchema }),
  getMyExceptionsHandler
);
workersRouter.post(
  '/availability/exceptions',
  validateRequest({ body: createAvailabilityExceptionSchema }),
  createMyExceptionHandler
);
workersRouter.patch(
  '/availability/exceptions/:id',
  validateRequest({ params: exceptionIdParamSchema, body: updateAvailabilityExceptionSchema }),
  updateMyExceptionHandler
);
workersRouter.delete(
  '/availability/exceptions/:id',
  validateRequest({ params: exceptionIdParamSchema }),
  deleteMyExceptionHandler
);

// Worker Reviews (Stage 9.2)
workersRouter.get(
  '/:id/reviews',
  validateRequest({ query: getWorkerReviewsQuerySchema }),
  getWorkerReviewsHandler
);


export { adminWorkersRouter };
