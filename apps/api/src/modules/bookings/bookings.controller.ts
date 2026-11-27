import type { Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import type {
  AssignWorkerInput,
  BookingIdParams,
  CancelBookingInput,
  CreateBookingInput,
  GetAvailableDatesQuery,
  GetAvailableSlotsQuery,
  GetBookingsQuery,
  GetEligibleWorkersQuery,
  RejectOfferInput,
  RescheduleBookingInput,
  UpdateBookingStatusInput,
  ValidateBookingScheduleInput,
} from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendPaginatedSuccess, sendSuccess } from '../../common/utils/response.js';
import { ForbiddenError, UnauthorizedError } from '../../common/errors/app-error.js';
import { resolveCustomerProfileId } from '../customers/customers.service.js';
import {
  acceptWorkerOffer,
  assignWorkerToBooking,
  cancelCustomerBooking,
  completeWorkerService,
  createBooking,
  getAdminBookingOverview,
  getAvailableDates,
  getAvailableSlots,
  getBookingAssignmentsForAdmin,
  getBookingById,
  getBookingStatusHistory,
  getUpcomingCustomerBookings,
  listAdminBookings,
  listCustomerBookings,
  listEligibleWorkersForService,
  listWorkerAssignedBookings,
  listWorkerOffers,
  rejectWorkerOffer,
  rescheduleCustomerBooking,
  startWorkerService,
  updateBookingStatusByAdmin,
  updateBookingStatusByWorker,
  validateBookingSchedule,
} from './bookings.service.js';

async function getCustomerContext(req: AuthenticatedRequest): Promise<{
  userId: string;
  customerProfileId: string;
}> {
  if (!req.dbUser) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  const customerProfileId =
    req.dbUser.customerProfile?.id ?? (await resolveCustomerProfileId(req.dbUser.id));
  return { userId: req.dbUser.id, customerProfileId };
}

export async function getAvailableDatesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetAvailableDatesQuery;
    const customerProfileId = req.dbUser?.customerProfile?.id;
    const result = await getAvailableDates(query.serviceId, query, customerProfileId);
    sendSuccess(res, 'Available dates retrieved successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAvailableSlotsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetAvailableSlotsQuery;
    const customerProfileId = req.dbUser?.customerProfile?.id;
    const result = await getAvailableSlots(query.serviceId, query.date, customerProfileId, {
      addressId: query.addressId,
      quantity: query.quantity,
    });
    sendSuccess(res, 'Available time slots retrieved successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function validateBookingScheduleHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { customerProfileId } = await getCustomerContext(req);
    const input = req.body as ValidateBookingScheduleInput;
    const result = await validateBookingSchedule(customerProfileId, input);
    sendSuccess(res, 'Booking schedule validated successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getBookingReviewHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { customerProfileId } = await getCustomerContext(req);
    const input = req.query as unknown as ValidateBookingScheduleInput;
    const result = await validateBookingSchedule(customerProfileId, input);
    sendSuccess(res, 'Booking review data retrieved successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function createBookingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, customerProfileId } = await getCustomerContext(req);
    const input = req.body as CreateBookingInput;
    const booking = await createBooking(customerProfileId, userId, input);
    sendSuccess(res, 'Booking created successfully', booking, 201);
  } catch (error) {
    next(error);
  }
}

export async function listCustomerBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { customerProfileId } = await getCustomerContext(req);
    const query = req.query as unknown as GetBookingsQuery;
    const { items, pagination } = await listCustomerBookings(customerProfileId, query);
    sendPaginatedSuccess(res, 'Bookings retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getUpcomingBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { customerProfileId } = await getCustomerContext(req);
    const bookings = await getUpcomingCustomerBookings(customerProfileId);
    sendSuccess(res, 'Upcoming bookings retrieved successfully', bookings, 200);
  } catch (error) {
    next(error);
  }
}

export async function getBookingByIdHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const params = req.params as unknown as BookingIdParams;
    const userRoles = req.dbUser.userRoles.map((r) => r.role);
    const booking = await getBookingById(params.id, {
      isAdmin: userRoles.includes(Role.admin),
      customerProfileId: req.dbUser.customerProfile?.id,
      workerProfileId: req.dbUser.workerProfile?.id,
    });
    sendSuccess(res, 'Booking details retrieved successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function cancelBookingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, customerProfileId } = await getCustomerContext(req);
    const params = req.params as unknown as BookingIdParams;
    const input = (req.body || {}) as CancelBookingInput;
    const booking = await cancelCustomerBooking(params.id, customerProfileId, userId, input.reason);
    sendSuccess(res, 'Booking cancelled successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function rescheduleBookingHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId, customerProfileId } = await getCustomerContext(req);
    const params = req.params as unknown as BookingIdParams;
    const input = req.body as RescheduleBookingInput;
    const booking = await rescheduleCustomerBooking(params.id, customerProfileId, userId, {
      scheduledDate: input.scheduledDate,
      scheduledTimeSlot: input.scheduledTimeSlot,
      reason: input.reason,
    });
    sendSuccess(res, 'Booking rescheduled successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function listAdminBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetBookingsQuery;
    const { items, pagination } = await listAdminBookings(query);
    sendPaginatedSuccess(res, 'Admin bookings retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminBookingOverviewHandler(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await getAdminBookingOverview();
    sendSuccess(res, 'Admin booking overview retrieved successfully', overview, 200);
  } catch (error) {
    next(error);
  }
}

export async function listEligibleWorkersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as GetEligibleWorkersQuery;
    const workers = await listEligibleWorkersForService(query);
    sendSuccess(res, 'Eligible workers retrieved successfully', workers, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateBookingStatusAdminHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const params = req.params as unknown as BookingIdParams;
    const input = req.body as UpdateBookingStatusInput;
    const booking = await updateBookingStatusByAdmin(params.id, req.dbUser.id, input);
    sendSuccess(res, 'Booking status updated successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function assignWorkerHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const params = req.params as unknown as BookingIdParams;
    const input = req.body as AssignWorkerInput;
    const booking = await assignWorkerToBooking(params.id, req.dbUser.id, input);
    sendSuccess(res, 'Worker assigned to booking successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function listWorkerAssignedBookingsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const query = req.query as unknown as GetBookingsQuery;
    const { items, pagination } = await listWorkerAssignedBookings(
      req.dbUser.workerProfile.id,
      query
    );
    sendPaginatedSuccess(res, 'Worker assigned bookings retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateBookingStatusWorkerHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const params = req.params as unknown as BookingIdParams;
    const input = req.body as UpdateBookingStatusInput;
    const booking = await updateBookingStatusByWorker(
      params.id,
      req.dbUser.workerProfile.id,
      req.dbUser.id,
      input
    );
    sendSuccess(res, 'Booking status updated successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function getBookingStatusHistoryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const params = req.params as unknown as BookingIdParams;
    const userRoles = req.dbUser.userRoles.map((r) => r.role);
    const history = await getBookingStatusHistory(params.id, {
      isAdmin: userRoles.includes(Role.admin),
      customerProfileId: req.dbUser.customerProfile?.id,
      workerProfileId: req.dbUser.workerProfile?.id,
    });
    sendSuccess(res, 'Booking status history retrieved successfully', history, 200);
  } catch (error) {
    next(error);
  }
}

export async function getBookingAssignmentsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params = req.params as unknown as BookingIdParams;
    const assignments = await getBookingAssignmentsForAdmin(params.id);
    sendSuccess(res, 'Booking assignment history retrieved successfully', assignments, 200);
  } catch (error) {
    next(error);
  }
}

export async function listWorkerOffersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const query = req.query as unknown as GetBookingsQuery;
    const { items, pagination } = await listWorkerOffers(req.dbUser.workerProfile.id, query);
    sendPaginatedSuccess(res, 'Worker booking offers retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function acceptWorkerOfferHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const params = req.params as unknown as BookingIdParams;
    const booking = await acceptWorkerOffer(
      params.id,
      req.dbUser.workerProfile.id,
      req.dbUser.id
    );
    sendSuccess(res, 'Booking offer accepted successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function rejectWorkerOfferHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const params = req.params as unknown as BookingIdParams;
    const input = req.body as RejectOfferInput;
    const booking = await rejectWorkerOffer(
      params.id,
      req.dbUser.workerProfile.id,
      req.dbUser.id,
      input.reason
    );
    sendSuccess(res, 'Booking offer rejected successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function startWorkerServiceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const params = req.params as unknown as BookingIdParams;
    const booking = await startWorkerService(
      params.id,
      req.dbUser.workerProfile.id,
      req.dbUser.id
    );
    sendSuccess(res, 'Service started successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}

export async function completeWorkerServiceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser?.workerProfile) {
      throw new ForbiddenError('Worker profile required', 'WORKER_PROFILE_NOT_FOUND');
    }
    const params = req.params as unknown as BookingIdParams;
    const booking = await completeWorkerService(
      params.id,
      req.dbUser.workerProfile.id,
      req.dbUser.id
    );
    sendSuccess(res, 'Service completed successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}
