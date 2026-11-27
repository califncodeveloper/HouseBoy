import type { NextFunction, Response } from 'express';
import type {
  CreateWorkerProfileInput,
  UpdateWorkerProfileInput,
  UploadWorkerDocumentInput,
} from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import { sendSuccess } from '../../common/utils/response.js';
import {
  createMyWorkerProfile,
  getMyVerificationDetails,
  getMyWorkerProfile,
  updateMyWorkerProfile,
  uploadMyVerificationDocument,
} from './workers.service.js';

function getAuthenticatedUserId(req: AuthenticatedRequest): string {
  if (!req.dbUser?.id) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  return req.dbUser.id;
}

export async function getMyWorkerProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const profile = await getMyWorkerProfile(userId);
    sendSuccess(res, 'Worker profile retrieved successfully', profile, 200);
  } catch (error) {
    next(error);
  }
}

export async function createMyWorkerProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as CreateWorkerProfileInput;
    const profile = await createMyWorkerProfile(userId, input);
    sendSuccess(res, 'Worker profile created successfully', profile, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateMyWorkerProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as UpdateWorkerProfileInput;
    const profile = await updateMyWorkerProfile(userId, input);
    sendSuccess(res, 'Worker profile updated successfully', profile, 200);
  } catch (error) {
    next(error);
  }
}

export async function getMyVerificationHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const verification = await getMyVerificationDetails(userId);
    sendSuccess(res, 'Worker verification details retrieved successfully', verification, 200);
  } catch (error) {
    next(error);
  }
}

export async function uploadMyVerificationDocumentHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const input = req.body as UploadWorkerDocumentInput;
    const doc = await uploadMyVerificationDocument(userId, input);
    sendSuccess(res, 'Verification document uploaded successfully', doc, 201);
  } catch (error) {
    next(error);
  }
}

export async function getMyVerificationStatusHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const status = await getMyVerificationDetails(userId);
    sendSuccess(res, 'Worker verification status retrieved successfully', status, 200);
  } catch (error) {
    next(error);
  }
}
