import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  requireActiveUser,
  requireAdmin,
  requireAuth,
  requireRole,
} from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  bookingIdParamSchema,
  initiatePaymentSchema,
  processDemoPaymentSchema,
  verifyRazorpayPaymentSchema,
  adminTransactionsQuerySchema,
} from './payments.schema.js';
import {
  getBookingPaymentHandler,
  getPaymentConfigHandler,
  initiatePaymentHandler,
  processDemoPaymentHandler,
  verifyRazorpayPaymentHandler,
  razorpayWebhookHandler,
  getAdminPaymentTransactionsHandler,
  getAdminRevenueSummaryHandler,
} from './payments.controller.js';

export const paymentsRouter: Router = Router();

// Razorpay server-to-server callback. Body is parsed raw in app.ts so the signature can be checked.
paymentsRouter.post('/webhook', razorpayWebhookHandler);

// Public / Authenticated Payment System Configuration
paymentsRouter.get('/config', getPaymentConfigHandler);

// Customer Payment Operations
paymentsRouter.post(
  '/initiate',
  requireAuth,
  requireActiveUser,
  requireRole(Role.customer),
  validateRequest({ body: initiatePaymentSchema }),
  initiatePaymentHandler
);

paymentsRouter.post(
  '/demo-process',
  requireAuth,
  requireActiveUser,
  requireRole(Role.customer),
  validateRequest({ body: processDemoPaymentSchema }),
  processDemoPaymentHandler
);

paymentsRouter.post(
  '/verify',
  requireAuth,
  requireActiveUser,
  requireRole(Role.customer),
  validateRequest({ body: verifyRazorpayPaymentSchema }),
  verifyRazorpayPaymentHandler
);

paymentsRouter.get(
  '/booking/:bookingId',
  requireAuth,
  requireActiveUser,
  validateRequest({ params: bookingIdParamSchema }),
  getBookingPaymentHandler
);

// Admin Payment & Revenue Management
paymentsRouter.get(
  '/admin/transactions',
  requireAuth,
  requireAdmin,
  validateRequest({ query: adminTransactionsQuerySchema }),
  getAdminPaymentTransactionsHandler
);

paymentsRouter.get(
  '/admin/revenue-summary',
  requireAuth,
  requireAdmin,
  getAdminRevenueSummaryHandler
);
