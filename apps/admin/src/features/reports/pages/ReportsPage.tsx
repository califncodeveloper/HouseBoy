import React, { useState } from 'react';
import { BarChart3, AlertCircle, RefreshCw, Layers } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DateRangeFilter } from '../components/DateRangeFilter';
import { ReportsOverviewCards } from '../components/ReportsOverviewCards';
import { BookingAnalyticsSection } from '../components/BookingAnalyticsSection';
import { RegistrationAnalyticsSection } from '../components/RegistrationAnalyticsSection';
import { RevenueAnalyticsSection } from '../components/RevenueAnalyticsSection';
import { CategoryPerformanceSection } from '../components/CategoryPerformanceSection';
import { WorkerPerformanceSection } from '../components/WorkerPerformanceSection';
import {
  useReportsOverviewQuery,
  useBookingReportsQuery,
  useRegistrationReportsQuery,
  useRevenueReportsQuery,
  useCategoryReportsQuery,
  useWorkerReportsQuery,
  useDownloadReportCsvMutation,
} from '../hooks/useAdminReports';
import type { ReportDatePreset, ReportExportType } from '@house-boy/shared';

export const ReportsPage: React.FC = () => {
  // Shared filter state
  const [preset, setPreset] = useState<ReportDatePreset>('last_30_days');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [workerPage, setWorkerPage] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'all' | 'bookings' | 'registrations' | 'revenue' | 'services' | 'workers'>('all');

  const queryParams = {
    preset,
    startDate: preset === 'custom' ? startDate : undefined,
    endDate: preset === 'custom' ? endDate : undefined,
  };

  // Queries for all reporting sections
  const overviewQuery = useReportsOverviewQuery(queryParams);
  const bookingQuery = useBookingReportsQuery(queryParams);
  const registrationQuery = useRegistrationReportsQuery(queryParams);
  const revenueQuery = useRevenueReportsQuery(queryParams);
  const categoryQuery = useCategoryReportsQuery(queryParams);
  const workerQuery = useWorkerReportsQuery({ ...queryParams, page: workerPage, limit: 10 });

  const exportMutation = useDownloadReportCsvMutation();

  const isFetchingAny =
    overviewQuery.isFetching ||
    bookingQuery.isFetching ||
    registrationQuery.isFetching ||
    revenueQuery.isFetching ||
    categoryQuery.isFetching ||
    workerQuery.isFetching;

  const handleRefreshAll = () => {
    overviewQuery.refetch();
    bookingQuery.refetch();
    registrationQuery.refetch();
    revenueQuery.refetch();
    categoryQuery.refetch();
    workerQuery.refetch();
  };

  const handleExport = (type: ReportExportType) => {
    exportMutation.mutate({ type, params: queryParams });
  };

  const handlePresetChange = (newPreset: ReportDatePreset) => {
    setPreset(newPreset);
    setWorkerPage(1);
  };

  const handleCustomRangeChange = (sDate: string, eDate: string) => {
    setStartDate(sDate);
    setEndDate(eDate);
    setPreset('custom');
    setWorkerPage(1);
  };

  const anyError =
    overviewQuery.error ||
    bookingQuery.error ||
    registrationQuery.error ||
    revenueQuery.error ||
    categoryQuery.error ||
    workerQuery.error;

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold font-heading text-[#182230]">Reports & Analytics</h1>
            <Badge variant="orange" className="text-xs font-semibold">
              Stage 9.3
            </Badge>
          </div>
          <p className="text-sm text-[#64748B]">
            Platform booking performance, registration velocity, and verified production revenue.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success" className="px-3 py-1 text-xs font-semibold gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            MySQL Database Verified
          </Badge>
        </div>
      </div>

      {/* Shared Date Filters & Export */}
      <DateRangeFilter
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        onPresetChange={handlePresetChange}
        onCustomRangeChange={handleCustomRangeChange}
        onRefresh={handleRefreshAll}
        isFetching={isFetchingAny}
        onExport={handleExport}
        isExporting={exportMutation.isPending}
        resolvedRange={overviewQuery.data?.dateRange}
      />

      {/* Global Error Banner with Retry */}
      {anyError && (
        <Card className="border-red-200 bg-red-50/50 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-red-700">
              <AlertCircle className="h-5 w-5" />
              <CardTitle className="text-base">Unable to load one or more report datasets</CardTitle>
            </div>
            <CardDescription className="text-red-600">
              {anyError.message || 'An unexpected error occurred while generating reports from the database.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshAll}
              className="border-red-300 text-red-700 hover:bg-red-100/50 gap-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Loading Reports
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 1. Overview Summary Cards */}
      <ReportsOverviewCards
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
      />

      {/* Section Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E1E5EA] pb-2">
        <span className="text-xs font-semibold text-slate-500 mr-2 uppercase tracking-wider">
          Jump to:
        </span>
        {[
          { id: 'all', label: 'All Reports' },
          { id: 'bookings', label: 'Bookings' },
          { id: 'registrations', label: 'Registrations' },
          { id: 'revenue', label: 'Revenue' },
          { id: 'services', label: 'Service Categories' },
          { id: 'workers', label: 'Worker Performance' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3 py-1 text-xs font-medium rounded-full transition-colors ${
              activeTab === tab.id
                ? 'bg-[#1746A2] text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Detailed Report Sections */}
      <div className="space-y-8">
        {(activeTab === 'all' || activeTab === 'bookings') && (
          <BookingAnalyticsSection
            bookingReports={bookingQuery.data}
            isLoading={bookingQuery.isLoading}
          />
        )}

        {(activeTab === 'all' || activeTab === 'registrations') && (
          <RegistrationAnalyticsSection
            registrationReports={registrationQuery.data}
            isLoading={registrationQuery.isLoading}
          />
        )}

        {(activeTab === 'all' || activeTab === 'revenue') && (
          <RevenueAnalyticsSection
            revenueReports={revenueQuery.data}
            isLoading={revenueQuery.isLoading}
          />
        )}

        {(activeTab === 'all' || activeTab === 'services') && (
          <CategoryPerformanceSection
            categoryReports={categoryQuery.data}
            isLoading={categoryQuery.isLoading}
          />
        )}

        {(activeTab === 'all' || activeTab === 'workers') && (
          <WorkerPerformanceSection
            workerReports={workerQuery.data}
            isLoading={workerQuery.isLoading}
            page={workerPage}
            onPageChange={(p) => setWorkerPage(p)}
          />
        )}
      </div>
    </div>
  );
};
