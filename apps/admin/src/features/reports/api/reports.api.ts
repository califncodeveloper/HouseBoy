import { apiClient } from '@/lib/axios';
import type {
  ApiResponse,
  BookingReportsDto,
  CategoryReportsDto,
  RegistrationReportsDto,
  ReportDatePreset,
  ReportExportType,
  ReportsOverviewDto,
  RevenueReportsDto,
  WorkerPerformanceReportsDto,
} from '@house-boy/shared';

export interface ReportQueryParams {
  preset?: ReportDatePreset;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  status?: string;
  allWorkers?: boolean;
}

/**
 * Stage 9.3 Reports API Client
 */
export async function fetchReportsOverview(params: ReportQueryParams): Promise<ReportsOverviewDto> {
  const response = await apiClient.get<ApiResponse<ReportsOverviewDto>>('/admin/reports/overview', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch reports overview');
  }
  return response.data.data;
}

export async function fetchBookingReports(params: ReportQueryParams): Promise<BookingReportsDto> {
  const response = await apiClient.get<ApiResponse<BookingReportsDto>>('/admin/reports/bookings', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch booking reports');
  }
  return response.data.data;
}

export async function fetchRegistrationReports(params: ReportQueryParams): Promise<RegistrationReportsDto> {
  const response = await apiClient.get<ApiResponse<RegistrationReportsDto>>('/admin/reports/registrations', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch registration reports');
  }
  return response.data.data;
}

export async function fetchRevenueReports(params: ReportQueryParams): Promise<RevenueReportsDto> {
  const response = await apiClient.get<ApiResponse<RevenueReportsDto>>('/admin/reports/revenue', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch revenue reports');
  }
  return response.data.data;
}

export async function fetchCategoryReports(params: ReportQueryParams): Promise<CategoryReportsDto> {
  const response = await apiClient.get<ApiResponse<CategoryReportsDto>>('/admin/reports/services', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch category performance reports');
  }
  return response.data.data;
}

export async function fetchWorkerReports(params: ReportQueryParams): Promise<WorkerPerformanceReportsDto> {
  const response = await apiClient.get<ApiResponse<WorkerPerformanceReportsDto>>('/admin/reports/workers', {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
      page: params.page,
      limit: params.limit,
      status: params.status,
      allWorkers: params.allWorkers,
    },
  });
  if (!response.data.data) {
    throw new Error(response.data.message || 'Failed to fetch worker performance reports');
  }
  return response.data.data;
}

/**
 * Triggers server-side CSV download in browser with sanitized headers & values
 */
export async function downloadReportCsv(type: ReportExportType, params: ReportQueryParams): Promise<void> {
  const response = await apiClient.get<Blob>(`/admin/reports/export/${type}`, {
    params: {
      preset: params.preset,
      startDate: params.startDate,
      endDate: params.endDate,
    },
    responseType: 'blob',
  });

  // Extract filename from Content-Disposition header if present
  let filename = `houseboy_${type}_report.csv`;
  const disposition = response.headers['content-disposition'];
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  // Create temporary anchor and click to trigger download
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
