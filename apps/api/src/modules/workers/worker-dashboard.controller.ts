import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import { sendPaginatedSuccess, sendSuccess } from '../../common/utils/response.js';
import {
  getWorkerDashboardSummary,
  getWorkerTodaySchedule,
  getWorkerUpcomingJobs,
  getWorkerJobsList,
  getWorkerJobHistory,
} from './worker-dashboard.service.js';
import {
  claimOpenJob,
  listOpenJobsForWorker,
  listWorkerOffers,
} from '../bookings/bookings.service.js';

function getAuthenticatedUserId(req: AuthenticatedRequest): string {
  if (!req.dbUser?.id) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  return req.dbUser.id;
}

export async function getWorkerDashboardSummaryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const summary = await getWorkerDashboardSummary(userId);
    sendSuccess(res, 'Worker dashboard summary retrieved successfully', summary, 200);
  } catch (error) {
    next(error);
  }
}

export async function getWorkerTodayScheduleHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const bookings = await getWorkerTodaySchedule(userId);
    sendSuccess(res, "Today's schedule retrieved successfully", bookings, 200);
  } catch (error) {
    next(error);
  }
}

export async function getWorkerUpcomingJobsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const limit = req.query.limit ? Number(req.query.limit) : 10;
    const bookings = await getWorkerUpcomingJobs(userId, limit);
    sendSuccess(res, 'Upcoming jobs retrieved successfully', bookings, 200);
  } catch (error) {
    next(error);
  }
}

export async function getWorkerJobsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const query = {
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
      filter: typeof req.query.filter === 'string' ? req.query.filter : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    };
    const { items, pagination } = await getWorkerJobsList(userId, query);
    sendPaginatedSuccess(res, 'Worker jobs retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getWorkerJobHistoryHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const query = {
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
    };
    const { items, pagination } = await getWorkerJobHistory(userId, query);
    sendPaginatedSuccess(res, 'Worker job history retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getWorkerOffersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.dbUser?.workerProfile?.id;
    if (!workerProfileId) {
      throw new UnauthorizedError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
    }
    const query = {
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
      filter: 'all' as const,
    };
    const { items, pagination } = await listWorkerOffers(workerProfileId, query);
    sendPaginatedSuccess(res, 'Worker offers retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getOpenJobsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.dbUser?.workerProfile?.id;
    if (!workerProfileId) {
      throw new UnauthorizedError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
    }
    const items = await listOpenJobsForWorker(workerProfileId);
    sendSuccess(res, 'Open jobs retrieved successfully', items, 200);
  } catch (error) {
    next(error);
  }
}

export async function claimOpenJobHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.dbUser?.workerProfile?.id;
    if (!workerProfileId) {
      throw new UnauthorizedError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
    }
    const booking = await claimOpenJob(String(req.params.id), workerProfileId, getAuthenticatedUserId(req));
    sendSuccess(res, 'Job accepted successfully', booking, 200);
  } catch (error) {
    next(error);
  }
}
