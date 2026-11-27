import { apiClient } from '@/lib/axios';
import type {
  AdminReviewItemDto,
  PaginatedApiResponse,
  PaginationMeta,
} from '@house-boy/shared';

export interface AdminReviewsQueryParams {
  page?: number;
  limit?: number;
  rating?: number;
  workerProfileId?: string;
  search?: string;
}

export interface AdminReviewsListResult {
  items: AdminReviewItemDto[];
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

export function extractAdminReviewError(error: unknown, fallback: string): string {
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
    return serverMessage || 'You do not have administrator permission to view reviews.';
  }
  return serverMessage || fallback;
}

export async function fetchAdminReviews(
  params: AdminReviewsQueryParams = {}
): Promise<AdminReviewsListResult> {
  const query: Record<string, string | number> = {};
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  if (params.rating) query.rating = params.rating;
  if (params.workerProfileId) query.workerProfileId = params.workerProfileId;
  if (params.search) query.search = params.search;

  const res = await apiClient.get<PaginatedApiResponse<AdminReviewItemDto>>(
    '/admin/reviews',
    { params: query }
  );

  return {
    items: res.data.data ?? [],
    pagination: res.data.pagination ?? DEFAULT_PAGINATION,
  };
}
