import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  approveAdminWorker,
  fetchAdminWorkerDetail,
  fetchAdminWorkers,
  rejectAdminWorker,
  suspendAdminWorker,
  type AdminWorkersQueryParams,
} from '../api/workers.api';

export const adminWorkerQueryKeys = {
  list: (params: AdminWorkersQueryParams) => ['admin', 'workers', 'list', params] as const,
  detail: (id: string) => ['admin', 'workers', 'detail', id] as const,
  availability: (id: string) => ['admin', 'workers', 'availability', id] as const,
};

export function useAdminWorkersQuery(params: AdminWorkersQueryParams) {
  return useQuery({
    queryKey: adminWorkerQueryKeys.list(params),
    queryFn: () => fetchAdminWorkers(params),
    staleTime: 20_000,
    retry: 1,
  });
}

export function useAdminWorkerDetailQuery(workerId: string | null) {
  return useQuery({
    queryKey: adminWorkerQueryKeys.detail(workerId ?? ''),
    queryFn: () => fetchAdminWorkerDetail(workerId as string),
    enabled: Boolean(workerId),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useAdminWorkerAvailabilityOverviewQuery(workerId: string | null) {
  return useQuery({
    queryKey: adminWorkerQueryKeys.availability(workerId ?? ''),
    queryFn: () => import('../api/workers.api').then((m) => m.fetchAdminWorkerAvailabilityOverview(workerId as string)),
    enabled: Boolean(workerId),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useApproveWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workerId, notes }: { workerId: string; notes?: string }) =>
      approveAdminWorker(workerId, notes),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'workers'] });
      queryClient.setQueryData(adminWorkerQueryKeys.detail(updated.id), updated);
    },
  });
}

export function useRejectWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workerId, reason }: { workerId: string; reason: string }) =>
      rejectAdminWorker(workerId, reason),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'workers'] });
      queryClient.setQueryData(adminWorkerQueryKeys.detail(updated.id), updated);
    },
  });
}

export function useSuspendWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workerId, reason }: { workerId: string; reason: string }) =>
      suspendAdminWorker(workerId, reason),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'workers'] });
      queryClient.setQueryData(adminWorkerQueryKeys.detail(updated.id), updated);
    },
  });
}
