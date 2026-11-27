import type { Response } from 'express';
import type { ApiResponse, ApiErrorDetail, PaginatedApiResponse, PaginationMeta } from '@house-boy/shared';

export function sendSuccess<T>(
  res: Response,
  message: string,
  data?: T,
  statusCode = 200
): Response {
  const payload: ApiResponse<T> = {
    success: true,
    message,
    ...(data !== undefined && { data }),
    error: null,
  };
  return res.status(statusCode).json(payload);
}

export function sendPaginatedSuccess<T>(
  res: Response,
  message: string,
  data: T[],
  pagination: PaginationMeta,
  statusCode = 200
): Response {
  const payload: PaginatedApiResponse<T> = {
    success: true,
    message,
    data,
    pagination,
    error: null,
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  message: string,
  errorDetail?: ApiErrorDetail | null,
  statusCode = 500
): Response {
  const payload: ApiResponse<never> = {
    success: false,
    message,
    error: errorDetail || null,
  };
  return res.status(statusCode).json(payload);
}
