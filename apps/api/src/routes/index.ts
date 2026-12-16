import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { coverageRouter } from './coverage.routes.js';
import { authRouter } from '../modules/auth/index.js';
import { usersRouter } from '../modules/users/index.js';
import { customersRouter, adminCustomersRouter } from '../modules/customers/index.js';
import { workersRouter, adminWorkersRouter } from '../modules/workers/index.js';
import { servicesRouter, adminServicesRouter } from '../modules/services/index.js';
import { bookingsRouter } from '../modules/bookings/index.js';
import { paymentsRouter } from '../modules/payments/index.js';
import { notificationsRouter, devicesRouter } from '../modules/notifications/index.js';
import { adminDashboardRouter } from '../modules/admin/admin-dashboard.routes.js';
import { adminReportsRouter } from '../modules/admin/reports/admin-reports.routes.js';
import { reviewsRouter, adminReviewsRouter } from '../modules/reviews/index.js';

export const apiRouter: Router = Router();

// Health routes
apiRouter.use(healthRouter);
apiRouter.use(coverageRouter);

// Module routes
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/customers', customersRouter);
apiRouter.use('/admin/customers', adminCustomersRouter);
apiRouter.use('/admin/dashboard', adminDashboardRouter);
apiRouter.use('/admin/reports', adminReportsRouter);
apiRouter.use('/workers', workersRouter);
apiRouter.use('/admin/workers', adminWorkersRouter);
apiRouter.use('/services', servicesRouter);
apiRouter.use('/admin/services', adminServicesRouter);
apiRouter.use('/bookings', bookingsRouter);
apiRouter.use('/payments', paymentsRouter);
apiRouter.use('/reviews', reviewsRouter);
apiRouter.use('/admin/reviews', adminReviewsRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/devices', devicesRouter);

