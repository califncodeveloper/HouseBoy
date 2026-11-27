import { Prisma } from '@prisma/client';
import type {
  AdminReviewItemDto,
  BookingReviewEligibilityDto,
  CreateReviewInput,
  GetAdminReviewsQuery,
  GetWorkerReviewsQuery,
  PaginationMeta,
  ReviewDto,
  WorkerReviewsResponseDto,
} from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import {
  lockWorkerProfileRow,
  validateAndDeriveReviewInput,
} from '../../common/utils/locking.js';

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

/**
 * Sanitizes customer full name for public display to protect privacy.
 * E.g., "Rahul Sharma" -> "Rahul S.", "Priya" -> "Priya"
 */
function sanitizeCustomerName(fullName?: string | null): string {
  if (!fullName) return 'Customer';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/**
 * Submits a new review for a completed booking.
 * Fully transaction-safe with row-level locks on Booking (Level 1) and WorkerProfile (Level 2).
 */
export async function createReview(
  customerProfileId: string,
  input: CreateReviewInput
): Promise<ReviewDto> {
  if (input.comment && input.comment.length > 1000) {
    throw new BadRequestError('Review comment cannot exceed 1000 characters');
  }

  return await prisma.$transaction(async (tx) => {
    // 1. Authoritative validation and derivation under Level 1 exclusive booking lock
    const derived = await validateAndDeriveReviewInput(
      tx,
      input.bookingId,
      customerProfileId,
      undefined,
      input.rating,
      input.comment ?? undefined
    );

    // 2. Acquire Level 2 exclusive row lock on worker_profiles to serialize rating aggregation
    await lockWorkerProfileRow(tx, derived.workerProfileId);

    // 3. Create review record in MySQL
    let review;
    try {
      review = await tx.review.create({
        data: {
          bookingId: derived.bookingId,
          customerProfileId: derived.customerProfileId,
          workerProfileId: derived.workerProfileId,
          rating: derived.rating,
          comment: derived.comment,
          isPublished: true,
        },
        include: {
          booking: {
            select: {
              bookingReference: true,
            },
          },
        },
      });
    } catch (err: unknown) {
      const prismaErr = err as { code?: string };
      if (prismaErr.code === 'P2002') {
        throw new ConflictError(
          'A review has already been submitted for this booking',
          'DUPLICATE_REVIEW'
        );
      }
      throw err;
    }

    // 4. Calculate genuine aggregate statistics directly from Review table
    const aggregate = await tx.review.aggregate({
      where: {
        workerProfileId: derived.workerProfileId,
        isPublished: true,
      },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const totalReviews = aggregate._count.rating;
    const avgRating =
      totalReviews > 0 && aggregate._avg.rating !== null
        ? Math.round(Number(aggregate._avg.rating) * 100) / 100
        : 0;

    // 5. Update worker aggregate fields
    await tx.workerProfile.update({
      where: { id: derived.workerProfileId },
      data: {
        averageRating: new Prisma.Decimal(avgRating),
        totalReviews,
      },
    });

    return {
      id: review.id,
      bookingId: review.bookingId,
      bookingReference: review.booking.bookingReference,
      customerProfileId: review.customerProfileId,
      workerProfileId: review.workerProfileId,
      rating: review.rating,
      comment: review.comment,
      isPublished: review.isPublished,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    };
  });
}

/**
 * Retrieves genuine reviews for a worker with pagination and anonymized customer details.
 */
export async function getWorkerReviews(
  workerProfileId: string,
  query: GetWorkerReviewsQuery
): Promise<WorkerReviewsResponseDto & { pagination: PaginationMeta }> {
  const worker = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    select: { id: true, averageRating: true, totalReviews: true },
  });

  if (!worker) {
    throw new NotFoundError(`WorkerProfile '${workerProfileId}' not found`, 'WORKER_NOT_FOUND');
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const [totalItems, reviews, ratingsCount] = await Promise.all([
    prisma.review.count({
      where: { workerProfileId, isPublished: true },
    }),
    prisma.review.findMany({
      where: { workerProfileId, isPublished: true },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        customerProfile: {
          select: {
            user: {
              select: {
                fullName: true,
              },
            },
          },
        },
        booking: {
          select: {
            service: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    }),
    prisma.review.groupBy({
      by: ['rating'],
      where: { workerProfileId, isPublished: true },
      _count: { rating: true },
    }),
  ]);

  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of ratingsCount) {
    if (r.rating in ratingDistribution) {
      ratingDistribution[r.rating as 1 | 2 | 3 | 4 | 5] = r._count.rating;
    }
  }

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    workerProfileId,
    averageRating: Number(worker.averageRating),
    totalReviews: worker.totalReviews,
    ratingDistribution,
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      customerDisplayName: sanitizeCustomerName(r.customerProfile?.user?.fullName),
      serviceName: r.booking?.service?.name,
    })),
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
 * Checks review eligibility for a booking.
 */
export async function getBookingReviewEligibility(
  bookingId: string,
  actor: { customerProfileId?: string; isAdmin: boolean }
): Promise<BookingReviewEligibilityDto> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      customerProfileId: true,
      status: true,
      assignments: {
        where: { status: 'accepted' },
        take: 1,
        orderBy: { offeredAt: 'desc' },
        select: {
          workerProfile: {
            select: {
              id: true,
              user: {
                select: {
                  fullName: true,
                },
              },
            },
          },
        },
      },
      review: {
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      },
    },
  });

  if (!booking) {
    throw new NotFoundError(`Booking '${bookingId}' not found`, 'BOOKING_NOT_FOUND');
  }

  if (!actor.isAdmin && booking.customerProfileId !== actor.customerProfileId) {
    throw new ForbiddenError(
      'Only the customer who booked the service can check review eligibility',
      'FORBIDDEN'
    );
  }

  const acceptedAssignment = booking.assignments[0];
  const isCompleted = booking.status === 'completed';
  const hasAssignedWorker = Boolean(acceptedAssignment?.workerProfile?.id);
  const hasReview = Boolean(booking.review);
  const canReview = isCompleted && hasAssignedWorker && !hasReview;

  return {
    bookingId: booking.id,
    isCompleted,
    hasAssignedWorker,
    assignedWorker: acceptedAssignment?.workerProfile
      ? {
          id: acceptedAssignment.workerProfile.id,
          fullName: acceptedAssignment.workerProfile.user.fullName,
        }
      : null,
    hasReview,
    canReview,
    existingReview: booking.review
      ? {
          id: booking.review.id,
          rating: booking.review.rating,
          comment: booking.review.comment,
          createdAt: booking.review.createdAt.toISOString(),
        }
      : null,
  };
}

/**
 * Admin: List all genuine customer reviews with filters and pagination.
 */
export async function getAdminReviews(
  query: GetAdminReviewsQuery
): Promise<PaginatedResult<AdminReviewItemDto>> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.ReviewWhereInput = {};
  if (query.rating !== undefined) {
    where.rating = query.rating;
  }
  if (query.workerProfileId) {
    where.workerProfileId = query.workerProfileId;
  }
  if (query.search) {
    where.OR = [
      { booking: { bookingReference: { contains: query.search } } },
      { workerProfile: { user: { fullName: { contains: query.search } } } },
      { customerProfile: { user: { fullName: { contains: query.search } } } },
      { comment: { contains: query.search } },
    ];
  }

  const [totalItems, reviews] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        booking: {
          select: {
            id: true,
            bookingReference: true,
            service: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        workerProfile: {
          select: {
            id: true,
            user: {
              select: {
                fullName: true,
              },
            },
          },
        },
        customerProfile: {
          select: {
            id: true,
            user: {
              select: {
                fullName: true,
                email: true,
                phone: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    items: reviews.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      bookingReference: r.booking.bookingReference,
      rating: r.rating,
      comment: r.comment,
      isPublished: r.isPublished,
      createdAt: r.createdAt.toISOString(),
      worker: {
        id: r.workerProfile.id,
        fullName: r.workerProfile.user.fullName,
      },
      customer: {
        id: r.customerProfile.id,
        fullName: r.customerProfile.user.fullName,
        email: r.customerProfile.user.email,
        phone: r.customerProfile.user.phone,
      },
      service: {
        id: r.booking.service.id,
        name: r.booking.service.name,
      },
    })),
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
