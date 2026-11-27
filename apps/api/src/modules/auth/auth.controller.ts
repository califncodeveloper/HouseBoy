import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendSuccess } from '../../common/utils/response.js';
import { syncUserIdentity, formatAuthUser } from './auth.service.js';
import { firebaseService } from '../../config/firebase.js';
import { logger } from '../../common/utils/logger.js';
import type { SyncAuthInput } from './auth.schema.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';

/**
 * POST /api/v1/auth/sync
 * Synchronize Firebase identity with MySQL user record.
 */
export async function syncHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication token is missing or invalid', 'UNAUTHORIZED');
    }

    const input = (req.body || {}) as SyncAuthInput;
    const sanitizedUser = await syncUserIdentity(req.user, input);

    sendSuccess(res, 'User identity synchronized successfully', sanitizedUser, 200);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/auth/me
 * Returns current authenticated user profile with safe fields.
 */
export async function getMeHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('User account not found or not authenticated', 'UNAUTHORIZED');
    }

    const sanitizedUser = formatAuthUser(req.dbUser);
    sendSuccess(res, 'Current user profile retrieved successfully', sanitizedUser, 200);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/auth/logout
 * Handles logout notification and revokes refresh tokens on Firebase when configured.
 */
export async function logoutHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let tokensRevoked = false;

    if (req.user?.uid && firebaseService.isConfigured()) {
      try {
        const auth = firebaseService.getFirebaseAuth();
        await auth.revokeRefreshTokens(req.user.uid);
        tokensRevoked = true;
      } catch (err) {
        logger.warn(
          { err, uid: req.user.uid },
          'Failed to revoke Firebase refresh tokens during logout'
        );
      }
    }

    sendSuccess(
      res,
      'Logged out successfully. Authentication tokens must be discarded on the client side.',
      {
        tokensRevoked,
        message:
          'Client application must clear the locally stored ID token. Firebase ID tokens remain valid until expiration.',
      },
      200
    );
  } catch (error) {
    next(error);
  }
}
