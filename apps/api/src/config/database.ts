import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { logger } from '../common/utils/logger.js';

export interface DatabaseStatus {
  isConnected: boolean;
  message: string;
  latencyMs?: number;
}

// Reusable Prisma Client instance
export const prisma = new PrismaClient({
  // Remote/serverless MySQL adds per-query latency; the 5s default aborts multi-step transactions.
  transactionOptions: { maxWait: 10_000, timeout: 30_000 },
  log:
    env.NODE_ENV === 'development'
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'error' },
          { emit: 'event', level: 'warn' },
        ]
      : [{ emit: 'event', level: 'error' }],
});

prisma.$on('error' as never, (e: unknown) => {
  logger.error({ err: e }, 'Prisma error');
});

if (env.NODE_ENV === 'development') {
  prisma.$on('warn' as never, (e: unknown) => {
    logger.warn({ warning: e }, 'Prisma warning');
  });
}

/**
 * Checks database connection health by executing a simple SELECT 1 query.
 * Never logs or returns database credentials or sensitive details.
 */
export async function checkDatabaseConnection(): Promise<DatabaseStatus> {
  if (!env.DATABASE_URL) {
    return {
      isConnected: false,
      message: 'DATABASE_URL is not configured',
    };
  }

  const startTime = Date.now();
  try {
    // MySQL lightweight query to verify connectivity
    await prisma.$queryRawUnsafe('SELECT 1');
    const latencyMs = Date.now() - startTime;
    return {
      isConnected: true,
      message: 'Database connection verified',
      latencyMs,
    };
  } catch (error) {
    logger.warn(
      {
        error: error instanceof Error ? error.message : 'Unknown database error',
      },
      'Database health-check query failed'
    );
    return {
      isConnected: false,
      message: 'Database service is unavailable',
    };
  }
}

/**
 * Graceful disconnection from the database.
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    logger.info('Database client disconnected cleanly');
  } catch (error) {
    logger.error({ error }, 'Error disconnecting database client');
  }
}

export const databaseService = {
  checkConnection: checkDatabaseConnection,
  disconnect: disconnectDatabase,
};

