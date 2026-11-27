import { apiClient } from '@/lib/axios';
import type { ApiResponse } from '@house-boy/shared';

export interface AdminDashboardStats {
  customers: {
    total: number;
  };
  workers: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  bookings: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  };
  revenue: {
    actualRevenue: number | null;
    currency: string;
    isAvailable: boolean;
    reason?: string;
    transactionCount: number;
  };
}

/**
 * Fetches database-backed live statistics for the Admin Dashboard.
 */
export async function fetchAdminDashboardStats(): Promise<AdminDashboardStats> {
  const response = await apiClient.get<ApiResponse<AdminDashboardStats>>('/admin/dashboard/stats');
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to load dashboard statistics');
  }
  return response.data.data;
}
