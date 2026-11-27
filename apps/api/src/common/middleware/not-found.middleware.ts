import type { Request, Response } from 'express';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    `Cannot ${req.method} ${req.originalUrl}`,
    {
      code: 'ROUTE_NOT_FOUND',
      message: `The requested endpoint ${req.originalUrl} was not found on this server`,
    },
    404
  );
}
