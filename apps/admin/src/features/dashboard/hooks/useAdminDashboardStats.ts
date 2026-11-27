import { useQuery } from '@tanstack/react-query';
import { fetchAdminDashboardStats, type AdminDashboardStats } from '../api/dashboard.api';

export const adminDashboardQueryKeys = {
  stats: ['admin', 'dashboard', 'stats'] as const,
};

export function useAdminDashboardStatsQuery() {
  return useQuery<AdminDashboardStats, Error>({
    queryKey: adminDashboardQueryKeys.stats,
    queryFn: fetchAdminDashboardStats,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
