import { apiClient } from './apiClient';
import type {
  CustomerProfileDetailDto,
  CustomerPreferencesDto,
  AccountDeletionRequestResult,
  UpdateCustomerProfileInput,
  UploadCustomerPhotoInput,
  UpdateCustomerPreferencesInput,
  CustomerAccountDeletionRequestInput,
} from '@house-boy/shared';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: { code?: string; message?: string } | null;
}

export async function fetchCustomerProfile(): Promise<CustomerProfileDetailDto> {
  const res = await apiClient.get<ApiEnvelope<CustomerProfileDetailDto>>('/customers/profile');
  return res.data.data as CustomerProfileDetailDto;
}

export async function updateCustomerProfile(
  payload: UpdateCustomerProfileInput
): Promise<CustomerProfileDetailDto> {
  const res = await apiClient.patch<ApiEnvelope<CustomerProfileDetailDto>>(
    '/customers/profile',
    payload
  );
  return res.data.data as CustomerProfileDetailDto;
}

export async function uploadCustomerPhoto(
  payload: UploadCustomerPhotoInput
): Promise<{ avatarUrl: string }> {
  const res = await apiClient.post<ApiEnvelope<{ avatarUrl: string }>>(
    '/customers/profile/photo',
    payload
  );
  return res.data.data as { avatarUrl: string };
}

export async function fetchCustomerPreferences(): Promise<CustomerPreferencesDto> {
  const res = await apiClient.get<ApiEnvelope<CustomerPreferencesDto>>('/customers/preferences');
  return res.data.data as CustomerPreferencesDto;
}

export async function updateCustomerPreferences(
  payload: UpdateCustomerPreferencesInput
): Promise<CustomerPreferencesDto> {
  const res = await apiClient.patch<ApiEnvelope<CustomerPreferencesDto>>(
    '/customers/preferences',
    payload
  );
  return res.data.data as CustomerPreferencesDto;
}

export async function requestAccountDeletion(
  payload: CustomerAccountDeletionRequestInput
): Promise<AccountDeletionRequestResult> {
  const res = await apiClient.post<ApiEnvelope<AccountDeletionRequestResult>>(
    '/customers/account-deletion-request',
    payload
  );
  return res.data.data as AccountDeletionRequestResult;
}
