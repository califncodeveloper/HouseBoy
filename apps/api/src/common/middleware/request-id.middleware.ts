import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';

declare global {
  namespace Express {
    interface Request {
      id?: string;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const existingId = req.headers['x-request-id'];
  const requestId = Array.isArray(existingId)
    ? existingId[0]
    : existingId || randomUUID();

  req.id = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
}
