import {
  BookingStatus,
  Role,
  TransactionStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { BadRequestError } from '../../../common/errors/app-error.js';
import {
  generateDateBuckets,
  getKolkataDateString,
  resolveReportDateRange,
} from './date-range.utils.js';
import {
  buildCsv,
  buildExportFilename,
  formatInrForCsv,
} from './csv-export.utils.js';
import type {
  BookingReportsDto,
  BookingStatusDistributionItem,
  CategoryReportsDto,
  RegistrationReportsDto,
  ReportDatePreset,
  ReportExportType,
  ReportsOverviewDto,
  RevenueReportsDto,
  ServiceCategoryPerformanceItem,
  WorkerPerformanceItem,
  WorkerPerformanceReportsDto,
} from '@house-boy/shared';

export interface DateFilterInput {
  preset?: ReportDatePreset;
  startDate?: string;
  endDate?: string;
}

export interface WorkerFilterInput extends DateFilterInput {
  page?: number;
  limit?: number;
  status?: string;
  allWorkers?: boolean;
}

/**
 * Stage 9.3 Reports & Analytics Service
 * Derives accurate, genuine platform metrics from MySQL with zero mock or fabricated data.
 */
export class AdminReportsService {
  /**
   * 1. Overview Summary Metrics
   */
  async getReportsOverview(input: DateFilterInput): Promise<ReportsOverviewDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);

    const [
      totalBookings,
      bookingStatusGroups,
      newCustomers,
      newWorkers,
      revenueAggregate,
    ] = await Promise.all([
      // Bookings created in date range
      prisma.booking.count({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
      }),

      // Bookings created in date range grouped by status
      prisma.booking.groupBy({
        by: ['status'],
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        _count: {
          _all: true,
        },
      }),

      // New customers registered in date range
      prisma.user.count({
        where: {
          deletedAt: null,
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
          userRoles: {
            some: {
              role: Role.customer,
            },
          },
        },
      }),

      // New workers registered in date range
      prisma.workerProfile.count({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
      }),

      // Successful captured production payments during date range
      prisma.paymentTransaction.aggregate({
        where: {
          status: TransactionStatus.captured,
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
          NOT: {
            paymentMethod: 'demo_simulation',
          },
        },
        _sum: {
          amount: true,
        },
        _count: {
          _all: true,
        },
      }),
    ]);

    let completedBookings = 0;
    let pendingBookings = 0;
    let inProgressBookings = 0;
    let cancelledBookings = 0;

    for (const group of bookingStatusGroups) {
      const count = group._count._all;
      switch (group.status) {
        case BookingStatus.completed:
          completedBookings += count;
          break;
        case BookingStatus.pending:
          pendingBookings += count;
          break;
        case BookingStatus.in_progress:
        case BookingStatus.confirmed:
        case BookingStatus.assigned:
        case BookingStatus.accepted:
          inProgressBookings += count;
          break;
        case BookingStatus.cancelled:
          cancelledBookings += count;
          break;
      }
    }

    const rawRevenue = revenueAggregate._sum.amount;
    const capturedRevenue = rawRevenue !== null ? Number(rawRevenue) : 0;
    const transactionCount = revenueAggregate._count._all;

    return {
      dateRange: range,
      summary: {
        totalBookings,
        completedBookings,
        pendingBookings,
        inProgressBookings,
        cancelledBookings,
        newCustomers,
        newWorkers,
        capturedRevenue,
        transactionCount,
        currency: 'INR',
        isRevenueAvailable: true,
      },
    };
  }

  /**
   * 2. Booking Reports & Status Distribution
   */
  async getBookingReports(input: DateFilterInput): Promise<BookingReportsDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);

    const [statusGroups, rawBookings] = await Promise.all([
      prisma.booking.groupBy({
        by: ['status'],
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        _count: {
          _all: true,
        },
      }),

      prisma.booking.findMany({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          actualEndTime: true,
          cancelledAt: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      }),
    ]);

    let total = 0;
    let completed = 0;
    let pending = 0;
    let inProgress = 0;
    let cancelled = 0;
    let confirmed = 0;
    let other = 0;

    const statusCounts: Record<string, number> = {};

    for (const group of statusGroups) {
      const count = group._count._all;
      total += count;
      statusCounts[group.status] = count;

      switch (group.status) {
        case BookingStatus.completed:
          completed += count;
          break;
        case BookingStatus.pending:
          pending += count;
          break;
        case BookingStatus.in_progress:
          inProgress += count;
          break;
        case BookingStatus.cancelled:
          cancelled += count;
          break;
        case BookingStatus.confirmed:
          confirmed += count;
          break;
        default:
          other += count;
          break;
      }
    }

    const statusLabels: Record<string, string> = {
      pending: 'Pending Approval',
      confirmed: 'Confirmed',
      assigned: 'Assigned',
      accepted: 'Accepted',
      in_progress: 'In Progress',
      completed: 'Completed',
      cancelled: 'Cancelled',
    };

    const allStatuses = [
      BookingStatus.completed,
      BookingStatus.in_progress,
      BookingStatus.confirmed,
      BookingStatus.assigned,
      BookingStatus.accepted,
      BookingStatus.pending,
      BookingStatus.cancelled,
    ];

    const statusDistribution: BookingStatusDistributionItem[] = allStatuses
      .filter((st) => (statusCounts[st] || 0) > 0)
      .map((st) => {
        const count = statusCounts[st] || 0;
        const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0;
        return {
          status: st,
          count,
          percentage,
          label: statusLabels[st] || st,
        };
      });

    // Generate daily timeline buckets
    const bucketDates = generateDateBuckets(range.startDate, range.endDate);
    const timelineMap = new Map<
      string,
      { createdCount: number; completedCount: number; cancelledCount: number }
    >();

    for (const d of bucketDates) {
      timelineMap.set(d, { createdCount: 0, completedCount: 0, cancelledCount: 0 });
    }

    for (const b of rawBookings) {
      const createdDateStr = getKolkataDateString(b.createdAt);
      const entry = timelineMap.get(createdDateStr);
      if (entry) {
        entry.createdCount += 1;
      }

      if (b.status === BookingStatus.completed) {
        const completedDateStr = b.actualEndTime
          ? getKolkataDateString(b.actualEndTime)
          : createdDateStr;
        const compEntry = timelineMap.get(completedDateStr);
        if (compEntry) {
          compEntry.completedCount += 1;
        }
      }

      if (b.status === BookingStatus.cancelled) {
        const cancelledDateStr = b.cancelledAt
          ? getKolkataDateString(b.cancelledAt)
          : createdDateStr;
        const cancEntry = timelineMap.get(cancelledDateStr);
        if (cancEntry) {
          cancEntry.cancelledCount += 1;
        }
      }
    }

    const timeline = bucketDates.map((date) => {
      const data = timelineMap.get(date)!;
      return {
        date,
        createdCount: data.createdCount,
        completedCount: data.completedCount,
        cancelledCount: data.cancelledCount,
      };
    });

    return {
      dateRange: range,
      summary: {
        total,
        completed,
        pending,
        inProgress,
        cancelled,
        confirmed,
        other,
      },
      statusDistribution,
      timeline,
    };
  }

  /**
   * 3. Customer & Worker Registration Reports
   */
  async getRegistrationReports(input: DateFilterInput): Promise<RegistrationReportsDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);

    const [
      newCustomers,
      newWorkers,
      totalCustomersAllTime,
      totalWorkersAllTime,
      workerVerificationGroups,
      customerUsers,
      workerProfiles,
    ] = await Promise.all([
      // New customers in date range
      prisma.user.count({
        where: {
          deletedAt: null,
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
          userRoles: {
            some: {
              role: Role.customer,
            },
          },
        },
      }),

      // New workers in date range
      prisma.workerProfile.count({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
      }),

      // All-time customer total
      prisma.user.count({
        where: {
          deletedAt: null,
          userRoles: {
            some: {
              role: Role.customer,
            },
          },
        },
      }),

      // All-time worker total
      prisma.workerProfile.count(),

      // Worker verification distribution
      prisma.workerProfile.groupBy({
        by: ['verificationStatus'],
        _count: {
          _all: true,
        },
      }),

      // Customer creations in date range for timeline
      prisma.user.findMany({
        where: {
          deletedAt: null,
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
          userRoles: {
            some: {
              role: Role.customer,
            },
          },
        },
        select: {
          createdAt: true,
        },
      }),

      // Worker creations in date range for timeline
      prisma.workerProfile.findMany({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        select: {
          createdAt: true,
        },
      }),
    ]);

    const verificationLabels: Record<string, string> = {
      pending: 'Pending Verification',
      approved: 'Approved / Active',
      rejected: 'Rejected',
      suspended: 'Suspended',
    };

    const statusPriority = [
      WorkerVerificationStatus.approved,
      WorkerVerificationStatus.pending,
      WorkerVerificationStatus.rejected,
      WorkerVerificationStatus.suspended,
    ];

    const workerVerificationDistribution = statusPriority.map((status) => {
      const match = workerVerificationGroups.find((g) => g.verificationStatus === status);
      const count = match ? match._count._all : 0;
      const percentage =
        totalWorkersAllTime > 0
          ? Number(((count / totalWorkersAllTime) * 100).toFixed(1))
          : 0;
      return {
        status,
        count,
        percentage,
        label: verificationLabels[status] || status,
      };
    });

    // Build timeline
    const bucketDates = generateDateBuckets(range.startDate, range.endDate);
    const timelineMap = new Map<string, { customersCount: number; workersCount: number }>();
    for (const d of bucketDates) {
      timelineMap.set(d, { customersCount: 0, workersCount: 0 });
    }

    for (const c of customerUsers) {
      const dateStr = getKolkataDateString(c.createdAt);
      const entry = timelineMap.get(dateStr);
      if (entry) {
        entry.customersCount += 1;
      }
    }

    for (const w of workerProfiles) {
      const dateStr = getKolkataDateString(w.createdAt);
      const entry = timelineMap.get(dateStr);
      if (entry) {
        entry.workersCount += 1;
      }
    }

    const timeline = bucketDates.map((date) => {
      const data = timelineMap.get(date)!;
      return {
        date,
        customersCount: data.customersCount,
        workersCount: data.workersCount,
      };
    });

    return {
      dateRange: range,
      summary: {
        newCustomers,
        newWorkers,
        totalCustomersAllTime,
        totalWorkersAllTime,
      },
      workerVerificationDistribution,
      timeline,
    };
  }

  /**
   * 4. Revenue Reports
   * Strictly production captured transactions, excluding demo/simulated transactions.
   */
  async getRevenueReports(input: DateFilterInput): Promise<RevenueReportsDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);

    // Fetch qualifying captured production payment transactions
    const transactions = await prisma.paymentTransaction.findMany({
      where: {
        status: TransactionStatus.captured,
        createdAt: {
          gte: startUtc,
          lte: endUtc,
        },
        NOT: {
          paymentMethod: 'demo_simulation',
        },
      },
      select: {
        id: true,
        amount: true,
        provider: true,
        paymentMethod: true,
        createdAt: true,
        payment: {
          select: {
            id: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // Check genuine refunds associated with production payments
    const refunds = await prisma.refund.findMany({
      where: {
        createdAt: {
          gte: startUtc,
          lte: endUtc,
        },
        status: 'processed',
        payment: {
          transactions: {
            some: {
              status: TransactionStatus.captured,
              NOT: {
                paymentMethod: 'demo_simulation',
              },
            },
          },
        },
      },
      select: {
        id: true,
        amount: true,
      },
    });

    let capturedRevenue = 0;
    const providerMap = new Map<string, { amount: number; count: number }>();
    const methodMap = new Map<string, { amount: number; count: number }>();

    const bucketDates = generateDateBuckets(range.startDate, range.endDate);
    const timelineMap = new Map<string, { amount: number; transactionCount: number }>();
    for (const d of bucketDates) {
      timelineMap.set(d, { amount: 0, transactionCount: 0 });
    }

    for (const tx of transactions) {
      const amt = Number(tx.amount);
      capturedRevenue += amt;

      // Timeline bucket
      const dateStr = getKolkataDateString(tx.createdAt);
      const entry = timelineMap.get(dateStr);
      if (entry) {
        entry.amount = Number((entry.amount + amt).toFixed(2));
        entry.transactionCount += 1;
      }

      // Provider
      const prov = String(tx.provider || 'razorpay');
      const pEntry = providerMap.get(prov) || { amount: 0, count: 0 };
      pEntry.amount = Number((pEntry.amount + amt).toFixed(2));
      pEntry.count += 1;
      providerMap.set(prov, pEntry);

      // Payment method
      const method = String(tx.paymentMethod || 'standard');
      const mEntry = methodMap.get(method) || { amount: 0, count: 0 };
      mEntry.amount = Number((mEntry.amount + amt).toFixed(2));
      mEntry.count += 1;
      methodMap.set(method, mEntry);
    }

    capturedRevenue = Number(capturedRevenue.toFixed(2));

    let totalRefunded = 0;
    for (const ref of refunds) {
      totalRefunded += Number(ref.amount);
    }
    totalRefunded = Number(totalRefunded.toFixed(2));

    const netRevenue = Number((capturedRevenue - totalRefunded).toFixed(2));

    const timeline = bucketDates.map((date) => {
      const data = timelineMap.get(date)!;
      return {
        date,
        amount: data.amount,
        transactionCount: data.transactionCount,
      };
    });

    const providerBreakdown = Array.from(providerMap.entries()).map(([key, val]) => ({
      key,
      amount: val.amount,
      count: val.count,
      percentage: capturedRevenue > 0 ? Number(((val.amount / capturedRevenue) * 100).toFixed(1)) : 0,
    }));

    const paymentMethodBreakdown = Array.from(methodMap.entries()).map(([key, val]) => ({
      key,
      amount: val.amount,
      count: val.count,
      percentage: capturedRevenue > 0 ? Number(((val.amount / capturedRevenue) * 100).toFixed(1)) : 0,
    }));

    return {
      dateRange: range,
      summary: {
        capturedRevenue,
        transactionCount: transactions.length,
        currency: 'INR',
        isAvailable: true,
        refunds: {
          totalRefunded,
          count: refunds.length,
          isAvailable: true,
          note: refunds.length === 0
            ? 'No processed production refunds recorded during this period'
            : undefined,
        },
        netRevenue,
      },
      timeline,
      providerBreakdown,
      paymentMethodBreakdown,
    };
  }

  /**
   * 5. Service Category Performance
   */
  async getCategoryPerformance(input: DateFilterInput): Promise<CategoryReportsDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);

    const [categories, bookings] = await Promise.all([
      prisma.serviceCategory.findMany({
        where: {
          deletedAt: null,
        },
        select: {
          id: true,
          name: true,
          slug: true,
          displayOrder: true,
        },
        orderBy: {
          displayOrder: 'asc',
        },
      }),

      prisma.booking.findMany({
        where: {
          createdAt: {
            gte: startUtc,
            lte: endUtc,
          },
        },
        select: {
          id: true,
          status: true,
          service: {
            select: {
              categoryId: true,
            },
          },
          payment: {
            select: {
              transactions: {
                where: {
                  status: TransactionStatus.captured,
                  NOT: {
                    paymentMethod: 'demo_simulation',
                  },
                },
                select: {
                  amount: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const totalOverallBookings = bookings.length;

    // Aggregate stats by categoryId
    const catStatsMap = new Map<
      string,
      {
        totalBookings: number;
        completedBookings: number;
        cancelledBookings: number;
        revenue: number;
      }
    >();

    for (const cat of categories) {
      catStatsMap.set(cat.id, {
        totalBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        revenue: 0,
      });
    }

    for (const b of bookings) {
      const catId = b.service?.categoryId;
      if (!catId) continue;

      let entry = catStatsMap.get(catId);
      if (!entry) {
        entry = { totalBookings: 0, completedBookings: 0, cancelledBookings: 0, revenue: 0 };
        catStatsMap.set(catId, entry);
      }

      entry.totalBookings += 1;
      if (b.status === BookingStatus.completed) {
        entry.completedBookings += 1;
      } else if (b.status === BookingStatus.cancelled) {
        entry.cancelledBookings += 1;
      }

      if (b.payment?.transactions) {
        for (const tx of b.payment.transactions) {
          entry.revenue += Number(tx.amount);
        }
      }
    }

    const categoryReports: ServiceCategoryPerformanceItem[] = categories.map((cat) => {
      const stats = catStatsMap.get(cat.id) || {
        totalBookings: 0,
        completedBookings: 0,
        cancelledBookings: 0,
        revenue: 0,
      };

      const sharePercentage =
        totalOverallBookings > 0
          ? Number(((stats.totalBookings / totalOverallBookings) * 100).toFixed(1))
          : 0;

      return {
        categoryId: cat.id,
        name: cat.name,
        slug: cat.slug,
        totalBookings: stats.totalBookings,
        completedBookings: stats.completedBookings,
        cancelledBookings: stats.cancelledBookings,
        sharePercentage,
        revenue: Number(stats.revenue.toFixed(2)),
      };
    });

    return {
      dateRange: range,
      totalBookings: totalOverallBookings,
      categories: categoryReports,
    };
  }

  /**
   * 6. Worker Performance Reports
   */
  async getWorkerPerformance(input: WorkerFilterInput): Promise<WorkerPerformanceReportsDto> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);
    const page = Math.max(1, Number(input.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(input.limit) || 10));
    const skip = (page - 1) * limit;

    // Fetch worker profiles with user profile
    const whereClause: any = {};
    if (input.status && Object.values(WorkerVerificationStatus).includes(input.status as any)) {
      whereClause.verificationStatus = input.status;
    }

    const [totalWorkersCount, workerProfiles] = await Promise.all([
      prisma.workerProfile.count({ where: whereClause }),
      prisma.workerProfile.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
            },
          },
          assignments: {
            where: {
              createdAt: {
                gte: startUtc,
                lte: endUtc,
              },
            },
            select: {
              id: true,
              status: true,
              booking: {
                select: {
                  id: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: [
          { averageRating: 'desc' },
          { totalCompletedJobs: 'desc' },
          { createdAt: 'desc' },
        ],
        skip,
        take: limit,
      }),
    ]);

    const workerItems: WorkerPerformanceItem[] = workerProfiles.map((wp) => {
      let assignedBookingsCount = 0;
      let completedBookingsCount = 0;
      let cancelledBookingsCount = 0;

      for (const assignment of wp.assignments) {
        assignedBookingsCount += 1;
        if (assignment.booking.status === BookingStatus.completed) {
          completedBookingsCount += 1;
        } else if (assignment.booking.status === BookingStatus.cancelled) {
          cancelledBookingsCount += 1;
        }
      }

      const rawRating = wp.averageRating ? Number(wp.averageRating) : null;
      const averageRating = wp.totalReviews > 0 && rawRating !== null ? Number(rawRating.toFixed(2)) : null;

      // Mask phone for customer/admin privacy protection
      const rawPhone = wp.user.phone || '';
      const maskedPhone =
        rawPhone.length > 4 ? `+91 ******${rawPhone.slice(-4)}` : rawPhone || undefined;

      return {
        id: wp.userId,
        workerProfileId: wp.id,
        fullName: wp.user.fullName,
        email: wp.user.email,
        phone: maskedPhone,
        verificationStatus: wp.verificationStatus,
        assignedBookingsCount,
        completedBookingsCount,
        cancelledBookingsCount,
        averageRating,
        totalReviews: wp.totalReviews,
        totalCompletedJobsAllTime: wp.totalCompletedJobs,
      };
    });

    const totalPages = Math.ceil(totalWorkersCount / limit) || 1;

    return {
      dateRange: range,
      workers: workerItems,
      pagination: {
        page,
        limit,
        total: totalWorkersCount,
        totalPages,
      },
    };
  }

  /**
   * 7. CSV Export Generator
   */
  async exportReportCsv(
    type: ReportExportType,
    input: DateFilterInput
  ): Promise<{ filename: string; csv: string }> {
    const { range, startUtc, endUtc } = resolveReportDateRange(input);
    const filename = buildExportFilename(type, range.startDate, range.endDate);

    switch (type) {
      case 'bookings': {
        const bookings = await prisma.booking.findMany({
          where: {
            createdAt: {
              gte: startUtc,
              lte: endUtc,
            },
          },
          include: {
            service: {
              include: {
                category: true,
              },
            },
            customerProfile: {
              include: {
                user: {
                  select: {
                    fullName: true,
                    email: true,
                  },
                },
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        });

        const headers = [
          'Booking Reference',
          'Date (IST)',
          'Customer Name',
          'Customer Email',
          'Service Name',
          'Category',
          'Status',
          'Total Amount (INR)',
        ];

        const rows = bookings.map((b) => [
          b.bookingReference,
          getKolkataDateString(b.createdAt),
          b.customerProfile?.user?.fullName || b.recipientName || 'N/A',
          b.customerProfile?.user?.email || 'N/A',
          b.service?.name || 'N/A',
          b.service?.category?.name || 'N/A',
          b.status,
          formatInrForCsv(Number(b.totalAmount)),
        ]);

        return { filename, csv: buildCsv(headers, rows) };
      }

      case 'revenue': {
        const transactions = await prisma.paymentTransaction.findMany({
          where: {
            status: TransactionStatus.captured,
            createdAt: {
              gte: startUtc,
              lte: endUtc,
            },
            NOT: {
              paymentMethod: 'demo_simulation',
            },
          },
          include: {
            payment: {
              select: {
                bookingId: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        });

        const headers = [
          'Transaction ID',
          'Booking ID',
          'Captured Date (IST)',
          'Provider',
          'Payment Method',
          'Status',
          'Amount (INR)',
        ];

        const rows = transactions.map((t) => [
          t.id,
          t.payment?.bookingId || 'N/A',
          getKolkataDateString(t.createdAt),
          t.provider,
          t.paymentMethod || 'standard',
          t.status,
          formatInrForCsv(Number(t.amount)),
        ]);

        return { filename, csv: buildCsv(headers, rows) };
      }

      case 'services': {
        const catReport = await this.getCategoryPerformance(input);
        const headers = [
          'Category Name',
          'Total Bookings',
          'Completed Bookings',
          'Cancelled Bookings',
          'Booking Share (%)',
          'Captured Revenue (INR)',
        ];

        const rows = catReport.categories.map((c) => [
          c.name,
          c.totalBookings,
          c.completedBookings,
          c.cancelledBookings,
          `${c.sharePercentage}%`,
          formatInrForCsv(c.revenue),
        ]);

        return { filename, csv: buildCsv(headers, rows) };
      }

      case 'workers': {
        const workerReport = await this.getWorkerPerformance({
          ...input,
          page: 1,
          limit: 100, // Export reasonable batch for performance
          allWorkers: true,
        });

        const headers = [
          'Worker Name',
          'Email',
          'Verification Status',
          'Assigned in Period',
          'Completed in Period',
          'Cancelled in Period',
          'Average Rating',
          'Review Count',
          'Lifetime Completed Jobs',
        ];

        const rows = workerReport.workers.map((w) => [
          w.fullName,
          w.email,
          w.verificationStatus,
          w.assignedBookingsCount,
          w.completedBookingsCount,
          w.cancelledBookingsCount,
          w.averageRating !== null ? w.averageRating.toFixed(2) : 'No reviews yet',
          w.totalReviews,
          w.totalCompletedJobsAllTime,
        ]);

        return { filename, csv: buildCsv(headers, rows) };
      }

      case 'registrations': {
        const regReport = await this.getRegistrationReports(input);
        const headers = [
          'Date (IST)',
          'New Customer Registrations',
          'New Worker Registrations',
        ];

        const rows = regReport.timeline.map((t) => [
          t.date,
          t.customersCount,
          t.workersCount,
        ]);

        return { filename, csv: buildCsv(headers, rows) };
      }

      default:
        throw new BadRequestError(`Unsupported export report type: ${type}`, 'INVALID_EXPORT_TYPE');
    }
  }
}

export const adminReportsService = new AdminReportsService();
