import { apiClient } from '@/lib/axios';
import type {
  AdminWorkerDetailDto,
  AdminWorkerDocumentWithUrlDto,
  AdminWorkerSummaryDto,
  ApiResponse,
  PaginatedApiResponse,
  PaginationMeta,
  WorkerVerificationStatusType,
} from '@house-boy/shared';

export interface AdminWorkersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  verificationStatus?: WorkerVerificationStatusType;
  serviceId?: string;
  isAvailable?: boolean;
}

export interface AdminWorkersListResult {
  items: AdminWorkerSummaryDto[];
  pagination: PaginationMeta;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function extractAdminWorkerError(error: unknown, fallback: string): string {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { message?: string };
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
    return serverMessage || 'You do not have administrator permission for this action.';
  }
  if (status === 404) {
    return serverMessage || 'Worker profile not found.';
  }
  return serverMessage || fallback;
}

export async function fetchAdminWorkers(
  params: AdminWorkersQueryParams = {}
): Promise<AdminWorkersListResult> {
  const cleanParams: Record<string, string | number | boolean> = {
    page: params.page ?? 1,
    limit: params.limit ?? 15,
  };
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.verificationStatus) cleanParams.verificationStatus = params.verificationStatus;
  if (params.serviceId) cleanParams.serviceId = params.serviceId;
  if (params.isAvailable !== undefined) cleanParams.isAvailable = params.isAvailable;

  const res = await apiClient.get<PaginatedApiResponse<AdminWorkerSummaryDto>>('/admin/workers', {
    params: cleanParams,
  });

  const items = Array.isArray(res.data?.data) ? res.data.data : [];
  const pagination = res.data?.pagination ?? {
    ...DEFAULT_PAGINATION,
    totalItems: items.length,
  };
  return { items, pagination };
}

export async function fetchAdminWorkerDetail(workerId: string): Promise<AdminWorkerDetailDto> {
  const res = await apiClient.get<ApiResponse<AdminWorkerDetailDto>>(
    `/admin/workers/${encodeURIComponent(workerId)}`
  );
  return res.data.data as AdminWorkerDetailDto;
}

export async function fetchAdminWorkerDocuments(
  workerId: string
): Promise<AdminWorkerDocumentWithUrlDto[]> {
  const res = await apiClient.get<ApiResponse<AdminWorkerDocumentWithUrlDto[]>>(
    `/admin/workers/${encodeURIComponent(workerId)}/documents`
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}

export async function approveAdminWorker(
  workerId: string,
  notes?: string
): Promise<AdminWorkerDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminWorkerDetailDto>>(
    `/admin/workers/${encodeURIComponent(workerId)}/approve`,
    notes ? { notes } : {}
  );
  return res.data.data as AdminWorkerDetailDto;
}

export async function rejectAdminWorker(
  workerId: string,
  reason: string
): Promise<AdminWorkerDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminWorkerDetailDto>>(
    `/admin/workers/${encodeURIComponent(workerId)}/reject`,
    { reason }
  );
  return res.data.data as AdminWorkerDetailDto;
}

export async function suspendAdminWorker(
  workerId: string,
  reason: string
): Promise<AdminWorkerDetailDto> {
  const res = await apiClient.post<ApiResponse<AdminWorkerDetailDto>>(
    `/admin/workers/${encodeURIComponent(workerId)}/suspend`,
    { reason }
  );
  return res.data.data as AdminWorkerDetailDto;
}

export async function fetchAdminWorkerAvailabilityOverview(
  workerId: string
): Promise<import('@house-boy/shared').WorkerAvailabilityOverviewDto> {
  const res = await apiClient.get<ApiResponse<import('@house-boy/shared').WorkerAvailabilityOverviewDto>>(
    `/admin/workers/${encodeURIComponent(workerId)}/availability/overview`
  );
  return res.data.data as import('@house-boy/shared').WorkerAvailabilityOverviewDto;
}
