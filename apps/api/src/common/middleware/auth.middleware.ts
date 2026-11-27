import type { Response, NextFunction } from 'express';
import { Role, UserStatus, WorkerVerificationStatus } from '@prisma/client';
import type { AuthenticatedRequest } from '../types/index.js';
import { UnauthorizedError, ForbiddenError } from '../errors/app-error.js';
import { firebaseService } from '../../config/firebase.js';
import { prisma } from '../../config/database.js';

/**
 * Validates Firebase ID tokens from the Authorization header.
 * Attaches decoded Firebase token to req.user.
 */
export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.trim().startsWith('Bearer')) {
    return next(
      new UnauthorizedError(
        'Missing or malformed Authorization header. Expected Bearer token.',
        'MISSING_BEARER_TOKEN'
      )
    );
  }

  const parts = authHeader.trim().split(/\s+/);
  const token = parts[1];

  if (!token || token.trim() === '') {
    return next(new UnauthorizedError('Authentication token is missing', 'EMPTY_TOKEN'));
  }

  if (!firebaseService.isConfigured()) {
    return next(
      new UnauthorizedError(
        'Authentication service is unconfigured',
        'AUTH_SERVICE_UNCONFIGURED'
      )
    );
  }

  try {
    const decodedToken = await firebaseService.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Helper to retrieve MySQL user record using Firebase UID
 * and attach it to req.dbUser.
 */
async function loadDbUser(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user?.uid) {
    return next(new UnauthorizedError('Missing user identity in token', 'INVALID_TOKEN'));
  }

  try {
    const user = await prisma.user.findFirst({
      where: {
        firebaseUid: req.user.uid,
        deletedAt: null,
      },
      include: {
        userRoles: true,
        customerProfile: true,
        workerProfile: true,
      },
    });

    if (!user) {
      return next(
        new UnauthorizedError(
          'User account not found in database. Account synchronization required.',
          'USER_NOT_FOUND'
        )
      );
    }

    if (user.status === UserStatus.suspended) {
      return next(
        new ForbiddenError('User account has been suspended', 'ACCOUNT_SUSPENDED')
      );
    }

    if (user.status === UserStatus.inactive) {
      return next(
        new ForbiddenError('User account is inactive', 'ACCOUNT_INACTIVE')
      );
    }

    req.dbUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Requires verified authentication and loads the active MySQL user into req.dbUser.
 * Rejects missing users, suspended accounts, and inactive accounts.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    await authenticate(req, res, (err?: unknown) => {
      if (err) return next(err);
      loadDbUser(req, res, next);
    });
  } else {
    await loadDbUser(req, res, next);
  }
}

/**
 * Ensures the authenticated user account has active status.
 */
export function requireActiveUser(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.dbUser) {
    return next(new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED'));
  }

  if (req.dbUser.status !== UserStatus.active) {
    return next(new ForbiddenError('Active user account required', 'ACCOUNT_NOT_ACTIVE'));
  }

  next();
}

/**
 * Role-based authorization middleware factory.
 * Verifies that the authenticated user possesses at least one of the specified roles in MySQL.
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      return next(new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED'));
    }

    const userRoles = req.dbUser.userRoles.map((ur) => ur.role);
    const hasRole = allowedRoles.some((role) => userRoles.includes(role));

    if (!hasRole) {
      return next(
        new ForbiddenError(
          `Access forbidden: Requires one of [${allowedRoles.join(', ')}] role(s)`,
          'FORBIDDEN_ROLE'
        )
      );
    }

    next();
  };
}

/**
 * Worker authorization middleware.
 * Verifies:
 * 1. Authenticated user with active account.
 * 2. User has worker role.
 * 3. Worker profile exists.
 * 4. Verification status is approved and isVerified is true.
 *
 * Keeps account activation and verification as separate concepts.
 */
export function requireApprovedWorker(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.dbUser) {
    return next(new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED'));
  }

  if (req.dbUser.status !== UserStatus.active) {
    return next(new ForbiddenError('Worker account is not active', 'ACCOUNT_NOT_ACTIVE'));
  }

  const userRoles = req.dbUser.userRoles.map((ur) => ur.role);
  if (!userRoles.includes(Role.worker)) {
    return next(new ForbiddenError('Worker role required', 'WORKER_ROLE_REQUIRED'));
  }

  const workerProfile = req.dbUser.workerProfile;
  if (!workerProfile) {
    return next(new ForbiddenError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND'));
  }

  if (workerProfile.verificationStatus === WorkerVerificationStatus.pending) {
    return next(
      new ForbiddenError('Worker profile verification is pending approval', 'WORKER_VERIFICATION_PENDING')
    );
  }

  if (workerProfile.verificationStatus === WorkerVerificationStatus.rejected) {
    return next(
      new ForbiddenError('Worker profile verification has been rejected', 'WORKER_VERIFICATION_REJECTED')
    );
  }

  if (workerProfile.verificationStatus === WorkerVerificationStatus.suspended) {
    return next(
      new ForbiddenError('Worker profile has been suspended', 'WORKER_VERIFICATION_SUSPENDED')
    );
  }

  if (
    workerProfile.verificationStatus !== WorkerVerificationStatus.approved ||
    workerProfile.isVerified !== true
  ) {
    return next(
      new ForbiddenError('Worker is not approved or verified', 'WORKER_NOT_APPROVED')
    );
  }

  next();
}

/**
 * Admin authorization middleware.
 * Verifies:
 * 1. Authenticated user with active account.
 * 2. Database-backed admin role in MySQL.
 * Never trusts client-supplied role values.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.dbUser) {
    return next(new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED'));
  }

  if (req.dbUser.status !== UserStatus.active) {
    return next(new ForbiddenError('Admin account is not active', 'ACCOUNT_NOT_ACTIVE'));
  }

  const userRoles = req.dbUser.userRoles.map((ur) => ur.role);
  if (!userRoles.includes(Role.admin)) {
    return next(new ForbiddenError('Admin privileges required', 'ADMIN_ROLE_REQUIRED'));
  }

  next();
}
