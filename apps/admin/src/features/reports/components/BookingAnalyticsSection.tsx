import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendLineChart } from './charts/TrendLineChart';
import { DonutBreakdownChart, type DonutSlice } from './charts/DonutBreakdownChart';
import type { BookingReportsDto } from '@house-boy/shared';

export interface BookingAnalyticsSectionProps {
  bookingReports?: BookingReportsDto;
  isLoading: boolean;
}

export const BookingAnalyticsSection: React.FC<BookingAnalyticsSectionProps> = ({
  bookingReports,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80">
          <CardHeader>
            <div className="h-4 w-40 bg-slate-200 rounded" />
          </CardHeader>
        </Card>
        <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-80">
          <CardHeader>
            <div className="h-4 w-40 bg-slate-200 rounded" />
          </CardHeader>
        </Card>
      </div>
    );
  }

  const s = bookingReports?.summary;
  const statusColors: Record<string, string> = {
    pending: '#F59E0B', // Amber
    confirmed: '#3B82F6', // Blue
    assigned: '#6366F1', // Indigo
    accepted: '#8B5CF6', // Purple
    in_progress: '#0EA5E9', // Sky
    completed: '#10B981', // Emerald
    cancelled: '#EF4444', // Red
  };

  const donutSlices: DonutSlice[] = (bookingReports?.statusDistribution || []).map((item) => ({
    label: item.label,
    count: item.count,
    percentage: item.percentage,
    color: statusColors[item.status] || '#94A3B8',
  }));

  const trendSeries = [
    { key: 'createdCount', label: 'Created', stroke: '#1746A2' },
    { key: 'completedCount', label: 'Completed', stroke: '#10B981' },
    { key: 'cancelledCount', label: 'Cancelled', stroke: '#EF4444' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold font-heading text-[#182230]">Booking Analytics</h2>
          <p className="text-xs text-slate-500">
            Real-time lifecycle volume, status breakdown, and completion versus cancellation trends.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="text-xs border-emerald-200 bg-emerald-50/50 text-emerald-700">
            Completed: {s?.completed ?? 0}
          </Badge>
          <Badge variant="outline" className="text-xs border-sky-200 bg-sky-50/50 text-sky-700">
            In Progress: {s?.inProgress ?? 0}
          </Badge>
          <Badge variant="outline" className="text-xs border-amber-200 bg-amber-50/50 text-amber-700">
            Pending: {s?.pending ?? 0}
          </Badge>
          <Badge variant="outline" className="text-xs border-red-200 bg-red-50/50 text-red-700">
            Cancelled: {s?.cancelled ?? 0}
          </Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Booking Timeline Trend */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              Booking Creation & Completion Trends
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Daily booking volume across creation date, job completion timestamp, and cancellations.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <TrendLineChart
              data={bookingReports?.timeline || []}
              series={trendSeries}
              height={220}
            />
          </CardContent>
        </Card>

        {/* Booking Status Distribution */}
        <Card className="border-[#E1E5EA] shadow-sm lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#182230]">
              Status Distribution
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Proportion of bookings created in this period grouped by actual status.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <DonutBreakdownChart
              slices={donutSlices}
              totalLabel="Bookings"
              size={180}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
