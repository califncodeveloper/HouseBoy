import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  createReviewSchema,
  getAdminReviewsQuerySchema,
  getWorkerReviewsQuerySchema,
} from '@house-boy/shared';
import {
  requireActiveUser,
  requireAuth,
  requireRole,
} from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  createReviewHandler,
  getAdminReviewsHandler,
  getBookingReviewEligibilityHandler,
  getWorkerReviewsHandler,
} from './reviews.controller.js';

export const reviewsRouter: Router = Router();

const authenticatedUser = [requireAuth, requireActiveUser];
const customerOnly = [...authenticatedUser, requireRole(Role.customer)];
const adminOnly = [...authenticatedUser, requireRole(Role.admin)];

// POST /api/v1/reviews - Submit a review
reviewsRouter.post(
  '/',
  ...customerOnly,
  validateRequest({ body: createReviewSchema }),
  createReviewHandler
);

// GET /api/v1/reviews/booking/:bookingId - Check eligibility / existing review
reviewsRouter.get(
  '/booking/:bookingId',
  ...authenticatedUser,
  getBookingReviewEligibilityHandler
);

// GET /api/v1/reviews/eligibility/:bookingId - Alias for eligibility check
reviewsRouter.get(
  '/eligibility/:bookingId',
  ...authenticatedUser,
  getBookingReviewEligibilityHandler
);

// GET /api/v1/reviews/worker/:workerId - Get reviews for a worker
reviewsRouter.get(
  '/worker/:workerId',
  ...authenticatedUser,
  validateRequest({ query: getWorkerReviewsQuerySchema }),
  getWorkerReviewsHandler
);

export const adminReviewsRouter: Router = Router();

// GET /api/v1/admin/reviews - Admin list genuine reviews
adminReviewsRouter.get(
  '/',
  ...adminOnly,
  validateRequest({ query: getAdminReviewsQuerySchema }),
  getAdminReviewsHandler
);
