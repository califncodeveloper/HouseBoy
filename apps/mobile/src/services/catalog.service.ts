import { apiClient } from './apiClient';
import type {
  ServiceCategory,
  ServiceItem,
  ServiceDetailItem,
  ServicesQueryParams,
  ServicesListResult,
  BookingSummary,
  CustomerAddress,
  PaginationMeta,
} from '../types/customer.types';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: unknown;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

/**
 * Unwraps standard House Boy ApiResponse<T> envelope while remaining resilient
 * to direct array payloads in unit test mocks.
 */
function unwrapArrayData<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const inner = (payload as ApiEnvelope<T[]>).data;
    return Array.isArray(inner) ? inner : [];
  }
  return [];
}

function unwrapObjectData<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  if ('success' in payload && 'data' in payload) {
    return ((payload as ApiEnvelope<T>).data ?? null) as T | null;
  }
  return payload as T;
}

/**
 * Catalog & Customer Service API functions.
 * Reuses existing authenticated apiClient.
 * If backend endpoints return 404 (unmounted module placeholder),
 * gracefully falls back to empty arrays while allowing network/500 errors to propagate to Query retry mechanisms.
 */

export async function fetchServiceCategories(): Promise<ServiceCategory[]> {
  try {
    const res = await apiClient.get<ApiEnvelope<ServiceCategory[]> | ServiceCategory[]>(
      '/services/categories'
    );
    return unwrapArrayData<ServiceCategory>(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function fetchPopularServices(limit = 6): Promise<ServiceItem[]> {
  try {
    const res = await apiClient.get<ApiEnvelope<ServiceItem[]> | ServiceItem[]>(
      '/services/popular',
      { params: { limit } }
    );
    return unwrapArrayData<ServiceItem>(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function fetchServices(
  params: ServicesQueryParams = {}
): Promise<ServicesListResult> {
  try {
    const res = await apiClient.get<ApiEnvelope<ServiceItem[]>>('/services', {
      params,
    });
    const items = unwrapArrayData<ServiceItem>(res.data);
    const pagination =
      res.data && typeof res.data === 'object' && 'pagination' in res.data && res.data.pagination
        ? res.data.pagination
        : {
            ...DEFAULT_PAGINATION,
            totalItems: items.length,
          };

    return { items, pagination };
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return { items: [], pagination: DEFAULT_PAGINATION };
    }
    throw error;
  }
}

export async function fetchServiceById(idOrSlug: string): Promise<ServiceDetailItem | null> {
  try {
    const res = await apiClient.get<ApiEnvelope<ServiceDetailItem> | ServiceDetailItem>(
      `/services/${encodeURIComponent(idOrSlug)}`
    );
    return unwrapObjectData<ServiceDetailItem>(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function fetchUpcomingBookings(): Promise<BookingSummary[]> {
  try {
    const res = await apiClient.get<ApiEnvelope<BookingSummary[]> | BookingSummary[]>(
      '/bookings/upcoming'
    );
    return unwrapArrayData<BookingSummary>(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function fetchCustomerAddresses(): Promise<CustomerAddress[]> {
  try {
    const res = await apiClient.get<ApiEnvelope<CustomerAddress[]> | CustomerAddress[]>(
      '/customers/addresses'
    );
    return unwrapArrayData<CustomerAddress>(res.data);
  } catch (error: unknown) {
    const err = error as { response?: { status?: number } };
    if (err.response?.status === 404) {
      return [];
    }
    throw error;
  }
}
