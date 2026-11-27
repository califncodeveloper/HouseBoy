import type { NextFunction, Response } from 'express';
import type {
  CreateAvailabilityExceptionInput,
  SetWeeklyAvailabilityInput,
  UpdateAvailabilityExceptionInput,
} from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/utils/response.js';
import {
  assertWorkerProfileApproved,
  createWorkerException,
  deleteWorkerException,
  getAdminWorkerAvailabilityOverview,
  getWorkerExceptions,
  getWorkerWeeklySchedule,
  updateWorkerException,
  updateWorkerWeeklySchedule,
} from './worker-availability.service.js';

function getAuthenticatedUserId(req: AuthenticatedRequest): string {
  if (!req.dbUser?.id) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  return req.dbUser.id;
}

// -------------------------------------------------------------
// WORKER-FACING CONTROLLERS
// -------------------------------------------------------------

export async function getMyAvailabilityHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const schedule = await getWorkerWeeklySchedule(worker.id);
    sendSuccess(res, 'Worker weekly schedule retrieved successfully', schedule, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateMyAvailabilityHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const input = req.body as SetWeeklyAvailabilityInput;
    const schedule = await updateWorkerWeeklySchedule(worker.id, input);
    sendSuccess(res, 'Worker weekly schedule updated successfully', schedule, 200);
  } catch (error) {
    next(error);
  }
}

export async function getMyExceptionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const query = req.query as { startDate?: string; endDate?: string };
    const exceptions = await getWorkerExceptions(worker.id, query);
    sendSuccess(res, 'Worker availability exceptions retrieved successfully', exceptions, 200);
  } catch (error) {
    next(error);
  }
}

export async function createMyExceptionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const input = req.body as CreateAvailabilityExceptionInput;
    const exception = await createWorkerException(worker.id, input);
    sendSuccess(res, 'Availability exception created successfully', exception, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateMyExceptionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const exceptionId = req.params.id as string;
    const input = req.body as UpdateAvailabilityExceptionInput;
    const exception = await updateWorkerException(worker.id, exceptionId, input);
    sendSuccess(res, 'Availability exception updated successfully', exception, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteMyExceptionHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const worker = await assertWorkerProfileApproved(userId);
    const exceptionId = req.params.id as string;
    await deleteWorkerException(worker.id, exceptionId);
    sendSuccess(res, 'Availability exception deleted successfully', null, 200);
  } catch (error) {
    next(error);
  }
}

// -------------------------------------------------------------
// ADMIN-FACING CONTROLLERS
// -------------------------------------------------------------

export async function getAdminWorkerAvailabilityHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.params.id as string;
    const schedule = await getWorkerWeeklySchedule(workerProfileId);
    sendSuccess(res, 'Admin worker weekly schedule retrieved successfully', schedule, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminWorkerExceptionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.params.id as string;
    const query = req.query as { startDate?: string; endDate?: string };
    const exceptions = await getWorkerExceptions(workerProfileId, query);
    sendSuccess(res, 'Admin worker availability exceptions retrieved successfully', exceptions, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminWorkerAvailabilityOverviewHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workerProfileId = req.params.id as string;
    const overview = await getAdminWorkerAvailabilityOverview(workerProfileId);
    sendSuccess(res, 'Admin worker availability overview retrieved successfully', overview, 200);
  } catch (error) {
    next(error);
  }
}
