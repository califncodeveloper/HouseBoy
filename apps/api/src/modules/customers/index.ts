import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  createCustomerAddressSchema,
  updateCustomerAddressSchema,
  addressIdParamsSchema,
  updateCustomerProfileSchema,
  uploadCustomerPhotoSchema,
  updateCustomerPreferencesSchema,
  customerAccountDeletionRequestSchema,
} from '@house-boy/shared';
import {
  requireAuth,
  requireActiveUser,
  requireRole,
} from '../../common/middleware/auth.middleware.js';
import { validateRequest } from '../../common/middleware/validate.middleware.js';
import {
  listAddressesHandler,
  createAddressHandler,
  getAddressHandler,
  updateAddressHandler,
  setDefaultAddressHandler,
  deleteAddressHandler,
  getProfileHandler,
  updateProfileHandler,
  uploadPhotoHandler,
  getPreferencesHandler,
  updatePreferencesHandler,
  accountDeletionRequestHandler,
} from './customers.controller.js';

export const customersRouter: Router = Router();

const customerOnly = [requireAuth, requireActiveUser, requireRole(Role.customer)];

// Profile endpoints
customersRouter.get('/profile', ...customerOnly, getProfileHandler);
customersRouter.patch(
  '/profile',
  ...customerOnly,
  validateRequest({ body: updateCustomerProfileSchema }),
  updateProfileHandler
);
customersRouter.post(
  '/profile/photo',
  ...customerOnly,
  validateRequest({ body: uploadCustomerPhotoSchema }),
  uploadPhotoHandler
);

// Preferences endpoints
customersRouter.get('/preferences', ...customerOnly, getPreferencesHandler);
customersRouter.patch(
  '/preferences',
  ...customerOnly,
  validateRequest({ body: updateCustomerPreferencesSchema }),
  updatePreferencesHandler
);

// Account deletion request endpoint
customersRouter.post(
  '/account-deletion-request',
  ...customerOnly,
  validateRequest({ body: customerAccountDeletionRequestSchema }),
  accountDeletionRequestHandler
);

// Address endpoints
customersRouter.get('/addresses', ...customerOnly, listAddressesHandler);

customersRouter.post(
  '/addresses',
  ...customerOnly,
  validateRequest({ body: createCustomerAddressSchema }),
  createAddressHandler
);

customersRouter.get(
  '/addresses/:id',
  ...customerOnly,
  validateRequest({ params: addressIdParamsSchema }),
  getAddressHandler
);

customersRouter.patch(
  '/addresses/:id/default',
  ...customerOnly,
  validateRequest({ params: addressIdParamsSchema }),
  setDefaultAddressHandler
);

customersRouter.patch(
  '/addresses/:id',
  ...customerOnly,
  validateRequest({ params: addressIdParamsSchema, body: updateCustomerAddressSchema }),
  updateAddressHandler
);

customersRouter.delete(
  '/addresses/:id',
  ...customerOnly,
  validateRequest({ params: addressIdParamsSchema }),
  deleteAddressHandler
);

export { adminCustomersRouter } from './admin-customers.routes.js';
