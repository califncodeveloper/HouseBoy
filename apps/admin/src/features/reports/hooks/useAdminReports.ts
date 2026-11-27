import { useMutation, useQuery } from '@tanstack/react-query';
import {
  downloadReportCsv,
  fetchBookingReports,
  fetchCategoryReports,
  fetchRegistrationReports,
  fetchReportsOverview,
  fetchRevenueReports,
  fetchWorkerReports,
  type ReportQueryParams,
} from '../api/reports.api';
import type { ReportExportType } from '@house-boy/shared';

export const adminReportsKeys = {
  all: ['admin', 'reports'] as const,
  overview: (params: ReportQueryParams) => [...adminReportsKeys.all, 'overview', params] as const,
  bookings: (params: ReportQueryParams) => [...adminReportsKeys.all, 'bookings', params] as const,
  registrations: (params: ReportQueryParams) => [...adminReportsKeys.all, 'registrations', params] as const,
  revenue: (params: ReportQueryParams) => [...adminReportsKeys.all, 'revenue', params] as const,
  services: (params: ReportQueryParams) => [...adminReportsKeys.all, 'services', params] as const,
  workers: (params: ReportQueryParams) => [...adminReportsKeys.all, 'workers', params] as const,
};

export function useReportsOverviewQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.overview(params),
    queryFn: () => fetchReportsOverview(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useBookingReportsQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.bookings(params),
    queryFn: () => fetchBookingReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useRegistrationReportsQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.registrations(params),
    queryFn: () => fetchRegistrationReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useRevenueReportsQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.revenue(params),
    queryFn: () => fetchRevenueReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useCategoryReportsQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.services(params),
    queryFn: () => fetchCategoryReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useWorkerReportsQuery(params: ReportQueryParams) {
  return useQuery({
    queryKey: adminReportsKeys.workers(params),
    queryFn: () => fetchWorkerReports(params),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useDownloadReportCsvMutation() {
  return useMutation({
    mutationFn: ({ type, params }: { type: ReportExportType; params: ReportQueryParams }) =>
      downloadReportCsv(type, params),
  });
}
