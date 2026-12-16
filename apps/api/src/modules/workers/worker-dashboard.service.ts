import {
  AssignmentStatus,
  BookingStatus,
  Prisma,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import type {
  BookingSummaryDto,
  PaginationMeta,
  WorkerAvailabilityStatus,
  WorkerDashboardSummaryDto,
  WorkerVerificationStatusType,
} from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import { ForbiddenError, NotFoundError } from '../../common/errors/app-error.js';
import {
  CHENNAI_OFFSET_MS,
  getChennaiDateString,
  parseDateOnlyUtc,
  formatDateYYYYMMDD,
} from '../bookings/scheduling.utils.js';

export const bookingSummarySelect = {
  id: true,
  bookingReference: true,
  serviceId: true,
  status: true,
  scheduledDate: true,
  scheduledStartTime: true,
  scheduledEndTime: true,
  estimatedDurationMinutes: true,
  actualStartTime: true,
  actualEndTime: true,
  addressLabel: true,
  recipientName: true,
  recipientPhone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  postalCode: true,
  latitude: true,
  longitude: true,
  pricingModel: true,
  basePrice: true,
  taxAmount: true,
  discountAmount: true,
  totalAmount: true,
  currency: true,
  customerInstructions: true,
  cancellationReason: true,
  cancelledAt: true,
  createdAt: true,
  service: {
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      category: {
        select: {
          name: true,
        },
      },
    },
  },
  customerProfile: {
    select: {
      user: {
        select: {
          fullName: true,
          email: true,
          phone: true,
        },
      },
    },
  },
  assignments: {
    where: {
      status: {
        in: [AssignmentStatus.offered, AssignmentStatus.accepted],
      },
    },
    take: 1,
    orderBy: { offeredAt: 'desc' as const },
    select: {
      id: true,
      status: true,
      offeredAt: true,
      respondedAt: true,
      expiresAt: true,
      workerProfile: {
        select: {
          id: true,
          averageRating: true,
          user: {
            select: {
              fullName: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.BookingSelect;

type BookingWithRelations = Prisma.BookingGetPayload<{
  select: typeof bookingSummarySelect;
}>;

function mapBookingToSummary(b: BookingWithRelations): BookingSummaryDto {
  const activeAssignment = b.assignments[0];
  return {
    id: b.id,
    bookingReference: b.bookingReference,
    serviceId: b.serviceId,
    serviceName: b.service.name,
    serviceSlug: b.service.slug,
    categoryName: (b.service as any)?.category?.name ?? undefined,
    serviceDescription: (b.service as any)?.description ?? null,
    status: b.status as any,
    scheduledDate: formatDateYYYYMMDD(b.scheduledDate),
    scheduledStartTime: b.scheduledStartTime.toISOString(),
    scheduledEndTime: b.scheduledEndTime.toISOString(),
    estimatedDurationMinutes: b.estimatedDurationMinutes,
    actualStartTime: b.actualStartTime ? b.actualStartTime.toISOString() : null,
    actualEndTime: b.actualEndTime ? b.actualEndTime.toISOString() : null,
    pricingModel: b.pricingModel as any,
    basePrice: Number(b.basePrice),
    taxAmount: Number(b.taxAmount),
    totalAmount: Number(b.totalAmount),
    currency: b.currency,
    addressSummary: `${b.addressLabel} • ${b.addressLine1}, ${b.city}`,
    customerName: b.customerProfile?.user?.fullName ?? b.recipientName,
    customerInstructions: b.customerInstructions,
    paymentIntegrationPending: true,
    assignedWorker: activeAssignment
      ? {
          workerProfileId: activeAssignment.workerProfile.id,
          fullName: activeAssignment.workerProfile.user.fullName,
          averageRating: Number(activeAssignment.workerProfile.averageRating),
          assignmentStatus: activeAssignment.status,
          offeredAt: activeAssignment.offeredAt?.toISOString(),
          expiresAt: activeAssignment.expiresAt?.toISOString(),
          respondedAt: activeAssignment.respondedAt
            ? activeAssignment.respondedAt.toISOString()
            : null,
        }
      : null,
    createdAt: b.createdAt.toISOString(),
  };
}

async function requireWorkerProfileForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRoles: true,
      workerProfile: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new NotFoundError('User not found', 'USER_NOT_FOUND');
  }

  if (user.status !== UserStatus.active) {
    throw new ForbiddenError('Worker account is not active', 'ACCOUNT_NOT_ACTIVE');
  }

  const isWorker = user.userRoles.some((r) => r.role === 'worker');
  if (!isWorker) {
    throw new ForbiddenError('Worker role required', 'WORKER_ROLE_REQUIRED');
  }

  const worker = user.workerProfile;
  if (!worker) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  if (worker.verificationStatus !== WorkerVerificationStatus.approved || !worker.isVerified) {
    throw new ForbiddenError(
      'Worker profile verification is pending approval',
      'WORKER_NOT_APPROVED'
    );
  }

  return { user, worker };
}

/**
 * Retrieves the high-level dashboard summary including backend-authoritative availability status,
 * summary counts, and earnings status.
 */
export async function getWorkerDashboardSummary(
  userId: string
): Promise<WorkerDashboardSummaryDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRoles: true,
      workerProfile: true,
    },
  });

  if (!user || user.deletedAt) {
    throw new NotFoundError('User not found', 'USER_NOT_FOUND');
  }

  // Handle suspended or inactive worker
  if (user.status !== UserStatus.active) {
    return {
      profile: {
        id: user.workerProfile?.id ?? '',
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        verificationStatus:
          (user.workerProfile?.verificationStatus as unknown as WorkerVerificationStatusType) ??
          'pending',
        isVerified: user.workerProfile?.isVerified ?? false,
      },
      availabilityStatus: 'suspended',
      availabilityMessage: 'Worker account is suspended',
      counts: { newOffers: 0, upcomingJobs: 0, inProgressJobs: 0, completedJobs: 0 },
      earnings: { available: false, message: 'Earnings not available yet' },
    };
  }

  const worker = user.workerProfile;
  // Handle unapproved worker
  if (
    !worker ||
    worker.verificationStatus !== WorkerVerificationStatus.approved ||
    !worker.isVerified
  ) {
    return {
      profile: {
        id: worker?.id ?? '',
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        verificationStatus:
          (worker?.verificationStatus as unknown as WorkerVerificationStatusType) ?? 'pending',
        isVerified: worker?.isVerified ?? false,
      },
      availabilityStatus: 'not_approved',
      availabilityMessage:
        worker?.verificationStatus === WorkerVerificationStatus.pending
          ? 'Worker profile verification is pending approval'
          : 'Worker profile is not approved',
      counts: { newOffers: 0, upcomingJobs: 0, inProgressJobs: 0, completedJobs: 0 },
      earnings: { available: false, message: 'Earnings not available yet' },
    };
  }

  const now = new Date();

  // 1. Check if worker is currently working on an active booking
  const activeJob = await prisma.booking.findFirst({
    where: {
      OR: [
        {
          status: BookingStatus.in_progress,
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.accepted,
            },
          },
        },
        {
          status: BookingStatus.accepted,
          scheduledStartTime: { lte: now },
          scheduledEndTime: { gte: now },
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.accepted,
            },
          },
        },
      ],
    },
    select: {
      id: true,
      bookingReference: true,
      service: { select: { name: true } },
    },
  });

  let availabilityStatus: WorkerAvailabilityStatus = 'available';
  let availabilityMessage: string | null = null;

  if (activeJob) {
    availabilityStatus = 'currently_working';
    availabilityMessage = (activeJob as any).service?.name
      ? `Currently working on ${(activeJob as any).service.name}`
      : `Currently working on job ${activeJob.bookingReference}`;
  } else if (!worker.isAvailable) {
    availabilityStatus = 'unavailable';
    availabilityMessage = 'Marked unavailable for offers';
  } else {
    // 2. Check exceptions and weekly schedule in Chennai time
    const istDateStr = getChennaiDateString(now);
    const todayMidnightUtc = parseDateOnlyUtc(istDateStr);

    const istTimeMs = now.getTime() + CHENNAI_OFFSET_MS;
    const istDate = new Date(istTimeMs);
    const currentMinOfDay = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
    const dayOfWeek = istDate.getUTCDay();

    // Check dated exception
    const exception = await prisma.workerAvailabilityException.findFirst({
      where: {
        workerProfileId: worker.id,
        exceptionDate: todayMidnightUtc,
      },
    });

    if (exception) {
      if (exception.exceptionType === 'leave' || exception.exceptionType === 'unavailable') {
        if (!exception.startTime || !exception.endTime) {
          availabilityStatus = 'unavailable';
          availabilityMessage = exception.reason || 'On scheduled leave today';
        } else {
          const exStartMin =
            exception.startTime.getUTCHours() * 60 + exception.startTime.getUTCMinutes();
          const exEndMin =
            exception.endTime.getUTCHours() * 60 + exception.endTime.getUTCMinutes();
          if (currentMinOfDay >= exStartMin && currentMinOfDay < exEndMin) {
            availabilityStatus = 'unavailable';
            availabilityMessage = exception.reason || 'Unavailable during scheduled exception';
          }
        }
      } else if (exception.exceptionType === 'custom_hours') {
        if (exception.startTime && exception.endTime) {
          const startMin =
            exception.startTime.getUTCHours() * 60 + exception.startTime.getUTCMinutes();
          const endMin =
            exception.endTime.getUTCHours() * 60 + exception.endTime.getUTCMinutes();
          if (currentMinOfDay >= startMin && currentMinOfDay < endMin) {
            availabilityStatus = 'available';
          } else {
            availabilityStatus = 'unavailable';
            availabilityMessage = 'Outside custom hours for today';
          }
        }
      }
    }

    // If still available (no exception overrode), check standard weekly schedule
    if (availabilityStatus === 'available' && !exception) {
      const dayPeriods = await prisma.workerAvailability.findMany({
        where: {
          workerProfileId: worker.id,
          dayOfWeek,
          isActive: true,
        },
        orderBy: { startTime: 'asc' },
      });

      if (dayPeriods.length === 0) {
        availabilityStatus = 'unavailable';
        availabilityMessage = 'Not scheduled to work today';
      } else {
        const parsed = dayPeriods.map((p) => {
          const startMin = p.startTime.getUTCHours() * 60 + p.startTime.getUTCMinutes();
          const endMin = p.endTime.getUTCHours() * 60 + p.endTime.getUTCMinutes();
          return { startMin, endMin };
        });

        const inside = parsed.some(
          (p) => currentMinOfDay >= p.startMin && currentMinOfDay < p.endMin
        );
        if (inside) {
          availabilityStatus = 'available';
        } else {
          const minStart = Math.min(...parsed.map((p) => p.startMin));
          const maxEnd = Math.max(...parsed.map((p) => p.endMin));

          if (currentMinOfDay > minStart && currentMinOfDay < maxEnd) {
            availabilityStatus = 'on_break';
            availabilityMessage = 'Currently on scheduled break';
          } else {
            availabilityStatus = 'unavailable';
            availabilityMessage = 'Outside working hours';
          }
        }
      }
    }
  }

  // 3. Calculate authoritative summary counts
  const [newOffersCount, upcomingJobsCount, inProgressJobsCount, completedJobsCount] =
    await Promise.all([
      prisma.booking.count({
        where: {
          status: BookingStatus.assigned,
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.offered,
              expiresAt: { gt: now },
            },
          },
        },
      }),
      prisma.booking.count({
        where: {
          status: BookingStatus.accepted,
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.accepted,
            },
          },
        },
      }),
      prisma.booking.count({
        where: {
          status: BookingStatus.in_progress,
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.accepted,
            },
          },
        },
      }),
      prisma.booking.count({
        where: {
          status: BookingStatus.completed,
          assignments: {
            some: {
              workerProfileId: worker.id,
              status: AssignmentStatus.accepted,
            },
          },
        },
      }),
    ]);

  return {
    profile: {
      id: worker.id,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      verificationStatus: worker.verificationStatus as unknown as WorkerVerificationStatusType,
      isVerified: worker.isVerified,
    },
    availabilityStatus,
    availabilityMessage,
    counts: {
      newOffers: newOffersCount,
      upcomingJobs: upcomingJobsCount,
      inProgressJobs: inProgressJobsCount,
      completedJobs: completedJobsCount,
    },
    earnings: {
      available: false,
      message: 'Earnings not available yet',
    },
  };
}

/**
 * Retrieves today's accepted and in-progress bookings for the authenticated worker.
 */
export async function getWorkerTodaySchedule(userId: string): Promise<BookingSummaryDto[]> {
  const { worker } = await requireWorkerProfileForUser(userId);
  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const todayUtcMidnight = parseDateOnlyUtc(todayIstStr);

  const bookings = await prisma.booking.findMany({
    where: {
      scheduledDate: todayUtcMidnight,
      status: {
        in: [BookingStatus.accepted, BookingStatus.in_progress],
      },
      assignments: {
        some: {
          workerProfileId: worker.id,
          status: AssignmentStatus.accepted,
        },
      },
    },
    orderBy: { scheduledStartTime: 'asc' },
    select: bookingSummarySelect,
  });

  return bookings.map(mapBookingToSummary);
}

/**
 * Retrieves upcoming accepted bookings for the authenticated worker.
 */
export async function getWorkerUpcomingJobs(
  userId: string,
  limit = 10
): Promise<BookingSummaryDto[]> {
  const { worker } = await requireWorkerProfileForUser(userId);
  const now = new Date();

  const bookings = await prisma.booking.findMany({
    where: {
      status: BookingStatus.accepted,
      scheduledEndTime: { gte: now },
      assignments: {
        some: {
          workerProfileId: worker.id,
          status: AssignmentStatus.accepted,
        },
      },
    },
    orderBy: { scheduledStartTime: 'asc' },
    take: Math.min(Math.max(limit, 1), 50),
    select: bookingSummarySelect,
  });

  return bookings.map(mapBookingToSummary);
}

/**
 * Retrieves jobs belonging to the authenticated worker with filter and pagination.
 */
export async function getWorkerJobsList(
  userId: string,
  query: { filter?: string; status?: string; page?: number; limit?: number }
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {
  const { worker } = await requireWorkerProfileForUser(userId);
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
  const skip = (page - 1) * limit;
  const now = new Date();

  const where: Prisma.BookingWhereInput = {
    assignments: {
      some: {
        workerProfileId: worker.id,
        status: AssignmentStatus.accepted,
      },
    },
  };

  if (query.filter === 'upcoming') {
    where.status = BookingStatus.accepted;
    where.scheduledEndTime = { gte: now };
  } else if (query.filter === 'in_progress') {
    where.status = BookingStatus.in_progress;
  } else if (query.filter === 'completed') {
    where.status = BookingStatus.completed;
  } else if (query.filter === 'cancelled') {
    where.status = BookingStatus.cancelled;
  } else if (query.status) {
    where.status = query.status as any;
  } else {
    // Default: all active and completed jobs
    where.status = {
      in: [
        BookingStatus.accepted,
        BookingStatus.in_progress,
        BookingStatus.completed,
        BookingStatus.cancelled,
      ],
    };
  }

  const [totalItems, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy:
        query.filter === 'completed' || query.filter === 'cancelled'
          ? { updatedAt: 'desc' }
          : { scheduledStartTime: 'asc' },
      select: bookingSummarySelect,
    }),
  ]);

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    items: rows.map(mapBookingToSummary),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

/**
 * Retrieves completed and cancelled booking history for the authenticated worker.
 */
export async function getWorkerJobHistory(
  userId: string,
  query: { page?: number; limit?: number }
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {
  return getWorkerJobsList(userId, {
    ...query,
    filter: undefined,
    status: undefined,
  }).then(async () => {
    const { worker } = await requireWorkerProfileForUser(userId);
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 50);
    const skip = (page - 1) * limit;

    const where: Prisma.BookingWhereInput = {
      status: {
        in: [BookingStatus.completed, BookingStatus.cancelled],
      },
      assignments: {
        some: {
          workerProfileId: worker.id,
          status: AssignmentStatus.accepted,
        },
      },
    };

    const [totalItems, rows] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        select: bookingSummarySelect,
      }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      items: rows.map(mapBookingToSummary),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  });
}
