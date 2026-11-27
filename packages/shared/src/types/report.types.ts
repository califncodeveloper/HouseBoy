export type ReportDatePreset =
  | 'today'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'previous_month'
  | 'custom';

export interface ReportDateRange {
  preset: ReportDatePreset;
  startDate: string; // YYYY-MM-DD (Asia/Kolkata)
  endDate: string; // YYYY-MM-DD (Asia/Kolkata)
  startUtc: string; // ISO string for beginning of range (00:00:00.000 IST)
  endUtc: string; // ISO string for end of range (23:59:59.999 IST)
  timezone: string; // 'Asia/Kolkata'
  daysCount: number;
}

export interface ReportsOverviewDto {
  dateRange: ReportDateRange;
  summary: {
    totalBookings: number;
    completedBookings: number;
    pendingBookings: number;
    inProgressBookings: number;
    cancelledBookings: number;
    newCustomers: number;
    newWorkers: number;
    capturedRevenue: number;
    transactionCount: number;
    currency: string;
    isRevenueAvailable: boolean;
  };
}

export interface BookingStatusDistributionItem {
  status: string;
  count: number;
  percentage: number;
  label: string;
}

export interface BookingTimelineItem {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  createdCount: number;
  completedCount: number;
  cancelledCount: number;
}

export interface BookingReportsDto {
  dateRange: ReportDateRange;
  summary: {
    total: number;
    completed: number;
    pending: number;
    inProgress: number;
    cancelled: number;
    confirmed: number;
    other: number;
  };
  statusDistribution: BookingStatusDistributionItem[];
  timeline: BookingTimelineItem[];
}

export interface WorkerVerificationDistributionItem {
  status: string;
  count: number;
  percentage: number;
  label: string;
}

export interface RegistrationTimelineItem {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  customersCount: number;
  workersCount: number;
}

export interface RegistrationReportsDto {
  dateRange: ReportDateRange;
  summary: {
    newCustomers: number;
    newWorkers: number;
    totalCustomersAllTime: number;
    totalWorkersAllTime: number;
  };
  workerVerificationDistribution: WorkerVerificationDistributionItem[];
  timeline: RegistrationTimelineItem[];
}

export interface RevenueTimelineItem {
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  amount: number;
  transactionCount: number;
}

export interface PaymentBreakdownItem {
  key: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface RevenueReportsDto {
  dateRange: ReportDateRange;
  summary: {
    capturedRevenue: number;
    transactionCount: number;
    currency: string;
    isAvailable: boolean;
    refunds: {
      totalRefunded: number;
      count: number;
      isAvailable: boolean;
      note?: string;
    };
    netRevenue: number | null;
  };
  timeline: RevenueTimelineItem[];
  providerBreakdown: PaymentBreakdownItem[];
  paymentMethodBreakdown: PaymentBreakdownItem[];
}

export interface ServiceCategoryPerformanceItem {
  categoryId: string;
  name: string;
  slug: string;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  sharePercentage: number;
  revenue: number;
}

export interface CategoryReportsDto {
  dateRange: ReportDateRange;
  totalBookings: number;
  categories: ServiceCategoryPerformanceItem[];
}

export interface WorkerPerformanceItem {
  id: string; // User ID
  workerProfileId: string;
  fullName: string;
  email: string;
  phone?: string;
  verificationStatus: string;
  assignedBookingsCount: number;
  completedBookingsCount: number;
  cancelledBookingsCount: number;
  averageRating: number | null;
  totalReviews: number;
  totalCompletedJobsAllTime: number;
}

export interface WorkerPerformanceReportsDto {
  dateRange: ReportDateRange;
  workers: WorkerPerformanceItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type ReportExportType =
  | 'bookings'
  | 'revenue'
  | 'services'
  | 'workers'
  | 'registrations';
