import { apiClient } from '@/lib/axios';
import type {
  AdminCustomersQueryInput,
  AdminCustomersListResult,
  AdminCustomerSummaryDto,
  AdminCustomerDetailDto,
  ApiResponse,
  PaginatedApiResponse,
  PaginationMeta,
} from '@house-boy/shared';

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function extractAdminCustomerError(error: unknown, fallback: string): string {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { code?: string; message?: string };
      };
    };
    message?: string;
  };

  const status = err.response?.status;
  const serverMessage =
    err.response?.data?.error?.message || err.response?.data?.message || err.message;

  if (status === 401) {
    return 'Your admin session has expired. Please sign in again.';
  }
  if (status === 403) {
    return serverMessage || 'You do not have administrator permissions.';
  }
  if (status === 404) {
    return serverMessage || 'The customer was not found.';
  }

  return serverMessage || fallback;
}

export async function fetchAdminCustomers(
  params: AdminCustomersQueryInput = { page: 1, limit: 20 }
): Promise<AdminCustomersListResult> {
  const res = await apiClient.get<PaginatedApiResponse<AdminCustomerSummaryDto>>(
    '/admin/customers',
    {
      params,
    }
  );

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };

  return { items, pagination };
}

export async function fetchAdminCustomerDetail(
  customerId: string
): Promise<AdminCustomerDetailDto> {
  const res = await apiClient.get<ApiResponse<AdminCustomerDetailDto>>(
    `/admin/customers/${encodeURIComponent(customerId)}`
  );
  return res.data.data as AdminCustomerDetailDto;
}
