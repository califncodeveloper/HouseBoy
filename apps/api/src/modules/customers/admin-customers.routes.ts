import { Router } from 'express';
import { Role } from '@prisma/client';
import { adminCustomersQuerySchema } from '@house-boy/shared';
import {
  requireAuth,
  requireActiveUser,
  requireRole,
} from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  listAdminCustomersHandler,
  getAdminCustomerByIdHandler,
} from './admin-customers.controller.js';

export const adminCustomersRouter: Router = Router();

const adminOnly = [requireAuth, requireActiveUser, requireRole(Role.admin)];

adminCustomersRouter.get(
  '/',
  ...adminOnly,
  validateRequest({ query: adminCustomersQuerySchema }),
  listAdminCustomersHandler
);

adminCustomersRouter.get('/:id', ...adminOnly, getAdminCustomerByIdHandler);
