import { Router } from 'express';
import { APP_NAME, APP_VERSION } from '../common/constants/index.js';
import { sendSuccess, sendError } from '../common/utils/response.js';
import { databaseService } from '../config/database.js';
import { isFirebaseConfigured } from '../config/firebase.js';
import { env } from '../config/env.js';

export const healthRouter: Router = Router();

/**
 * Liveness probe - verifies the application server is up and responsive.
 */
healthRouter.get('/health', (_req, res) => {
  sendSuccess(res, `${APP_NAME} is healthy`, {
    name: APP_NAME,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

/**
 * Readiness probe - verifies database connectivity and critical services.
 */
healthRouter.get('/health/ready', async (_req, res) => {
  const dbStatus = await databaseService.checkConnection();

  const payload = {
    name: APP_NAME,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    database: {
      connected: dbStatus.isConnected,
      message: dbStatus.message,
      ...(dbStatus.latencyMs !== undefined && { latencyMs: dbStatus.latencyMs }),
    },
    auth: {
      configured: isFirebaseConfigured(),
    },
  };

  if (!dbStatus.isConnected) {
    sendError(
      res,
      'Service is not ready: database is unavailable',
      {
        code: 'SERVICE_UNAVAILABLE',
        message: dbStatus.message,
        details: payload,
      },
      503
    );
    return;
  }

  sendSuccess(res, 'Service is ready', payload, 200);
});
