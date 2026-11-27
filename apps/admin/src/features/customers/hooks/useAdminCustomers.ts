import { useQuery } from '@tanstack/react-query';
import type { AdminCustomersQueryInput } from '@house-boy/shared';
import { fetchAdminCustomers, fetchAdminCustomerDetail } from '../api/customers.api';

export const adminCustomerQueryKeys = {
  all: ['admin', 'customers'] as const,
  list: (params: AdminCustomersQueryInput) => ['admin', 'customers', 'list', params] as const,
  detail: (id: string | null) => ['admin', 'customers', 'detail', id] as const,
};

export function useAdminCustomersQuery(params: AdminCustomersQueryInput = { page: 1, limit: 20 }) {
  return useQuery({
    queryKey: adminCustomerQueryKeys.list(params),
    queryFn: () => fetchAdminCustomers(params),
    staleTime: 1000 * 30, // 30 seconds
  });
}

export function useAdminCustomerDetailQuery(customerId: string | null) {
  return useQuery({
    queryKey: adminCustomerQueryKeys.detail(customerId),
    queryFn: () => fetchAdminCustomerDetail(customerId!),
    enabled: Boolean(customerId),
    staleTime: 1000 * 30,
  });
}
