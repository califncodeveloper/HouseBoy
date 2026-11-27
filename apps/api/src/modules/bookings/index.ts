import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  assignWorkerSchema,
  bookingIdParamsSchema,
  cancelBookingSchema,
  createBookingSchema,
  getAvailableDatesQuerySchema,
  getAvailableSlotsQuerySchema,
  getBookingsQuerySchema,
  getEligibleWorkersQuerySchema,
  rejectOfferSchema,
  rescheduleBookingSchema,
  updateBookingStatusSchema,
  validateBookingScheduleSchema,
} from '@house-boy/shared';
import {
  requireActiveUser,
  requireAdmin,
  requireApprovedWorker,
  requireAuth,
  requireRole,
} from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  acceptWorkerOfferHandler,
  assignWorkerHandler,
  cancelBookingHandler,
  completeWorkerServiceHandler,
  createBookingHandler,
  getAdminBookingOverviewHandler,
  getAvailableDatesHandler,
  getAvailableSlotsHandler,
  getBookingAssignmentsHandler,
  getBookingByIdHandler,
  getBookingReviewHandler,
  getBookingStatusHistoryHandler,
  getUpcomingBookingsHandler,
  listAdminBookingsHandler,
  listCustomerBookingsHandler,
  listEligibleWorkersHandler,
  listWorkerAssignedBookingsHandler,
  listWorkerOffersHandler,
  rejectWorkerOfferHandler,
  rescheduleBookingHandler,
  startWorkerServiceHandler,
  updateBookingStatusAdminHandler,
  updateBookingStatusWorkerHandler,
  validateBookingScheduleHandler,
} from './bookings.controller.js';

export const bookingsRouter: Router = Router();

const customerOnly = [requireAuth, requireActiveUser, requireRole(Role.customer)];

// Static routes MUST be mounted before /:id to avoid route shadowing
bookingsRouter.get(
  '/available-dates',
  ...customerOnly,
  validateRequest({ query: getAvailableDatesQuerySchema }),
  getAvailableDatesHandler
);

bookingsRouter.get(
  '/available-slots',
  ...customerOnly,
  validateRequest({ query: getAvailableSlotsQuerySchema }),
  getAvailableSlotsHandler
);

bookingsRouter.post(
  '/validate-schedule',
  ...customerOnly,
  validateRequest({ body: validateBookingScheduleSchema }),
  validateBookingScheduleHandler
);

bookingsRouter.get(
  '/review',
  ...customerOnly,
  validateRequest({ query: validateBookingScheduleSchema }),
  getBookingReviewHandler
);

bookingsRouter.get('/upcoming', ...customerOnly, getUpcomingBookingsHandler);

// Admin routes
bookingsRouter.get(
  '/admin/overview',
  requireAuth,
  requireAdmin,
  getAdminBookingOverviewHandler
);

bookingsRouter.get(
  '/admin/eligible-workers',
  requireAuth,
  requireAdmin,
  validateRequest({ query: getEligibleWorkersQuerySchema }),
  listEligibleWorkersHandler
);

bookingsRouter.get(
  '/admin',
  requireAuth,
  requireAdmin,
  validateRequest({ query: getBookingsQuerySchema }),
  listAdminBookingsHandler
);

// Worker routes
bookingsRouter.get(
  '/worker/offers',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ query: getBookingsQuerySchema }),
  listWorkerOffersHandler
);

bookingsRouter.get(
  '/worker/assigned',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ query: getBookingsQuerySchema }),
  listWorkerAssignedBookingsHandler
);

// Customer booking CRUD
bookingsRouter.post(
  '/',
  ...customerOnly,
  validateRequest({ body: createBookingSchema }),
  createBookingHandler
);

bookingsRouter.get(
  '/',
  ...customerOnly,
  validateRequest({ query: getBookingsQuerySchema }),
  listCustomerBookingsHandler
);

bookingsRouter.get(
  '/:id',
  requireAuth,
  requireActiveUser,
  validateRequest({ params: bookingIdParamsSchema }),
  getBookingByIdHandler
);

bookingsRouter.get(
  '/:id/status-history',
  requireAuth,
  requireActiveUser,
  validateRequest({ params: bookingIdParamsSchema }),
  getBookingStatusHistoryHandler
);

bookingsRouter.get(
  '/:id/assignments',
  requireAuth,
  requireAdmin,
  validateRequest({ params: bookingIdParamsSchema }),
  getBookingAssignmentsHandler
);

bookingsRouter.patch(
  '/:id/cancel',
  ...customerOnly,
  validateRequest({ params: bookingIdParamsSchema, body: cancelBookingSchema }),
  cancelBookingHandler
);

bookingsRouter.post(
  '/:id/cancel',
  ...customerOnly,
  validateRequest({ params: bookingIdParamsSchema, body: cancelBookingSchema }),
  cancelBookingHandler
);

bookingsRouter.post(
  '/:id/reschedule',
  ...customerOnly,
  validateRequest({ params: bookingIdParamsSchema, body: rescheduleBookingSchema }),
  rescheduleBookingHandler
);

bookingsRouter.patch(
  '/:id/reschedule',
  ...customerOnly,
  validateRequest({ params: bookingIdParamsSchema, body: rescheduleBookingSchema }),
  rescheduleBookingHandler
);

// Admin & Worker mutations
bookingsRouter.patch(
  '/:id/status',
  requireAuth,
  requireAdmin,
  validateRequest({ params: bookingIdParamsSchema, body: updateBookingStatusSchema }),
  updateBookingStatusAdminHandler
);

bookingsRouter.post(
  '/:id/assign',
  requireAuth,
  requireAdmin,
  validateRequest({ params: bookingIdParamsSchema, body: assignWorkerSchema }),
  assignWorkerHandler
);

bookingsRouter.post(
  '/:id/worker-accept',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema }),
  acceptWorkerOfferHandler
);

bookingsRouter.post(
  '/:id/worker-reject',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema, body: rejectOfferSchema }),
  rejectWorkerOfferHandler
);

bookingsRouter.post(
  '/:id/worker-start',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema }),
  startWorkerServiceHandler
);

bookingsRouter.post(
  '/:id/worker-complete',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema }),
  completeWorkerServiceHandler
);

bookingsRouter.patch(
  '/:id/worker-status',
  requireAuth,
  requireApprovedWorker,
  validateRequest({ params: bookingIdParamsSchema, body: updateBookingStatusSchema }),
  updateBookingStatusWorkerHandler
);
