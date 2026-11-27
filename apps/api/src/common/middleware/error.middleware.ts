import type { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error.js';
import { sendError } from '../utils/response.js';
import { logger } from '../utils/logger.js';
import { env } from '../../config/env.js';

export const errorHandler: ErrorRequestHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // If response has already started streaming, delegate to default Express handler
  if (res.headersSent) {
    return;
  }

  // Handle AppError (custom operational errors)
  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error({ err, reqId: req.id }, 'Critical operational error');
    }
    sendError(res, err.message, err.toApiError(), err.statusCode);
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError || err.name === 'ZodError') {
    const zodErr = err as ZodError;
    sendError(
      res,
      'Request validation failed',
      {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input parameters',
        details: typeof zodErr.flatten === 'function' ? zodErr.flatten().fieldErrors : zodErr.message,
      },
      400
    );
    return;
  }

  // Handle body-parser JSON syntax errors
  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status: unknown }).status === 400 &&
    'body' in err
  ) {
    sendError(
      res,
      'Malformed JSON payload in request body',
      {
        code: 'INVALID_JSON_BODY',
        message: 'The request body could not be parsed as valid JSON',
      },
      400
    );
    return;
  }

  // Log unexpected errors with contextual info
  logger.error(
    {
      err: {
        name: err.name,
        message: err.message,
        stack: env.NODE_ENV === 'development' ? err.stack : undefined,
      },
      reqId: req.id,
      url: req.originalUrl,
      method: req.method,
    },
    'Unhandled server error'
  );

  // Return generic error in production to avoid leaking internals
  const message =
    env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred'
      : err.message || 'Internal Server Error';

  sendError(
    res,
    message,
    {
      code: 'INTERNAL_SERVER_ERROR',
      message,
    },
    500
  );
};
