import { randomUUID } from 'node:crypto';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';
import { logger } from './common/utils/logger.js';
import { requestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { notFoundHandler } from './common/middleware/not-found.middleware.js';
import { errorHandler } from './common/middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';
import { setupSwagger } from './docs/swagger.js';

export function createApp(): Express {
  const app = express();

  // 1. Trust proxy if behind a reverse proxy (e.g. Nginx, Cloudflare)
  app.set('trust proxy', 1);

  // 2. Helmet security headers
  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // 3. CORS configuration
  app.use(cors(corsOptions));

  // 4. Request ID tagging
  app.use(requestIdMiddleware);

  // 5. Pino HTTP request logging
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as unknown as { id?: string }).id || randomUUID(),
      customLogLevel: (_req, res, err) => {
        if (res.statusCode >= 500 || err) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      autoLogging: {
        ignore: (req) => {
          // Keep health endpoint checks out of noise logs in development
          return env.NODE_ENV === 'test' || req.url === `${env.API_PREFIX}/health`;
        },
      },
    })
  );

  // 6. Body parsers
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // 7. API Documentation (Swagger)
  setupSwagger(app);

  // 8. Versioned API routes
  app.use(env.API_PREFIX, apiRouter);

  // 9. Centralized 404 handler (must follow routes)
  app.use(notFoundHandler);

  // 10. Centralized Error handler (must be last middleware)
  app.use(errorHandler);

  return app;
}
