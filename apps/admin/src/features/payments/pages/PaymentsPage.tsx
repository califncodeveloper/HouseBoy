import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CreditCard,
  Download,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  fetchAdminRevenueSummary,
  fetchAdminTransactions,
} from '../api/payments.api';

export const PaymentsPage: React.FC = () => {
  const [filterType, setFilterType] = useState<'all' | 'demo' | 'real'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const {
    data: summary,
    isLoading: isSummaryLoading,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['admin', 'payments', 'revenue-summary'],
    queryFn: fetchAdminRevenueSummary,
    staleTime: 1000 * 30,
  });

  const {
    data: transactionsData,
    isLoading: isTxLoading,
    refetch: refetchTransactions,
  } = useQuery({
    queryKey: ['admin', 'payments', 'transactions', filterType, filterStatus],
    queryFn: () =>
      fetchAdminTransactions({
        type: filterType,
        status: filterStatus === 'all' ? undefined : filterStatus,
      }),
    staleTime: 1000 * 15,
  });

  const transactions = transactionsData?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold font-heading text-[#182230]">Payments & Settlements</h1>
            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 gap-1 text-xs">
              <Sparkles className="h-3 w-3" />
              Mode: {summary?.paymentMode ?? 'mock'}
            </Badge>
          </div>
          <p className="text-sm text-[#64748B]">
            Platform transaction settlement, simulated test payments, and revenue isolation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refetchSummary();
              void refetchTransactions();
            }}
            className="gap-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Revenue Isolation Cards (Separating Real Revenue from Demo Volume) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Real Revenue Card */}
        <Card className="border-[#E1E5EA] shadow-sm bg-gradient-to-br from-white to-emerald-50/30">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Actual Real Revenue
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-heading text-[#182230]">
              ₹{(summary?.realRevenue.totalAmount ?? 0).toFixed(2)}
            </div>
            <p className="text-xs text-emerald-700 font-medium mt-1">
              {summary?.realRevenue.transactionCount ?? 0} real settled transactions
            </p>
            <p className="text-[11px] text-[#64748B] mt-2 border-t pt-2 border-[#E1E5EA]">
              Strictly excludes demo/simulated transactions from statutory revenue.
            </p>
          </CardContent>
        </Card>

        {/* Demo Volume Card */}
        <Card className="border-amber-200 shadow-sm bg-gradient-to-br from-white to-amber-50/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Simulated Demo Volume
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Sparkles className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-heading text-amber-900">
              ₹{(summary?.demoVolume.totalAmount ?? 0).toFixed(2)}
            </div>
            <div className="flex gap-2 text-xs font-medium mt-1">
              <span className="text-emerald-700">✓ {summary?.demoVolume.successfulCount ?? 0} confirmed</span>
              <span className="text-red-700">✕ {summary?.demoVolume.failedCount ?? 0} failed</span>
              <span className="text-amber-700">⏱ {summary?.demoVolume.pendingCount ?? 0} pending</span>
            </div>
            <p className="text-[11px] text-amber-800/80 mt-2 border-t pt-2 border-amber-200">
              Non-financial test simulations for end-to-end customer journey testing.
            </p>
          </CardContent>
        </Card>

        {/* Total Ledger Records */}
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Total Ledger Records
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <CreditCard className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-heading text-[#182230]">
              {summary?.totalPaymentRecords ?? 0}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Active Payment entity rows
            </p>
            <p className="text-[11px] text-[#64748B] mt-2 border-t pt-2 border-[#E1E5EA]">
              Includes all pending reservations and settled bookings.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Transaction Log & Filtering */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardHeader className="pb-3 border-b border-[#E1E5EA]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Transaction Ledger</CardTitle>
              <CardDescription>
                Auditable payment transactions with explicit demo tagging.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Type Filters */}
              <div className="flex rounded-md border border-[#E1E5EA] p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-2.5 py-1 rounded font-medium ${
                    filterType === 'all' ? 'bg-white shadow-xs text-[#182230]' : 'text-[#64748B]'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('demo')}
                  className={`px-2.5 py-1 rounded font-medium ${
                    filterType === 'demo' ? 'bg-white shadow-xs text-amber-700' : 'text-[#64748B]'
                  }`}
                >
                  Demo Only
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('real')}
                  className={`px-2.5 py-1 rounded font-medium ${
                    filterType === 'real' ? 'bg-white shadow-xs text-emerald-700' : 'text-[#64748B]'
                  }`}
                >
                  Real Only
                </button>
              </div>

              {/* Status Filter */}
              <div className="flex rounded-md border border-[#E1E5EA] p-0.5 bg-slate-50 text-xs">
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className={`px-2 py-1 rounded font-medium ${
                    filterStatus === 'all' ? 'bg-white shadow-xs text-[#182230]' : 'text-[#64748B]'
                  }`}
                >
                  Any Status
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('captured')}
                  className={`px-2 py-1 rounded font-medium ${
                    filterStatus === 'captured' ? 'bg-white shadow-xs text-emerald-700' : 'text-[#64748B]'
                  }`}
                >
                  Captured
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('failed')}
                  className={`px-2 py-1 rounded font-medium ${
                    filterStatus === 'failed' ? 'bg-white shadow-xs text-red-700' : 'text-[#64748B]'
                  }`}
                >
                  Failed
                </button>
                <button
                  type="button"
                  onClick={() => setFilterStatus('initiated')}
                  className={`px-2 py-1 rounded font-medium ${
                    filterStatus === 'initiated' ? 'bg-white shadow-xs text-amber-700' : 'text-[#64748B]'
                  }`}
                >
                  Pending
                </button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isTxLoading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">Loading transactions...</div>
          ) : transactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              No transactions match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#182230]">
                <thead className="bg-[#F8FAFC] border-b border-[#E1E5EA] text-[#64748B] uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Booking Ref</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Method / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5EA]">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        #{tx.bookingReference}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{tx.customerName}</div>
                        <div className="text-[11px] text-[#64748B]">{tx.customerEmail}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {tx.isDemo ? (
                          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 font-semibold text-[10px]">
                            DEMO
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold text-[10px]">
                            REAL
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        ₹{tx.amount.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {tx.status === 'captured' ? (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                            Captured
                          </Badge>
                        ) : tx.status === 'failed' ? (
                          <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                            Failed
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                            Pending
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate text-[#64748B]">
                        {tx.errorDescription || tx.paymentMethod || 'demo_simulation'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
