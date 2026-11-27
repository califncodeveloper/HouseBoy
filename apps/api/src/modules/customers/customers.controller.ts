import type { Response, NextFunction } from 'express';
import type {
  CreateCustomerAddressInput,
  UpdateCustomerAddressInput,
  AddressIdParams,
  UpdateCustomerProfileInput,
  UploadCustomerPhotoInput,
  UpdateCustomerPreferencesInput,
  CustomerAccountDeletionRequestInput,
} from '@house-boy/shared';
import type { AuthenticatedRequest } from '../../common/types/index.js';
import { sendSuccess } from '../../common/utils/response.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import {
  resolveCustomerProfileId,
  listCustomerAddresses,
  getCustomerAddressById,
  createCustomerAddress,
  updateCustomerAddress,
  setDefaultCustomerAddress,
  deleteCustomerAddress,
  getMyCustomerProfile,
  updateMyCustomerProfile,
  uploadMyCustomerPhoto,
  getMyCustomerPreferences,
  updateMyCustomerPreferences,
  requestAccountDeletion,
} from './customers.service.js';

async function getCustomerProfileIdOrThrow(req: AuthenticatedRequest): Promise<string> {
  if (!req.dbUser) {
    throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  if (req.dbUser.customerProfile?.id) {
    return req.dbUser.customerProfile.id;
  }
  return resolveCustomerProfileId(req.dbUser.id);
}

export async function listAddressesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const addresses = await listCustomerAddresses(customerProfileId);
    sendSuccess(res, 'Customer addresses retrieved successfully', addresses, 200);
  } catch (error) {
    next(error);
  }
}

export async function getAddressHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const params = req.params as unknown as AddressIdParams;
    const address = await getCustomerAddressById(customerProfileId, params.id);
    sendSuccess(res, 'Customer address retrieved successfully', address, 200);
  } catch (error) {
    next(error);
  }
}

export async function createAddressHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const input = req.body as CreateCustomerAddressInput;
    const address = await createCustomerAddress(customerProfileId, input);
    sendSuccess(res, 'Customer address created successfully', address, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateAddressHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const params = req.params as unknown as AddressIdParams;
    const input = req.body as UpdateCustomerAddressInput;
    const address = await updateCustomerAddress(customerProfileId, params.id, input);
    sendSuccess(res, 'Customer address updated successfully', address, 200);
  } catch (error) {
    next(error);
  }
}

export async function setDefaultAddressHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const params = req.params as unknown as AddressIdParams;
    const address = await setDefaultCustomerAddress(customerProfileId, params.id);
    sendSuccess(res, 'Default address updated successfully', address, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteAddressHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customerProfileId = await getCustomerProfileIdOrThrow(req);
    const params = req.params as unknown as AddressIdParams;
    await deleteCustomerAddress(customerProfileId, params.id);
    sendSuccess(res, 'Customer address deleted successfully', { id: params.id }, 200);
  } catch (error) {
    next(error);
  }
}

export async function getProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const profile = await getMyCustomerProfile(req.dbUser.id);
    sendSuccess(res, 'Customer profile retrieved successfully', profile, 200);
  } catch (error) {
    next(error);
  }
}

export async function updateProfileHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const input = req.body as UpdateCustomerProfileInput;
    const profile = await updateMyCustomerProfile(req.dbUser.id, input);
    sendSuccess(res, 'Customer profile updated successfully', profile, 200);
  } catch (error) {
    next(error);
  }
}

export async function uploadPhotoHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const input = req.body as UploadCustomerPhotoInput;
    const result = await uploadMyCustomerPhoto(req.dbUser.id, input);
    sendSuccess(res, 'Profile photo updated successfully', result, 200);
  } catch (error) {
    next(error);
  }
}

export async function getPreferencesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const preferences = await getMyCustomerPreferences(req.dbUser.id);
    sendSuccess(res, 'Customer preferences retrieved successfully', preferences, 200);
  } catch (error) {
    next(error);
  }
}

export async function updatePreferencesHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const input = req.body as UpdateCustomerPreferencesInput;
    const preferences = await updateMyCustomerPreferences(req.dbUser.id, input);
    sendSuccess(res, 'Customer preferences updated successfully', preferences, 200);
  } catch (error) {
    next(error);
  }
}

export async function accountDeletionRequestHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.dbUser) {
      throw new UnauthorizedError('Authentication required', 'AUTHENTICATION_REQUIRED');
    }
    const input = req.body as CustomerAccountDeletionRequestInput;
    const result = await requestAccountDeletion(req.dbUser.id, input);
    sendSuccess(res, 'Account deletion request processed', result, 200);
  } catch (error) {
    next(error);
  }
}
