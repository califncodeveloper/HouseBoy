import type { Response, NextFunction } from 'express';
import { Router } from 'express';
import {
  registerDeviceSchema,
  notificationPaginationSchema,
  notificationIdParamsSchema,
  deviceIdParamsSchema,
} from '@house-boy/shared';
import { requireAuth, requireActiveUser } from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendSuccess } from '../../common/utils/response.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import {
  getUserNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  registerUserDevice,
  unregisterUserDevice,
} from './notifications.service.js';

// Controller Handlers

export async function listNotificationsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const query = req.query as unknown as { page?: number; limit?: number; unreadOnly?: boolean };
    const result = await getUserNotifications(req.dbUser.id, query);
    sendSuccess(res, 'Notifications retrieved successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getUnreadCountHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const unreadCount = await getUnreadNotificationCount(req.dbUser.id);
    sendSuccess(res, 'Unread notification count retrieved', { unreadCount }, 200);
  } catch (error) {
    next(error);
  }
}

export async function markReadHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const updated = await markNotificationAsRead(req.dbUser.id, String(req.params.id));
    sendSuccess(res, 'Notification marked as read', updated, 200);
  } catch (error) {
    next(error);
  }
}

export async function markAllReadHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const result = await markAllNotificationsAsRead(req.dbUser.id);
    sendSuccess(res, 'All notifications marked as read', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function registerDeviceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const body = req.body as { fcmToken: string; deviceType: any; appVersion?: string };
    const result = await registerUserDevice({
      userId: req.dbUser.id,
      fcmToken: body.fcmToken,
      deviceType: body.deviceType,
      appVersion: body.appVersion,
    });
    sendSuccess(res, 'Device registered successfully', result, 201);
  } catch (error) {
    next(error);
  }
}

export async function unregisterDeviceHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const result = await unregisterUserDevice(req.dbUser.id, String(req.params.id));
    sendSuccess(res, 'Device unregistered successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

// Notifications Router
export const notificationsRouter: Router = Router();

notificationsRouter.get(
  '/',
  requireAuth,
  requireActiveUser,
  validateRequest({ query: notificationPaginationSchema }),
  listNotificationsHandler
);

notificationsRouter.get(
  '/unread-count',
  requireAuth,
  requireActiveUser,
  getUnreadCountHandler
);

notificationsRouter.patch(
  '/read-all',
  requireAuth,
  requireActiveUser,
  markAllReadHandler
);

notificationsRouter.patch(
  '/:id/read',
  requireAuth,
  requireActiveUser,
  validateRequest({ params: notificationIdParamsSchema }),
  markReadHandler
);

// Devices Router
export const devicesRouter: Router = Router();

devicesRouter.post(
  '/register',
  requireAuth,
  requireActiveUser,
  validateRequest({ body: registerDeviceSchema }),
  registerDeviceHandler
);

devicesRouter.delete(
  '/:id',
  requireAuth,
  requireActiveUser,
  validateRequest({ params: deviceIdParamsSchema }),
  unregisterDeviceHandler
);
