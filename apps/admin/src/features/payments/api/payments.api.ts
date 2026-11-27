import { apiClient } from '@/lib/axios';

export interface AdminPaymentTransaction {
  id: string;
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  customerEmail: string;
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string | null;
  isDemo: boolean;
  errorCode: string | null;
  errorDescription: string | null;
  createdAt: string;
}

export interface AdminRevenueSummary {
  realRevenue: {
    totalAmount: number;
    currency: string;
    transactionCount: number;
    label: string;
  };
  demoVolume: {
    totalAmount: number;
    currency: string;
    successfulCount: number;
    failedCount: number;
    pendingCount: number;
    label: string;
  };
  totalPaymentRecords: number;
  paymentMode: string;
}

export interface AdminTransactionsQuery {
  page?: number;
  limit?: number;
  type?: 'all' | 'demo' | 'real';
  status?: string;
}

export async function fetchAdminTransactions(params: AdminTransactionsQuery = {}) {
  const res = await apiClient.get('/payments/admin/transactions', { params });
  return {
    items: (res.data?.data ?? []) as AdminPaymentTransaction[],
    pagination: res.data?.pagination,
  };
}

export async function fetchAdminRevenueSummary(): Promise<AdminRevenueSummary> {
  const res = await apiClient.get('/payments/admin/revenue-summary');
  return res.data?.data as AdminRevenueSummary;
}
