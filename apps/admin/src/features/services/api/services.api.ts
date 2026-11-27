import { apiClient } from '@/lib/axios';
import type {
  AdminCategoryItem,
  AdminCreateCategoryInput,
  AdminUpdateCategoryInput,
  AdminServiceSummaryDto,
  AdminServiceDetailDto,
  AdminCreateServiceInput,
  AdminUpdateServiceInput,
  AdminPricingItemDto,
  AdminCreatePricingInput,
  AdminUpdatePricingInput,
  AdminServicesListResult,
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

export function extractAdminApiError(error: unknown, fallback: string): string {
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
    return serverMessage || 'You do not have administrator permissions for this action.';
  }
  if (status === 404) {
    return serverMessage || 'The requested resource was not found.';
  }
  if (status === 409) {
    return serverMessage || 'A unique constraint or date overlap conflict occurred.';
  }

  return serverMessage || fallback;
}

// ============================================================================
// Categories API
// ============================================================================

export async function fetchAdminCategories(
  isActiveFilter?: 'true' | 'false' | 'all'
): Promise<AdminCategoryItem[]> {
  const params = isActiveFilter ? { isActive: isActiveFilter } : undefined;
  const res = await apiClient.get<ApiResponse<AdminCategoryItem[]>>(
    '/admin/services/categories',
    { params }
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function createAdminCategory(
  input: AdminCreateCategoryInput
): Promise<AdminCategoryItem> {
  const res = await apiClient.post<ApiResponse<AdminCategoryItem>>(
    '/admin/services/categories',
    input
  );
  return res.data.data as AdminCategoryItem;
}

export async function updateAdminCategory(
  id: string,
  input: AdminUpdateCategoryInput
): Promise<AdminCategoryItem> {
  const res = await apiClient.patch<ApiResponse<AdminCategoryItem>>(
    `/admin/services/categories/${id}`,
    input
  );
  return res.data.data as AdminCategoryItem;
}

export async function toggleAdminCategoryStatus(
  id: string,
  isActive: boolean
): Promise<AdminCategoryItem> {
  const res = await apiClient.patch<ApiResponse<AdminCategoryItem>>(
    `/admin/services/categories/${id}/status`,
    { isActive }
  );
  return res.data.data as AdminCategoryItem;
}

// ============================================================================
// Services API
// ============================================================================

export interface AdminServicesQueryParams {
  page?: number;
  limit?: number;
  categoryId?: string;
  category?: string;
  search?: string;
  q?: string;
  isActive?: 'true' | 'false' | 'all';
  pricingModel?: string;
  sortBy?: 'name' | 'duration' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export async function fetchAdminServices(
  params: AdminServicesQueryParams = {}
): Promise<AdminServicesListResult> {
  const cleanParams: Record<string, string | number> = {
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };
  if (params.categoryId) cleanParams.categoryId = params.categoryId;
  if (params.category) cleanParams.category = params.category;
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.isActive && params.isActive !== 'all') cleanParams.isActive = params.isActive;
  if (params.pricingModel) cleanParams.pricingModel = params.pricingModel;
  if (params.sortBy) cleanParams.sortBy = params.sortBy;
  if (params.sortOrder) cleanParams.sortOrder = params.sortOrder;

  const res = await apiClient.get<PaginatedApiResponse<AdminServiceSummaryDto>>(
    '/admin/services',
    { params: cleanParams }
  );

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchAdminServiceDetail(
  idOrSlug: string
): Promise<AdminServiceDetailDto> {
  const res = await apiClient.get<ApiResponse<AdminServiceDetailDto>>(
    `/admin/services/${idOrSlug}`
  );
  return res.data.data as AdminServiceDetailDto;
}

export async function createAdminService(
  input: AdminCreateServiceInput
): Promise<AdminServiceDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminServiceDetailDto>>(
    '/admin/services',
    input
  );
  return res.data.data as AdminServiceDetailDto;
}

export async function updateAdminService(
  id: string,
  input: AdminUpdateServiceInput
): Promise<AdminServiceDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminServiceDetailDto>>(
    `/admin/services/${id}`,
    input
  );
  return res.data.data as AdminServiceDetailDto;
}

export async function toggleAdminServiceStatus(
  id: string,
  isActive: boolean
): Promise<AdminServiceDetailDto> {
  const res = await apiClient.patch<ApiResponse<AdminServiceDetailDto>>(
    `/admin/services/${id}/status`,
    { isActive }
  );
  return res.data.data as AdminServiceDetailDto;
}

// ============================================================================
// Pricing API
// ============================================================================

export async function fetchAdminServicePricing(
  serviceId: string
): Promise<AdminPricingItemDto[]> {
  const res = await apiClient.get<ApiResponse<AdminPricingItemDto[]>>(
    `/admin/services/${serviceId}/pricing`
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function createAdminServicePricing(
  serviceId: string,
  input: AdminCreatePricingInput
): Promise<AdminPricingItemDto> {
  const res = await apiClient.post<ApiResponse<AdminPricingItemDto>>(
    `/admin/services/${serviceId}/pricing`,
    input
  );
  return res.data.data as AdminPricingItemDto;
}

export async function updateAdminServicePricing(
  pricingId: string,
  input: AdminUpdatePricingInput
): Promise<AdminPricingItemDto> {
  const res = await apiClient.patch<ApiResponse<AdminPricingItemDto>>(
    `/admin/services/pricing/${pricingId}`,
    input
  );
  return res.data.data as AdminPricingItemDto;
}
