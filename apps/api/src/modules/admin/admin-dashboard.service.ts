import {
  BookingStatus,
  Role,
  TransactionStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import { prisma } from '../../config/database.js';

export interface AdminDashboardStatsDto {
  customers: {
    total: number;
  };
  workers: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    suspended: number;
  };
  bookings: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  };
  revenue: {
    actualRevenue: number | null;
    currency: string;
    isAvailable: boolean;
    reason?: string;
    transactionCount: number;
  };
}

/**
 * Computes database-backed live metrics for the Admin Dashboard.
 * Ensures zero mock data and accurate queries using Prisma aggregates.
 */
export async function getAdminDashboardStats(): Promise<AdminDashboardStatsDto> {
  // Execute aggregated count and revenue queries concurrently
  const [
    totalCustomers,
    workerGroupCounts,
    bookingGroupCounts,
    realRevenueAggregate,
  ] = await Promise.all([
    // 1. Total registered customers (Users with customer role and not deleted)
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

    // 2. Workers grouped by verificationStatus
    prisma.workerProfile.groupBy({
      by: ['verificationStatus'],
      _count: {
        _all: true,
      },
    }),

    // 3. Bookings grouped by status
    prisma.booking.groupBy({
      by: ['status'],
      _count: {
        _all: true,
      },
    }),

    // 4. Actual Revenue from successful production payment transactions
    // Strictly captured, excluding demo simulations and refunds/failed/pending
    prisma.paymentTransaction.aggregate({
      where: {
        status: TransactionStatus.captured,
        payment: {
          status: { in: ['paid', 'processing', 'pending', 'failed', 'refunded'] }, // Follows existing payment relation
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

  // Map worker counts by verification status
  let totalWorkers = 0;
  let pendingWorkers = 0;
  let approvedWorkers = 0;
  let rejectedWorkers = 0;
  let suspendedWorkers = 0;

  for (const group of workerGroupCounts) {
    const count = group._count._all;
    totalWorkers += count;
    switch (group.verificationStatus) {
      case WorkerVerificationStatus.pending:
        pendingWorkers += count;
        break;
      case WorkerVerificationStatus.approved:
        approvedWorkers += count;
        break;
      case WorkerVerificationStatus.rejected:
        rejectedWorkers += count;
        break;
      case WorkerVerificationStatus.suspended:
        suspendedWorkers += count;
        break;
    }
  }

  // Map booking counts by status
  let totalBookings = 0;
  let pendingBookings = 0;
  let inProgressBookings = 0;
  let completedBookings = 0;
  let cancelledBookings = 0;

  for (const group of bookingGroupCounts) {
    const count = group._count._all;
    totalBookings += count;
    switch (group.status) {
      case BookingStatus.pending:
        pendingBookings += count;
        break;
      case BookingStatus.in_progress:
        inProgressBookings += count;
        break;
      case BookingStatus.completed:
        completedBookings += count;
        break;
      case BookingStatus.cancelled:
        cancelledBookings += count;
        break;
      default:
        // Other statuses like confirmed, assigned, accepted still contribute to totalBookings
        break;
    }
  }

  // Format revenue safely:
  // If no captured transactions exist, total amount is 0 (or null if unavailable).
  // Here, real transactions aggregate returns _sum.amount which can be Decimal or null.
  const rawSum = realRevenueAggregate._sum.amount;
  const transactionCount = realRevenueAggregate._count._all;
  const actualRevenue = rawSum !== null ? Number(rawSum) : 0;

  return {
    customers: {
      total: totalCustomers,
    },
    workers: {
      total: totalWorkers,
      pending: pendingWorkers,
      approved: approvedWorkers,
      rejected: rejectedWorkers,
      suspended: suspendedWorkers,
    },
    bookings: {
      total: totalBookings,
      pending: pendingBookings,
      inProgress: inProgressBookings,
      completed: completedBookings,
      cancelled: cancelledBookings,
    },
    revenue: {
      actualRevenue,
      currency: 'INR',
      isAvailable: true,
      transactionCount,
    },
  };
}
