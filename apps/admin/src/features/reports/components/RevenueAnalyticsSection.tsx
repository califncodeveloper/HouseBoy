import React from 'react';
import { IndianRupee, ShieldCheck, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendLineChart } from './charts/TrendLineChart';
import { BarDistributionChart, type BarItem } from './charts/BarDistributionChart';
import type { RevenueReportsDto } from '@house-boy/shared';

export interface RevenueAnalyticsSectionProps {
  revenueReports?: RevenueReportsDto;
  isLoading: boolean;
}

export const RevenueAnalyticsSection: React.FC<RevenueAnalyticsSectionProps> = ({
  revenueReports,
  isLoading,
}) => {
  const formatInr = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80" />
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80" />
      </div>
    );
  }

  const s = revenueReports?.summary;

  const trendSeries = [
    { key: 'amount', label: 'Captured Revenue (₹)', stroke: '#10B981' },
  ];

  const methodItems: BarItem[] = (revenueReports?.paymentMethodBreakdown || []).map((m) => ({
    label: m.key.toUpperCase(),
    count: m.amount,
    percentage: m.percentage,
    sublabel: `${m.count} ${m.count === 1 ? 'transaction' : 'transactions'}`,
    color: '#059669',
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold font-heading text-[#182230]">Revenue Analytics</h2>
          <p className="text-xs text-slate-500">
            Captured production revenue strictly audited from database transactions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs bg-emerald-50/50 text-emerald-700 border-emerald-200">
            <ShieldCheck className="h-3 w-3 mr-1 text-emerald-600" />
            Excludes Simulated Demo Payments
          </Badge>
          <Badge variant="outline" className="text-xs bg-slate-50 text-slate-700 border-slate-200">
            Net Revenue: {formatInr(s?.netRevenue ?? s?.capturedRevenue ?? 0)}
          </Badge>
        </div>
      </div>

      {/* Strict Payment Audit Notice */}
      <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-3 text-xs text-emerald-900 flex items-start gap-2.5">
        <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
        <div>
          <strong>Verified Database Audit:</strong> Only successfully captured production payment transactions
          are included in platform revenue. Pending payments, failed attempts, and sandbox simulations are strictly excluded.
          {s?.refunds?.note && (
            <span className="block mt-0.5 text-slate-600 font-normal">
              Refund Status: {s.refunds.note}.
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Revenue Trajectory Chart */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              Captured Revenue Trend
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Daily incoming funds in INR (₹) from verified captured payments.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <TrendLineChart
              data={revenueReports?.timeline || []}
              series={trendSeries}
              height={220}
              valueFormatter={(v) => `₹${v.toLocaleString()}`}
            />
          </CardContent>
        </Card>

        {/* Payment Methods Breakdown */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              Revenue by Payment Method
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Distribution of incoming revenue by payment rail and method.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <BarDistributionChart
              items={methodItems}
              valueFormatter={(val) => formatInr(val)}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
