import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendLineChart } from './charts/TrendLineChart';
import { BarDistributionChart, type BarItem } from './charts/BarDistributionChart';
import type { RegistrationReportsDto } from '@house-boy/shared';

export interface RegistrationAnalyticsSectionProps {
  registrationReports?: RegistrationReportsDto;
  isLoading: boolean;
}

export const RegistrationAnalyticsSection: React.FC<RegistrationAnalyticsSectionProps> = ({
  registrationReports,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80" />
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80" />
      </div>
    );
  }

  const s = registrationReports?.summary;

  const trendSeries = [
    { key: 'customersCount', label: 'Customers', stroke: '#4F46E5' }, // Indigo
    { key: 'workersCount', label: 'Workers', stroke: '#D97706' }, // Amber
  ];

  const verificationColors: Record<string, string> = {
    approved: '#10B981', // Emerald
    pending: '#F59E0B', // Amber
    rejected: '#EF4444', // Red
    suspended: '#64748B', // Slate
  };

  const verificationItems: BarItem[] = (
    registrationReports?.workerVerificationDistribution || []
  ).map((item) => ({
    label: item.label,
    count: item.count,
    percentage: item.percentage,
    color: verificationColors[item.status] || '#1746A2',
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold font-heading text-[#182230]">
            Customer & Worker Registrations
          </h2>
          <p className="text-xs text-slate-500">
            Account acquisition trajectories and operational verification statuses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs bg-indigo-50/50 text-indigo-700 border-indigo-200">
            Lifetime Customers: {s?.totalCustomersAllTime ?? 0}
          </Badge>
          <Badge variant="outline" className="text-xs bg-amber-50/50 text-amber-700 border-amber-200">
            Lifetime Workers: {s?.totalWorkersAllTime ?? 0}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Registration Trend Chart */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              User Registration Trajectory
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              New customer accounts versus worker registrations created during selected period.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <TrendLineChart
              data={registrationReports?.timeline || []}
              series={trendSeries}
              height={220}
            />
          </CardContent>
        </Card>

        {/* Worker Verification Breakdown */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              Worker Operational Status
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Verification distribution across all platform workers in database.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <BarDistributionChart items={verificationItems} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
