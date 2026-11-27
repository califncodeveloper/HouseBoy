import type { NextFunction, Response } from 'express';
import type {
  AdminWorkerApproveInput,
  AdminWorkerIdParams,
  AdminWorkerReasonInput,
  AdminWorkersQueryInput,
} from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import { sendPaginatedSuccess, sendSuccess } from '../../common/utils/response.js';
import {
  approveWorkerByAdmin,
  getAdminWorkerDetail,
  getAdminWorkerDocuments,
  listAdminWorkers,
  rejectWorkerByAdmin,
  suspendWorkerByAdmin,
} from './workers.service.js';

function getAdminUserId(req: AuthenticatedRequest): string {
  if (!req.dbUser?.id) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  return req.dbUser.id;
}

export async function listAdminWorkersHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as AdminWorkersQueryInput;
    const { items, pagination } = await listAdminWorkers(query);
    sendPaginatedSuccess(res, 'Workers retrieved successfully', items, pagination, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminWorkerDetailHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params = req.params as unknown as AdminWorkerIdParams;
    const worker = await getAdminWorkerDetail(params.id);
    sendSuccess(res, 'Worker profile retrieved successfully', worker, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAdminWorkerDocumentsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const params = req.params as unknown as AdminWorkerIdParams;
    const docs = await getAdminWorkerDocuments(params.id);
    sendSuccess(res, 'Worker verification documents retrieved successfully', docs, 200);
  } catch (error) {
    next(error);
  }
}

export async function approveAdminWorkerHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUserId = getAdminUserId(req);
    const params = req.params as unknown as AdminWorkerIdParams;
    const body = req.body as AdminWorkerApproveInput;
    const worker = await approveWorkerByAdmin(params.id, adminUserId, body.notes);
    sendSuccess(res, 'Worker approved successfully', worker, 200);
  } catch (error) {
    next(error);
  }
}

export async function rejectAdminWorkerHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUserId = getAdminUserId(req);
    const params = req.params as unknown as AdminWorkerIdParams;
    const body = req.body as AdminWorkerReasonInput;
    const worker = await rejectWorkerByAdmin(params.id, adminUserId, body.reason);
    sendSuccess(res, 'Worker verification rejected', worker, 200);
  } catch (error) {
    next(error);
  }
}

export async function suspendAdminWorkerHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const adminUserId = getAdminUserId(req);
    const params = req.params as unknown as AdminWorkerIdParams;
    const body = req.body as AdminWorkerReasonInput;
    const worker = await suspendWorkerByAdmin(params.id, adminUserId, body.reason);
    sendSuccess(res, 'Worker account suspended', worker, 200);
  } catch (error) {
    next(error);
  }
}
