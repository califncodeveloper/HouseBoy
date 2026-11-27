import { Router } from 'express';
import { authenticate, requireAuth } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import { syncAuthSchema } from './auth.schema.js';
import { syncHandler, getMeHandler, logoutHandler } from './auth.controller.js';

export const authRouter: Router = Router();

/**
 * POST /api/v1/auth/sync
 * Synchronize Firebase ID token with MySQL user profile.
 */
authRouter.post(
  '/sync',
  authenticate,
  validateRequest({ body: syncAuthSchema }),
  syncHandler
);

/**
 * GET /api/v1/auth/me
 * Retrieve sanitized profile of current authenticated user.
 */
authRouter.get(
  '/me',
  requireAuth,
  getMeHandler
);

/**
 * POST /api/v1/auth/logout
 * Sign out and revoke Firebase refresh tokens.
 */
authRouter.post(
  '/logout',
  authenticate,
  logoutHandler
);
