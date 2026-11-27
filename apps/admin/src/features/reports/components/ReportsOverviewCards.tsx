import React from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Ban,
  Users,
  UserCheck,
  IndianRupee,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { ReportsOverviewDto } from '@house-boy/shared';

export interface ReportsOverviewCardsProps {
  overview?: ReportsOverviewDto;
  isLoading: boolean;
}

export const ReportsOverviewCards: React.FC<ReportsOverviewCardsProps> = ({
  overview,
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Card key={idx} className="border-[#E1E5EA] shadow-sm animate-pulse">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="h-3 w-16 bg-slate-200 rounded" />
              <div className="h-7 w-7 bg-slate-200 rounded-md" />
            </CardHeader>
            <CardContent>
              <div className="h-6 w-14 bg-slate-200 rounded mb-1" />
              <div className="h-2.5 w-20 bg-slate-100 rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const s = overview?.summary;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {/* 1. Total Bookings */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Total Bookings
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-[#1746A2]">
            <CalendarCheck className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-[#182230]">
            {(s?.totalBookings ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Created in period</p>
        </CardContent>
      </Card>

      {/* 2. Completed Bookings */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Completed
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-emerald-700">
            {(s?.completedBookings ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Jobs completed</p>
        </CardContent>
      </Card>

      {/* 3. Cancelled Bookings */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Cancelled
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-red-50 text-red-600">
            <Ban className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-red-700">
            {(s?.cancelledBookings ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Cancelled bookings</p>
        </CardContent>
      </Card>

      {/* 4. New Customers */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            New Customers
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-50 text-indigo-600">
            <Users className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-[#182230]">
            {(s?.newCustomers ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Registered in period</p>
        </CardContent>
      </Card>

      {/* 5. New Workers */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            New Workers
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 text-amber-600">
            <UserCheck className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-[#182230]">
            {(s?.newWorkers ?? 0).toLocaleString()}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Registered in period</p>
        </CardContent>
      </Card>

      {/* 6. Production Captured Revenue */}
      <Card className="border-[#E1E5EA] shadow-sm hover:shadow transition-shadow">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
          <CardTitle className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Captured Revenue
          </CardTitle>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
            <IndianRupee className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-xl font-bold font-heading text-[#182230] truncate" title={formatInr(s?.capturedRevenue ?? 0)}>
            {formatInr(s?.capturedRevenue ?? 0)}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-emerald-50/50 text-emerald-700 border-emerald-200">
              {s?.transactionCount ?? 0} {s?.transactionCount === 1 ? 'tx' : 'txns'}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
