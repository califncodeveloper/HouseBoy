import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  toggleAdminCategoryStatus,
  fetchAdminServices,
  fetchAdminServiceDetail,
  createAdminService,
  updateAdminService,
  toggleAdminServiceStatus,
  fetchAdminServicePricing,
  createAdminServicePricing,
  updateAdminServicePricing,
  type AdminServicesQueryParams,
} from '../api/services.api';
import type {
  AdminCreateCategoryInput,
  AdminUpdateCategoryInput,
  AdminCreateServiceInput,
  AdminUpdateServiceInput,
  AdminCreatePricingInput,
  AdminUpdatePricingInput,
} from '@house-boy/shared';

export const adminServiceQueryKeys = {
  categories: (filter?: string) => ['admin', 'categories', filter ?? 'all'] as const,
  services: (params: AdminServicesQueryParams = {}) => ['admin', 'services', params] as const,
  serviceDetail: (id: string) => ['admin', 'service-detail', id] as const,
  servicePricing: (serviceId: string) => ['admin', 'service-pricing', serviceId] as const,
};

// ============================================================================
// Categories Queries & Mutations
// ============================================================================

export function useAdminCategoriesQuery(isActiveFilter?: 'true' | 'false' | 'all') {
  return useQuery({
    queryKey: adminServiceQueryKeys.categories(isActiveFilter),
    queryFn: () => fetchAdminCategories(isActiveFilter),
    staleTime: 1000 * 60 * 3,
  });
}

export function useCreateAdminCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminCreateCategoryInput) => createAdminCategory(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
    },
  });
}

export function useUpdateAdminCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AdminUpdateCategoryInput }) =>
      updateAdminCategory(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
    },
  });
}

export function useToggleCategoryStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleAdminCategoryStatus(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
    },
  });
}

// ============================================================================
// Services Queries & Mutations
// ============================================================================

export function useAdminServicesQuery(params: AdminServicesQueryParams = {}) {
  return useQuery({
    queryKey: adminServiceQueryKeys.services(params),
    queryFn: () => fetchAdminServices(params),
    staleTime: 1000 * 60 * 2,
  });
}

export function useAdminServiceDetailQuery(id: string | null) {
  return useQuery({
    queryKey: adminServiceQueryKeys.serviceDetail(id ?? ''),
    queryFn: () => fetchAdminServiceDetail(id as string),
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreateAdminServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdminCreateServiceInput) => createAdminService(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
  });
}

export function useUpdateAdminServiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AdminUpdateServiceInput }) =>
      updateAdminService(id, input),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
      queryClient.invalidateQueries({ queryKey: adminServiceQueryKeys.serviceDetail(updated.id) });
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
  });
}

export function useToggleServiceStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      toggleAdminServiceStatus(id, isActive),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
      queryClient.invalidateQueries({ queryKey: adminServiceQueryKeys.serviceDetail(updated.id) });
      queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
  });
}

// ============================================================================
// Pricing Queries & Mutations
// ============================================================================

export function useAdminServicePricingQuery(serviceId: string | null) {
  return useQuery({
    queryKey: adminServiceQueryKeys.servicePricing(serviceId ?? ''),
    queryFn: () => fetchAdminServicePricing(serviceId as string),
    enabled: Boolean(serviceId),
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreateAdminPricingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      serviceId,
      input,
    }: {
      serviceId: string;
      input: AdminCreatePricingInput;
    }) => createAdminServicePricing(serviceId, input),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: adminServiceQueryKeys.servicePricing(vars.serviceId),
      });
      queryClient.invalidateQueries({
        queryKey: adminServiceQueryKeys.serviceDetail(vars.serviceId),
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
    },
  });
}

export function useUpdateAdminPricingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pricingId,
      serviceId,
      input,
    }: {
      pricingId: string;
      serviceId: string;
      input: AdminUpdatePricingInput;
    }) => updateAdminServicePricing(pricingId, input),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: adminServiceQueryKeys.servicePricing(vars.serviceId),
      });
      queryClient.invalidateQueries({
        queryKey: adminServiceQueryKeys.serviceDetail(vars.serviceId),
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'services'] });
    },
  });
}
