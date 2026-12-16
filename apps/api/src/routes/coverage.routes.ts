import { Router } from 'express';
import { env } from '../config/env.js';
import { NOT_SERVICEABLE_MESSAGE, servesEverywhere } from '../config/coverage.js';

export const coverageRouter: Router = Router();

// Public: the app checks a pin against this before letting the customer save or book it.
coverageRouter.get('/coverage', (_req, res) => {
  res.json({
    success: true,
    message: 'Service coverage',
    data: {
      everywhere: servesEverywhere(),
      pincodes: servesEverywhere() ? [] : env.SERVICEABLE_PINCODES,
      notServiceableMessage: NOT_SERVICEABLE_MESSAGE,
    },
    error: null,
  });
});
