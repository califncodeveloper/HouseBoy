import { randomBytes } from 'node:crypto';
import {
  AssignmentStatus,
  BookingStatus,
  PaymentStatus,
  PricingModel,
  Prisma,
  UserStatus,
  WorkerVerificationStatus,
} from '@prisma/client';
import type {
  AdminBookingOverviewDto,
  AssignWorkerInput,
  AvailableDateDto,
  AvailableSlotsResponseDto,
  BookingAssignmentHistoryDto,
  BookingDetailDto,
  BookingReviewDataDto,
  BookingStatus as SharedBookingStatus,
  BookingStatusHistoryDto,
  BookingSummaryDto,
  CreateBookingInput,
  EligibleWorkerDto,
  GetAvailableDatesQuery,
  GetBookingsQuery,
  GetEligibleWorkersQuery,
  PaginationMeta,
  PricingModel as SharedPricingModel,
  ServiceAvailabilityDatesResponseDto,
  SuggestedSlotDto,
  TimeSlotDto,
  UpdateBookingStatusInput,
  ValidateBookingScheduleInput,
} from '@house-boy/shared';
import { assertServiceablePincode } from '../../config/coverage.js';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { logger } from '../../common/utils/logger.js';
import {
  lockBookingAndWorker,
  lockBookingRow,
  lockCustomerProfileRow,
  lockQualifiedWorkersForService,
  lockWorkerProfileRow,
} from '../../common/utils/locking.js';
import {
  createNotification,
  notifyUser,
  sendPushNotification,
} from '../notifications/notifications.service.js';

import {
  assertValidBookingTransition,
  assertWorkerAllowedTransition,
  canCustomerCancel,
  canCustomerReschedule,
  UPCOMING_BOOKING_STATUSES,
} from './bookings.lifecycle.js';
import {
  addDaysToDateString,
  CHENNAI_TIMEZONE,
  formatUtcToChennaiHHMM,
  getChennaiDateString,
  getServiceBufferMinutes,
  isWorkerAvailableForSlot,
  MAX_ADVANCE_DAYS,
  MIN_LEAD_TIME_MINUTES,
  parseChennaiSlotToUtc,
  parseDateOnlyUtc,
  STANDARD_SLOT_HOURS,
  type SchedulableWorkerRecord,
} from './scheduling.utils.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function pad2(num: number): string {
  return num.toString().padStart(2, '0');
}

function formatDateYYYYMMDD(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function generateBookingReference(dateStr: string): string {
  const compactDate = dateStr.replace(/-/g, '');
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `HB-${compactDate}-${suffix}`;
}

export const bookingSummarySelect = {
  id: true,
  bookingReference: true,
  customerProfileId: true,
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
  landmark: true,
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
  review: {
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
    },
  },
} satisfies Prisma.BookingSelect;

export type BookingWithSummaryRelations = Prisma.BookingGetPayload<{
  select: typeof bookingSummarySelect;
}>;

type BookingStatusHistoryRow = {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedByUserId?: string | null;
  changedByUser?: { fullName: string } | null;
  reason: string | null;
  createdAt: Date;
};

type BookingAssignmentHistoryRow = {
  id: string;
  workerProfileId: string;
  status: AssignmentStatus;
  rejectionReason: string | null;
  offeredAt: Date;
  respondedAt: Date | null;
  expiresAt: Date;
  workerProfile: {
    user: {
      fullName: string;
    };
  };
};

export function mapBookingToSummary(b: BookingWithSummaryRelations): BookingSummaryDto {
  const activeAssignment = b.assignments[0];
  return {
    id: b.id,
    bookingReference: b.bookingReference,
    serviceId: b.serviceId,
    serviceName: b.service.name,
    serviceSlug: b.service.slug,
    categoryName: (b.service as any)?.category?.name ?? undefined,
    serviceDescription: (b.service as any)?.description ?? null,
    status: b.status as unknown as SharedBookingStatus,
    scheduledDate: formatDateYYYYMMDD(b.scheduledDate),
    scheduledStartTime: b.scheduledStartTime.toISOString(),
    scheduledEndTime: b.scheduledEndTime.toISOString(),
    estimatedDurationMinutes: b.estimatedDurationMinutes,
    actualStartTime: b.actualStartTime ? b.actualStartTime.toISOString() : null,
    actualEndTime: b.actualEndTime ? b.actualEndTime.toISOString() : null,
    pricingModel: b.pricingModel as unknown as SharedPricingModel,
    basePrice: Number(b.basePrice),
    taxAmount: Number(b.taxAmount),
    totalAmount: Number(b.totalAmount),
    currency: b.currency,
    addressSummary: `${b.addressLabel} • ${b.addressLine1}, ${b.city}`,
    customerName: b.customerProfile?.user?.fullName ?? b.recipientName,
    customerInstructions: b.customerInstructions,
    paymentIntegrationPending: env.PAYMENT_MODE !== 'mock' && env.PAYMENT_MODE !== 'razorpay',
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

function mapStatusHistoryRow(h: BookingStatusHistoryRow): BookingStatusHistoryDto {
  return {
    id: h.id,
    fromStatus: h.fromStatus as unknown as SharedBookingStatus | null,
    toStatus: h.toStatus as unknown as SharedBookingStatus,
    ...(h.changedByUserId !== undefined ? { changedByUserId: h.changedByUserId } : {}),
    ...(h.changedByUser?.fullName ? { changedByName: h.changedByUser.fullName } : {}),
    reason: h.reason,
    createdAt: h.createdAt.toISOString(),
  };
}

function mapAssignmentHistoryRow(a: BookingAssignmentHistoryRow): BookingAssignmentHistoryDto {
  return {
    id: a.id,
    workerProfileId: a.workerProfileId,
    workerName: a.workerProfile.user.fullName,
    status: a.status,
    rejectionReason: a.rejectionReason,
    offeredAt: a.offeredAt.toISOString(),
    respondedAt: a.respondedAt ? a.respondedAt.toISOString() : null,
    expiresAt: a.expiresAt.toISOString(),
  };
}

function mapBookingToDetail(
  b: BookingWithSummaryRelations & {
    statusHistories: BookingStatusHistoryRow[];
  },
  options?: {
    hideCustomerEmail?: boolean;
    assignmentHistory?: BookingAssignmentHistoryRow[];
  }
): BookingDetailDto {
  const summary = mapBookingToSummary(b);
  return {
    ...summary,
    customerProfileId: b.customerProfileId,
    customer: b.customerProfile?.user
      ? {
        fullName: b.customerProfile.user.fullName,
        email: options?.hideCustomerEmail ? null : b.customerProfile.user.email,
        phone: b.customerProfile.user.phone,
      }
      : {
        fullName: b.recipientName,
        email: null,
        phone: b.recipientPhone,
      },
    customerInstructions: b.customerInstructions,
    cancellationReason: b.cancellationReason,
    cancelledAt: b.cancelledAt ? b.cancelledAt.toISOString() : null,
    address: {
      label: b.addressLabel,
      recipientName: b.recipientName,
      recipientPhone: b.recipientPhone,
      addressLine1: b.addressLine1,
      addressLine2: b.addressLine2,
      landmark: b.landmark,
      city: b.city,
      state: b.state,
      postalCode: b.postalCode,
      latitude: b.latitude === null ? null : Number(b.latitude),
      longitude: b.longitude === null ? null : Number(b.longitude),
    },
    pricing: {
      pricingModel: b.pricingModel as unknown as SharedPricingModel,
      basePrice: Number(b.basePrice),
      taxAmount: Number(b.taxAmount),
      discountAmount: Number(b.discountAmount),
      totalAmount: Number(b.totalAmount),
      currency: b.currency,
    },
    statusHistory: b.statusHistories.map(mapStatusHistoryRow),
    ...(options?.assignmentHistory
      ? { assignmentHistory: options.assignmentHistory.map(mapAssignmentHistoryRow) }
      : {}),
    canCancel: canCustomerCancel(b.status),
    canReschedule: canCustomerReschedule(b.status),
    paymentIntegrationPending: env.PAYMENT_MODE !== 'mock' && env.PAYMENT_MODE !== 'razorpay',
    review: b.review
      ? {
          id: b.review.id,
          rating: b.review.rating,
          comment: b.review.comment,
          createdAt: b.review.createdAt.toISOString(),
        }
      : null,
    canReview:
      b.status === BookingStatus.completed &&
      Boolean(b.assignments?.[0]?.workerProfile?.id) &&
      !b.review,
  };
}

export async function findSchedulableWorkersForService(
  serviceId: string,
  rangeStartDate: Date,
  rangeEndDate: Date,
  rangeStartUtc: Date,
  rangeEndUtc: Date,
  txClient: Prisma.TransactionClient | typeof prisma = prisma
): Promise<SchedulableWorkerRecord[]> {
  if (typeof txClient.workerProfile?.findMany !== 'function') {
    return [];
  }

  const workers = await txClient.workerProfile.findMany({
    where: {
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      user: {
        status: UserStatus.active,
        deletedAt: null,
      },
      workerServices: {
        some: {
          serviceId,
          isActive: true,
        },
      },
    },
    select: {
      id: true,
      verificationStatus: true,
      isVerified: true,
      isAvailable: true,
      user: {
        select: {
          status: true,
          deletedAt: true,
        },
      },
      workerServices: {
        where: {
          serviceId,
          isActive: true,
        },
        select: {
          serviceId: true,
          isActive: true,
        },
      },
      availabilities: {
        where: {
          isActive: true,
        },
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          isActive: true,
        },
      },
      availabilityExceptions: {
        where: {
          exceptionDate: {
            gte: rangeStartDate,
            lte: rangeEndDate,
          },
        },
        select: {
          exceptionDate: true,
          exceptionType: true,
          startTime: true,
          endTime: true,
        },
      },
      assignments: {
        where: {
          status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
          booking: {
            status: { not: BookingStatus.cancelled },
            scheduledStartTime: { lt: rangeEndUtc },
            scheduledEndTime: { gt: rangeStartUtc },
          },
        },
        select: {
          status: true,
          expiresAt: true,
          booking: {
            select: {
              status: true,
              scheduledStartTime: true,
              scheduledEndTime: true,
            },
          },
        },
      },
    },
  });

  return (workers ?? []) as SchedulableWorkerRecord[];
}

function evaluateSlotsForDate(params: {
  serviceId: string;
  dateStr: string;
  durationMinutes: number;
  bufferMinutes: number;
  workers: SchedulableWorkerRecord[];
  customerBookings: Array<{ scheduledStartTime: Date; scheduledEndTime: Date }>;
  now: Date;
}): TimeSlotDto[] {
  const {
    serviceId,
    dateStr,
    durationMinutes,
    bufferMinutes,
    workers,
    customerBookings,
    now,
  } = params;
  const minLeadCutoff = new Date(now.getTime() + MIN_LEAD_TIME_MINUTES * 60_000);

  return STANDARD_SLOT_HOURS.map((hour) => {
    const time = `${pad2(hour)}:00`;
    const slotStart = parseChennaiSlotToUtc(dateStr, time);
    const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60_000);
    const endTime = formatUtcToChennaiHHMM(slotEnd);

    if (slotStart <= minLeadCutoff) {
      return {
        time,
        endTime,
        available: false,
        reason: 'Slot is in the past or within minimum lead time',
      };
    }

    const hasCustomerConflict = customerBookings.some(
      (b) => b.scheduledStartTime < slotEnd && b.scheduledEndTime > slotStart
    );

    if (hasCustomerConflict) {
      return {
        time,
        endTime,
        available: false,
        reason: 'Conflicts with an existing booking',
      };
    }

    if (workers.length === 0) {
      return {
        time,
        endTime,
        available: false,
        reason: 'No qualified workers are currently available for this service',
      };
    }

    const hasAvailableWorker = workers.some((w) =>
      isWorkerAvailableForSlot(w, serviceId, dateStr, slotStart, slotEnd, bufferMinutes, now)
    );

    if (!hasAvailableWorker) {
      return {
        time,
        endTime,
        available: false,
        reason: 'No qualified worker available for this time slot',
      };
    }

    return {
      time,
      endTime,
      available: true,
    };
  });
}

/**
 * Computes available booking dates for a service in Chennai local time (Asia/Kolkata).
 */
export async function getAvailableDates(
  serviceIdOrSlug: string,
  query: GetAvailableDatesQuery,
  customerProfileId?: string
): Promise<ServiceAvailabilityDatesResponseDto> {
  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const startDateStr = query.startDate ?? todayIstStr;
  const startDateUtc = parseDateOnlyUtc(startDateStr);
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (startDateUtc < todayUtc) {
    throw new BadRequestError('Cannot query dates in the past', 'PAST_DATE_NOT_ALLOWED');
  }

  const days = query.days ?? 14;
  const endDateStr = addDaysToDateString(startDateStr, days - 1);
  const maxDateStr = addDaysToDateString(todayIstStr, MAX_ADVANCE_DAYS);
  if (parseDateOnlyUtc(startDateStr) > parseDateOnlyUtc(maxDateStr)) {
    throw new BadRequestError(
      `Bookings can only be scheduled up to ${MAX_ADVANCE_DAYS} days in advance`,
      'DATE_OUT_OF_RANGE'
    );
  }

  const isUuid = UUID_REGEX.test(serviceIdOrSlug);
  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      deletedAt: null,
      category: {
        isActive: true,
        deletedAt: null,
      },
      ...(isUuid ? { id: serviceIdOrSlug } : { slug: serviceIdOrSlug }),
    },
    select: {
      id: true,
      slug: true,
      name: true,
      estimatedDurationMinutes: true,
      minimumDurationMinutes: true,
      category: {
        select: { name: true },
      },
      pricing: {
        where: {
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: { effectiveFrom: 'desc' },
        take: 1,
        select: {
          pricingModel: true,
          basePrice: true,
          taxRatePercent: true,
          currency: true,
        },
      },
    },
  });

  if (!service) {
    throw new NotFoundError('Service not found or inactive', 'SERVICE_NOT_FOUND');
  }

  if (query.addressId && customerProfileId) {
    const addr = await prisma.customerAddress.findFirst({
      where: { id: query.addressId, customerProfileId, deletedAt: null },
      select: { id: true },
    });
    if (!addr) {
      throw new NotFoundError(
        'Selected customer address not found or does not belong to you',
        'ADDRESS_NOT_FOUND'
      );
    }
  }

  const bufferMinutes = getServiceBufferMinutes(service.slug);
  const rangeStartDate = parseDateOnlyUtc(startDateStr);
  const rangeEndDate = parseDateOnlyUtc(endDateStr);
  const rangeStartUtc = parseChennaiSlotToUtc(startDateStr, '00:00');
  const rangeEndUtc = new Date(
    parseChennaiSlotToUtc(endDateStr, '23:59').getTime() +
    (service.estimatedDurationMinutes + bufferMinutes) * 60_000
  );

  const [workers, customerBookings] = await Promise.all([
    findSchedulableWorkersForService(
      service.id,
      rangeStartDate,
      rangeEndDate,
      rangeStartUtc,
      rangeEndUtc
    ),
    customerProfileId && typeof prisma.booking?.findMany === 'function'
      ? prisma.booking.findMany({
        where: {
          customerProfileId,
          scheduledDate: { gte: rangeStartDate, lte: rangeEndDate },
          status: { not: BookingStatus.cancelled },
        },
        select: {
          scheduledStartTime: true,
          scheduledEndTime: true,
        },
      })
      : Promise.resolve([]),
  ]);

  const dates: AvailableDateDto[] = [];
  for (let i = 0; i < days; i++) {
    const dateStr = addDaysToDateString(startDateStr, i);
    const dateUtc = parseDateOnlyUtc(dateStr);
    const dayOfWeek = dateUtc.getUTCDay();

    if (dateStr > maxDateStr) {
      dates.push({
        date: dateStr,
        dayOfWeek,
        available: false,
        availableSlotsCount: 0,
        reason: `Outside ${MAX_ADVANCE_DAYS}-day advance booking window`,
      });
      continue;
    }

    const slots = evaluateSlotsForDate({
      serviceId: service.id,
      dateStr,
      durationMinutes: service.estimatedDurationMinutes,
      bufferMinutes,
      workers,
      customerBookings,
      now,
    });
    const availableCount = slots.filter((s) => s.available).length;
    dates.push({
      date: dateStr,
      dayOfWeek,
      available: availableCount > 0,
      availableSlotsCount: availableCount,
      ...(availableCount === 0
        ? {
          reason:
            workers.length === 0
              ? 'No qualified workers available for this service'
              : 'No open time slots on this date',
        }
        : {}),
    });
  }

  const activePricing = service.pricing?.[0] ?? null;

  return {
    serviceId: service.id,
    serviceName: service.name,
    categoryName: service.category?.name ?? '',
    timezone: CHENNAI_TIMEZONE,
    estimatedDurationMinutes: service.estimatedDurationMinutes,
    minimumDurationMinutes: service.minimumDurationMinutes,
    bufferMinutes,
    pricingAvailable: Boolean(activePricing),
    pricing: activePricing
      ? {
        pricingModel: activePricing.pricingModel as unknown as SharedPricingModel,
        basePrice: Number(activePricing.basePrice),
        taxRatePercent: Number(activePricing.taxRatePercent),
        currency: activePricing.currency,
      }
      : null,
    dates,
  };
}

/**
 * Computes available booking time slots for a service on a given date in Chennai local time (Asia/Kolkata).
 */
export async function getAvailableSlots(
  serviceIdOrSlug: string,
  dateStr: string,
  customerProfileId?: string,
  options?: { addressId?: string; quantity?: number }
): Promise<AvailableSlotsResponseDto> {
  const scheduledDate = parseDateOnlyUtc(dateStr);
  const now = new Date();
  const todayIstStr = getChennaiDateString(now);
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (scheduledDate < todayUtc) {
    throw new BadRequestError('Cannot query slots for a past date', 'PAST_DATE_NOT_ALLOWED');
  }

  const maxDate = new Date(todayUtc.getTime() + MAX_ADVANCE_DAYS * 86_400_000);
  if (scheduledDate > maxDate) {
    throw new BadRequestError(
      `Bookings can only be scheduled up to ${MAX_ADVANCE_DAYS} days in advance`,
      'DATE_OUT_OF_RANGE'
    );
  }

  const isUuid = UUID_REGEX.test(serviceIdOrSlug);
  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      deletedAt: null,
      category: {
        isActive: true,
        deletedAt: null,
      },
      ...(isUuid ? { id: serviceIdOrSlug } : { slug: serviceIdOrSlug }),
    },
    select: {
      id: true,
      slug: true,
      estimatedDurationMinutes: true,
      minimumDurationMinutes: true,
    },
  });

  if (!service) {
    throw new NotFoundError('Service not found or inactive', 'SERVICE_NOT_FOUND');
  }

  if (options?.addressId && customerProfileId) {
    const addr = await prisma.customerAddress.findFirst({
      where: { id: options.addressId, customerProfileId, deletedAt: null },
      select: { id: true },
    });
    if (!addr) {
      throw new NotFoundError(
        'Selected customer address not found or does not belong to you',
        'ADDRESS_NOT_FOUND'
      );
    }
  }

  const bufferMinutes = getServiceBufferMinutes(service.slug ?? '');
  const durationMinutes = options?.quantity
    ? Math.max(service.minimumDurationMinutes ?? service.estimatedDurationMinutes, options.quantity * 60)
    : service.estimatedDurationMinutes;

  const dayStartUtc = parseChennaiSlotToUtc(dateStr, '00:00');
  const dayEndUtc = new Date(
    parseChennaiSlotToUtc(dateStr, '23:59').getTime() + (durationMinutes + bufferMinutes) * 60_000
  );

  // Look ahead up to 7 days if we need suggested alternative slots
  const suggestionEndDateStr = addDaysToDateString(dateStr, 7);
  const suggestionEndDate = parseDateOnlyUtc(suggestionEndDateStr);
  const suggestionEndUtc = new Date(
    parseChennaiSlotToUtc(suggestionEndDateStr, '23:59').getTime() +
    (durationMinutes + bufferMinutes) * 60_000
  );

  const [workers, customerBookings] = await Promise.all([
    findSchedulableWorkersForService(
      service.id,
      scheduledDate,
      suggestionEndDate,
      dayStartUtc,
      suggestionEndUtc
    ),
    customerProfileId && typeof prisma.booking?.findMany === 'function'
      ? prisma.booking.findMany({
        where: {
          customerProfileId,
          scheduledDate: { gte: scheduledDate, lte: suggestionEndDate },
          status: { not: BookingStatus.cancelled },
        },
        select: {
          scheduledStartTime: true,
          scheduledEndTime: true,
        },
      })
      : Promise.resolve([]),
  ]);

  const slots = evaluateSlotsForDate({
    serviceId: service.id,
    dateStr,
    durationMinutes,
    bufferMinutes,
    workers,
    customerBookings,
    now,
  });

  const hasAvailableSlots = slots.some((s) => s.available);
  const suggestedSlots: SuggestedSlotDto[] = [];

  if (!hasAvailableSlots && workers.length > 0) {
    const maxDateStr = formatDateYYYYMMDD(maxDate);
    for (let offset = 1; offset <= 7 && suggestedSlots.length < 3; offset++) {
      const altDateStr = addDaysToDateString(dateStr, offset);
      if (altDateStr > maxDateStr) break;
      const altSlots = evaluateSlotsForDate({
        serviceId: service.id,
        dateStr: altDateStr,
        durationMinutes,
        bufferMinutes,
        workers,
        customerBookings,
        now,
      });
      for (const s of altSlots) {
        if (s.available) {
          suggestedSlots.push({
            date: altDateStr,
            time: s.time,
            endTime: s.endTime,
          });
          if (suggestedSlots.length >= 3) break;
        }
      }
    }
  }

  return {
    serviceId: service.id,
    date: dateStr,
    timezone: CHENNAI_TIMEZONE,
    estimatedDurationMinutes: durationMinutes,
    bufferMinutes,
    hasAvailableSlots,
    ...(hasAvailableSlots
      ? {}
      : {
        unavailableReason:
          workers.length === 0
            ? 'No qualified, verified workers are currently available for this service.'
            : 'All time slots on this date are booked or outside worker availability.',
      }),
    suggestedSlots,
    slots,
  };
}

/**
 * Server-authoritative booking schedule validation and review data builder.
 * Does NOT fabricate pricing or allow confirmation when pricing/payment is unavailable.
 */
export async function validateBookingSchedule(
  customerProfileId: string,
  input: ValidateBookingScheduleInput
): Promise<BookingReviewDataDto> {
  const now = new Date();
  const scheduledDate = parseDateOnlyUtc(input.scheduledDate);
  const todayIstStr = getChennaiDateString(now);
  const todayUtc = parseDateOnlyUtc(todayIstStr);

  if (scheduledDate < todayUtc) {
    throw new BadRequestError('Cannot schedule a booking on a past date', 'PAST_DATE_NOT_ALLOWED');
  }

  const maxDate = new Date(todayUtc.getTime() + MAX_ADVANCE_DAYS * 86_400_000);
  if (scheduledDate > maxDate) {
    throw new BadRequestError(
      `Bookings can only be scheduled up to ${MAX_ADVANCE_DAYS} days in advance`,
      'DATE_OUT_OF_RANGE'
    );
  }

  const isUuid = UUID_REGEX.test(input.serviceId);
  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      deletedAt: null,
      category: {
        isActive: true,
        deletedAt: null,
      },
      ...(isUuid ? { id: input.serviceId } : { slug: input.serviceId }),
    },
    include: {
      category: {
        select: { name: true },
      },
      pricing: {
        where: {
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: { effectiveFrom: 'desc' },
        take: 1,
      },
    },
  });

  if (!service) {
    throw new NotFoundError('Service not found or inactive', 'SERVICE_NOT_FOUND');
  }

  const address = await prisma.customerAddress.findFirst({
    where: {
      id: input.addressId,
      customerProfileId,
      deletedAt: null,
    },
  });

  if (!address) {
    throw new NotFoundError(
      'Selected customer address not found or does not belong to you',
      'ADDRESS_NOT_FOUND'
    );
  }
  assertServiceablePincode(address.postalCode);

  const activePricing = service.pricing[0] ?? null;
  let quantity = 1;
  let estimatedDurationMinutes = service.estimatedDurationMinutes;

  if (activePricing?.pricingModel === PricingModel.hourly) {
    const minHours = Math.max(1, Math.ceil(service.minimumDurationMinutes / 60));
    quantity = input.quantity ?? minHours;
    if (quantity * 60 < service.minimumDurationMinutes) {
      throw new BadRequestError(
        `Minimum duration for this service is ${service.minimumDurationMinutes} minutes`,
        'BELOW_MINIMUM_DURATION'
      );
    }
    estimatedDurationMinutes = quantity * 60;
  } else if (activePricing?.pricingModel === PricingModel.unit_based) {
    quantity = input.quantity ?? 1;
  }

  const bufferMinutes = getServiceBufferMinutes(service.slug);
  const scheduledStartTime = parseChennaiSlotToUtc(input.scheduledDate, input.scheduledTimeSlot);
  const scheduledEndTime = new Date(
    scheduledStartTime.getTime() + estimatedDurationMinutes * 60_000
  );
  const scheduledEndSlot = formatUtcToChennaiHHMM(scheduledEndTime);
  const minLeadCutoff = new Date(now.getTime() + MIN_LEAD_TIME_MINUTES * 60_000);

  let scheduleValid = true;
  let validationError: string | undefined;

  if (scheduledStartTime <= minLeadCutoff) {
    scheduleValid = false;
    validationError = 'Booking date and time slot must be at least 1 hour in the future';
  }

  if (scheduleValid) {
    const conflictingBooking = await prisma.booking.findFirst({
      where: {
        customerProfileId,
        status: { not: BookingStatus.cancelled },
        scheduledStartTime: { lt: scheduledEndTime },
        scheduledEndTime: { gt: scheduledStartTime },
      },
      select: { id: true, bookingReference: true },
    });

    if (conflictingBooking) {
      scheduleValid = false;
      validationError = `Conflicts with your existing booking (${conflictingBooking.bookingReference})`;
    }
  }

  if (scheduleValid) {
    const workers = await findSchedulableWorkersForService(
      service.id,
      scheduledDate,
      scheduledDate,
      scheduledStartTime,
      new Date(scheduledEndTime.getTime() + bufferMinutes * 60_000)
    );
    const hasWorker = workers.some((w) =>
      isWorkerAvailableForSlot(
        w,
        service.id,
        input.scheduledDate,
        scheduledStartTime,
        scheduledEndTime,
        bufferMinutes,
        now
      )
    );
    if (!hasWorker) {
      scheduleValid = false;
      validationError = 'No qualified worker is available for the selected date and time slot';
    }
  }

  let pricingPayload: BookingReviewDataDto['pricing'] = null;
  if (activePricing) {
    const unitRate = Number(activePricing.basePrice);
    const subtotal = round2(unitRate * quantity);
    const taxRatePercent = Number(activePricing.taxRatePercent);
    const taxAmount = round2(subtotal * (taxRatePercent / 100));
    const totalAmount = round2(subtotal + taxAmount);

    pricingPayload = {
      pricingModel: activePricing.pricingModel as unknown as SharedPricingModel,
      unitRate,
      quantity,
      basePrice: subtotal,
      taxRatePercent,
      taxAmount,
      totalAmount,
      currency: activePricing.currency,
    };
  }

  const pricingAvailable = Boolean(pricingPayload);
  const isMockMode = env.PAYMENT_MODE === 'mock';
  const paymentIntegrationReady = isMockMode || env.PAYMENT_MODE === 'razorpay';
  let canConfirm = false;
  let confirmationBlockedReason: string | null = null;

  if (!scheduleValid) {
    confirmationBlockedReason = validationError ?? 'Selected schedule is not available.';
  } else if (!pricingAvailable) {
    confirmationBlockedReason =
      'Approved pricing is not yet available for this service, and online prepaid payment is required before confirmation.';
  } else if (isMockMode) {
    // In mock/demo mode, payment simulation is fully enabled for testing
    canConfirm = true;
    confirmationBlockedReason = null;
  } else if (env.PAYMENT_MODE === 'razorpay') {
    canConfirm = true;
    confirmationBlockedReason = null;
  } else {
    // Online prepaid payment integration is deferred until payment gateway is enabled
    confirmationBlockedReason =
      'Online prepaid payment integration is required to confirm bookings and is not yet enabled.';
  }

  return {
    service: {
      id: service.id,
      slug: service.slug,
      name: service.name,
      categoryName: service.category.name,
      estimatedDurationMinutes,
      minimumDurationMinutes: service.minimumDurationMinutes,
      bufferMinutes,
    },
    address: {
      id: address.id,
      label: address.label,
      recipientName: address.recipientName,
      recipientPhone: address.recipientPhone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      landmark: address.landmark,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
    },
    schedule: {
      scheduledDate: input.scheduledDate,
      scheduledTimeSlot: input.scheduledTimeSlot,
      scheduledEndTime: scheduledEndSlot,
      timezone: CHENNAI_TIMEZONE,
      estimatedDurationMinutes,
      bufferMinutes,
      scheduleValid,
      ...(validationError ? { validationError } : {}),
    },
    pricingAvailable,
    pricing: pricingPayload,
    canConfirm,
    confirmationBlockedReason,
    paymentPolicy: {
      onlinePrepaidRequired: true,
      paymentIntegrationReady,
      isDemoPayment: isMockMode,
    },
  };
}

/**
 * Creates a booking transactionally with authoritative server-side pricing,
 * address snapshot, and conflict prevention.
 */
export async function createBooking(
  customerProfileId: string,
  userId: string,
  input: CreateBookingInput
): Promise<BookingDetailDto> {
  const now = new Date();
  const scheduledDate = parseDateOnlyUtc(input.scheduledDate);
  const scheduledStartTime = parseChennaiSlotToUtc(input.scheduledDate, input.scheduledTimeSlot);
  const minLeadCutoff = new Date(now.getTime() + MIN_LEAD_TIME_MINUTES * 60_000);

  if (scheduledStartTime <= minLeadCutoff) {
    throw new BadRequestError(
      'Booking date and time slot must be at least 1 hour in the future',
      'INVALID_BOOKING_TIME'
    );
  }

  const todayIstStr = getChennaiDateString(now);
  const todayUtc = parseDateOnlyUtc(todayIstStr);
  const maxDate = new Date(todayUtc.getTime() + MAX_ADVANCE_DAYS * 86_400_000);
  if (scheduledDate > maxDate) {
    throw new BadRequestError(
      `Bookings can only be scheduled up to ${MAX_ADVANCE_DAYS} days in advance`,
      'DATE_OUT_OF_RANGE'
    );
  }

  return prisma.$transaction(async (tx) => {
    // 1. Verify active service, active category, and active pricing first to obtain canonical service.id


    const isUuid = UUID_REGEX.test(input.serviceId);
    const service = await tx.service.findFirst({
      where: {
        isActive: true,
        deletedAt: null,
        category: {
          isActive: true,
          deletedAt: null,
        },
        ...(isUuid ? { id: input.serviceId } : { slug: input.serviceId }),
      },
      include: {
        pricing: {
          where: {
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    });

    if (!service) {
      throw new NotFoundError('Service not found or inactive', 'SERVICE_NOT_FOUND');
    }

    const activePricing = service.pricing[0];
    if (!activePricing) {
      throw new BadRequestError(
        'Service pricing is not available yet (Rate pending). Booking cannot be created.',
        'SERVICE_PRICING_UNAVAILABLE'
      );
    }

    // 2. Acquire Level 2 locks on qualified worker_profiles in deterministic ID order (FOR UPDATE),
    //    then Level 4 lock on customer_profiles (FOR UPDATE) to preserve lock hierarchy and prevent deadlocks.
    if (typeof tx.$queryRaw === 'function') {
      await lockQualifiedWorkersForService(tx, service.id);
      await lockCustomerProfileRow(tx, customerProfileId);
    }

    // 3. Verify customer address ownership
    const address = await tx.customerAddress.findFirst({
      where: {
        id: input.addressId,
        customerProfileId,
        deletedAt: null,
      },
    });

    if (!address) {
      throw new NotFoundError(
        'Selected customer address not found or does not belong to you',
        'ADDRESS_NOT_FOUND'
      );
    }
    assertServiceablePincode(address.postalCode);

    // 4. Authoritative pricing & duration calculation
    const unitRate = Number(activePricing.basePrice);
    if (!Number.isFinite(unitRate) || unitRate < 0) {
      throw new BadRequestError('Invalid service pricing configuration', 'INVALID_PRICING');
    }

    let quantity = 1;
    let estimatedDurationMinutes = service.estimatedDurationMinutes;

    if (activePricing.pricingModel === PricingModel.hourly) {
      const minHours = Math.max(1, Math.ceil(service.minimumDurationMinutes / 60));
      quantity = input.quantity ?? minHours;
      if (quantity * 60 < service.minimumDurationMinutes) {
        throw new BadRequestError(
          `Minimum duration for this service is ${service.minimumDurationMinutes} minutes`,
          'BELOW_MINIMUM_DURATION'
        );
      }
      estimatedDurationMinutes = quantity * 60;
    } else if (activePricing.pricingModel === PricingModel.unit_based) {
      quantity = input.quantity ?? 1;
    } else {
      // Fixed pricing ignores arbitrary client quantity
      quantity = 1;
    }

    const subtotal = round2(unitRate * quantity);
    const taxRate = Number(activePricing.taxRatePercent);
    const taxAmount = round2(subtotal * (taxRate / 100));
    const discountAmount = 0;
    const totalAmount = round2(subtotal + taxAmount - discountAmount);

    const scheduledEndTime = new Date(
      scheduledStartTime.getTime() + estimatedDurationMinutes * 60_000
    );

    // 5. Prevent duplicate or overlapping active bookings for this customer
    const conflictingBooking = await tx.booking.findFirst({
      where: {
        customerProfileId,
        status: { not: BookingStatus.cancelled },
        scheduledStartTime: { lt: scheduledEndTime },
        scheduledEndTime: { gt: scheduledStartTime },
      },
      select: {
        id: true,
        bookingReference: true,
      },
    });

    if (conflictingBooking) {
      throw new ConflictError(
        `You already have an active booking (${conflictingBooking.bookingReference}) that overlaps this time slot`,
        'BOOKING_TIME_CONFLICT'
      );
    }

    // 5b. Verify qualified worker availability + buffer inside transaction when workerProfile queries are available
    if (typeof tx.workerProfile?.findMany === 'function') {
      const bufferMinutes = getServiceBufferMinutes(service.slug ?? '');
      const workers = await findSchedulableWorkersForService(
        service.id,
        scheduledDate,
        scheduledDate,
        scheduledStartTime,
        new Date(scheduledEndTime.getTime() + bufferMinutes * 60_000),
        tx
      );
      const hasWorker = workers.some((w) =>
        isWorkerAvailableForSlot(
          w,
          service.id,
          input.scheduledDate,
          scheduledStartTime,
          scheduledEndTime,
          bufferMinutes,
          now
        )
      );
      if (!hasWorker) {
        throw new ConflictError(
          'No qualified worker is available for the selected date and time slot',
          'NO_WORKER_AVAILABLE'
        );
      }
    }

    // 6. Create booking with immutable address & pricing snapshots
    const bookingReference = generateBookingReference(input.scheduledDate);

    const created = await tx.booking.create({
      data: {
        bookingReference,
        customerProfileId,
        serviceId: service.id,
        status: BookingStatus.pending,
        scheduledDate,
        scheduledStartTime,
        scheduledEndTime,
        estimatedDurationMinutes,
        addressLabel: address.label,
        recipientName: address.recipientName,
        recipientPhone: address.recipientPhone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        latitude: address.latitude,
        longitude: address.longitude,
        pricingModel: activePricing.pricingModel,
        basePrice: subtotal.toFixed(2),
        taxAmount: taxAmount.toFixed(2),
        discountAmount: discountAmount.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        currency: activePricing.currency,
        customerInstructions: input.customerInstructions ?? null,
        statusHistories: {
          create: {
            fromStatus: null,
            toStatus: BookingStatus.pending,
            changedByUserId: userId,
            reason: 'Booking created by customer',
          },
        },
      },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    // 6b. Automatically persist linked Payment record in pending state (if payment model is supported)
    if (typeof tx.payment?.create === 'function') {
      await tx.payment.create({
        data: {
          bookingId: created.id,
          customerProfileId,
          totalAmount: created.totalAmount,
          paidAmount: 0,
          refundedAmount: 0,
          currency: created.currency,
          status: PaymentStatus.pending,
        },
      });
    }

    // 7. Persist in-app notification
    await createNotification(
      {
        userId,
        title: 'Booking Requested',
        message: `Your booking ${created.bookingReference} for ${service.name} on ${input.scheduledDate} at ${input.scheduledTimeSlot} has been received.`,
        type: 'booking_created',
        metadata: {
          bookingId: created.id,
          bookingReference: created.bookingReference,
        },
      },
      tx
    );

    return mapBookingToDetail(created);
  });
}



/**
 * Lists paginated bookings for the authenticated customer.
 */
export async function listCustomerBookings(
  customerProfileId: string,
  query: GetBookingsQuery
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.BookingWhereInput = {
    customerProfileId,
  };

  let orderBy: Prisma.BookingOrderByWithRelationInput[] = [
    { scheduledDate: 'desc' },
    { scheduledStartTime: 'desc' },
  ];

  if (query.status) {
    where.status = query.status as unknown as BookingStatus;
  } else if (query.filter === 'upcoming') {
    where.status = { in: UPCOMING_BOOKING_STATUSES };
    orderBy = [{ scheduledDate: 'asc' }, { scheduledStartTime: 'asc' }];
  } else if (query.filter === 'in_progress') {
    where.status = BookingStatus.in_progress;
    orderBy = [{ actualStartTime: 'desc' }, { scheduledStartTime: 'desc' }];
  } else if (query.filter === 'completed') {
    where.status = BookingStatus.completed;
    orderBy = [{ actualEndTime: 'desc' }, { updatedAt: 'desc' }];
  } else if (query.filter === 'cancelled') {
    where.status = BookingStatus.cancelled;
    orderBy = [{ cancelledAt: 'desc' }, { updatedAt: 'desc' }];
  }

  const [totalItems, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy,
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
 * Retrieves upcoming bookings for the customer home dashboard shortcut.
 */
export async function getUpcomingCustomerBookings(
  customerProfileId: string,
  limit = 5
): Promise<BookingSummaryDto[]> {
  const rows = await prisma.booking.findMany({
    where: {
      customerProfileId,
      status: { in: UPCOMING_BOOKING_STATUSES },
    },
    orderBy: { scheduledStartTime: 'asc' },
    take: limit,
    select: bookingSummarySelect,
  });

  return rows.map(mapBookingToSummary);
}

/**
 * Retrieves booking details with strict ownership / role enforcement.
 */
export async function getBookingById(
  bookingId: string,
  actor: {
    isAdmin: boolean;
    customerProfileId?: string | null;
    workerProfileId?: string | null;
  }
): Promise<BookingDetailDto> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      ...bookingSummarySelect,
      statusHistories: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          changedByUserId: true,
          reason: true,
          createdAt: true,
        },
      },
    },
  });

  if (!booking) {
    throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
  }

  let isWorkerViewer = false;
  if (!actor.isAdmin) {
    const isOwner = Boolean(
      actor.customerProfileId && booking.customerProfileId === actor.customerProfileId
    );
    const isAssignedWorker = Boolean(
      actor.workerProfileId &&
      booking.assignments.some((a) => a.workerProfile.id === actor.workerProfileId)
    );

    if (!isOwner && !isAssignedWorker) {
      throw new ForbiddenError(
        'You do not have permission to access this booking',
        'BOOKING_ACCESS_DENIED'
      );
    }

    isWorkerViewer = !isOwner && isAssignedWorker;
  }

  let assignmentHistory: BookingAssignmentHistoryRow[] | undefined;
  if (actor.isAdmin && typeof prisma.bookingAssignment?.findMany === 'function') {
    assignmentHistory = await prisma.bookingAssignment.findMany({
      where: { bookingId },
      orderBy: { offeredAt: 'desc' },
      select: {
        id: true,
        workerProfileId: true,
        status: true,
        rejectionReason: true,
        offeredAt: true,
        respondedAt: true,
        expiresAt: true,
        workerProfile: {
          select: {
            user: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });
  }

  return mapBookingToDetail(booking, {
    hideCustomerEmail: isWorkerViewer,
    assignmentHistory,
  });
}

/**
 * Retrieves chronological booking status history with strict ownership / role enforcement.
 */
export async function getBookingStatusHistory(
  bookingId: string,
  actor: {
    isAdmin: boolean;
    customerProfileId?: string | null;
    workerProfileId?: string | null;
  }
): Promise<BookingStatusHistoryDto[]> {
  const detail = await getBookingById(bookingId, actor);
  return detail.statusHistory;
}

/**
 * Retrieves full assignment history for a booking (Admin only).
 */
export async function getBookingAssignmentsForAdmin(
  bookingId: string
): Promise<BookingAssignmentHistoryDto[]> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true },
  });

  if (!booking) {
    throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
  }

  const assignments = await prisma.bookingAssignment.findMany({
    where: { bookingId },
    orderBy: { offeredAt: 'desc' },
    select: {
      id: true,
      workerProfileId: true,
      status: true,
      rejectionReason: true,
      offeredAt: true,
      respondedAt: true,
      expiresAt: true,
      workerProfile: {
        select: {
          user: {
            select: {
              fullName: true,
            },
          },
        },
      },
    },
  });

  return assignments.map(mapAssignmentHistoryRow);
}

/**
 * Cancels an eligible booking owned by the authenticated customer.
 */
export async function cancelCustomerBooking(
  bookingId: string,
  customerProfileId: string,
  userId: string,
  reason?: string
): Promise<BookingDetailDto> {
  // 1. Execute booking cancellation in transaction and collect notifications to dispatch post-commit
  const { updatedDetail, pendingNotifications } = await prisma.$transaction(async (tx) => {
    await lockBookingRow(tx, bookingId);

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { name: true } },
        assignments: {
          where: { status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] } },
          include: {
            workerProfile: { select: { userId: true } },
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    if (booking.customerProfileId !== customerProfileId) {
      throw new ForbiddenError(
        'You do not have permission to cancel this booking',
        'BOOKING_ACCESS_DENIED'
      );
    }

    if (!canCustomerCancel(booking.status)) {
      throw new BadRequestError(
        `Booking cannot be cancelled when status is '${booking.status}'`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const cancelReason = reason?.trim() || 'Cancelled by customer';

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.cancelled,
        cancellationReason: cancelReason,
        cancelledBy: userId,
        cancelledAt: new Date(),
      },
    });

    if (booking.assignments.length > 0) {
      await tx.bookingAssignment.updateMany({
        where: {
          bookingId,
          status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
        },
        data: {
          status: AssignmentStatus.cancelled,
          respondedAt: new Date(),
        },
      });
    }

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: BookingStatus.cancelled,
        changedByUserId: userId,
        reason: cancelReason,
      },
    });

    const notifications: Array<{
      userId: string;
      title: string;
      message: string;
      type: string;
      metadata: Record<string, unknown>;
    }> = [
      {
        userId,
        title: 'Booking Cancelled',
        message: `Your booking ${booking.bookingReference} for ${booking.service.name} has been cancelled.`,
        type: 'booking_cancelled',
        metadata: { bookingId, bookingReference: booking.bookingReference },
      },
    ];

    for (const assignment of booking.assignments) {
      notifications.push({
        userId: assignment.workerProfile.userId,
        title: 'Assigned Booking Cancelled',
        message: `Booking ${booking.bookingReference} (${booking.service.name}) was cancelled by the customer.`,
        type: 'booking_cancelled',
        metadata: { bookingId, bookingReference: booking.bookingReference },
      });
    }

    const updated = await tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return {
      updatedDetail: mapBookingToDetail(updated),
      pendingNotifications: notifications,
    };
  });

  // 2. Dispatch notifications asynchronously ONLY after transaction commit.
  // Notification failures cannot roll back the committed booking cancellation.
  for (const notif of pendingNotifications) {
    createNotification(notif).catch((err) => {
      logger.warn(
        { err, userId: notif.userId, type: notif.type, bookingId },
        'Post-commit notification creation failed for booking cancellation'
      );
    });
    sendPushNotification(notif.userId, {
      title: notif.title,
      body: notif.message,
      data: { bookingId, type: notif.type },
    }).catch((err) => {
      logger.warn(
        { err, userId: notif.userId, bookingId },
        'Post-commit push notification dispatch failed for booking cancellation'
      );
    });
  }

  return updatedDetail;
}

/**
 * Reschedules a customer's booking with strict lifecycle validation, ownership checks,
 * deterministic worker locking, conflict detection, audit history preservation, and notifications.
 */
export async function rescheduleCustomerBooking(
  bookingId: string,
  customerProfileId: string,
  userId: string,
  input: {
    scheduledDate: string;
    scheduledTimeSlot: string;
    reason?: string;
  }
): Promise<BookingDetailDto> {
  const now = new Date();
  const scheduledDate = parseDateOnlyUtc(input.scheduledDate);
  const scheduledStartTime = parseChennaiSlotToUtc(input.scheduledDate, input.scheduledTimeSlot);

  // Proposed policies (1-hr lead time & 14-day advance limit) are not enforced as hard blockers here
  // pending official business rule sign-off. Existing slot availability, worker qualification,
  // service buffers, customer conflict checks, and deterministic row locking are preserved below.

  const { updatedDetail, pendingNotifications } = await prisma.$transaction(async (tx) => {
    // 1. Lock the booking row deterministically to prevent concurrent edits
    await lockBookingRow(tx, bookingId);

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: {
          select: {
            id: true,
            name: true,
            slug: true,
            estimatedDurationMinutes: true,
          },
        },
        assignments: {
          where: {
            status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
          },
          include: {
            workerProfile: {
              select: {
                id: true,
                userId: true,
              },
            },
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    if (booking.customerProfileId !== customerProfileId) {
      throw new ForbiddenError(
        'You do not have permission to reschedule this booking',
        'BOOKING_ACCESS_DENIED'
      );
    }

    if (!canCustomerReschedule(booking.status)) {
      throw new BadRequestError(
        `Booking cannot be rescheduled when status is '${booking.status}'`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    // 2. Lock qualified workers and customer profile to prevent concurrency conflicts
    if (typeof tx.$queryRaw === 'function') {
      await lockQualifiedWorkersForService(tx, booking.service.id);
      await lockCustomerProfileRow(tx, customerProfileId);
    }

    const estimatedDurationMinutes = booking.estimatedDurationMinutes;
    const scheduledEndTime = new Date(
      scheduledStartTime.getTime() + estimatedDurationMinutes * 60_000
    );

    // 3. Prevent overlapping active bookings for this customer (excluding this booking)
    const conflictingBooking = await tx.booking.findFirst({
      where: {
        customerProfileId,
        id: { not: bookingId },
        status: { not: BookingStatus.cancelled },
        scheduledStartTime: { lt: scheduledEndTime },
        scheduledEndTime: { gt: scheduledStartTime },
      },
      select: {
        id: true,
        bookingReference: true,
      },
    });

    if (conflictingBooking) {
      throw new ConflictError(
        `You already have an active booking (${conflictingBooking.bookingReference}) that overlaps this new time slot`,
        'BOOKING_TIME_CONFLICT'
      );
    }

    // 4. Verify worker availability + buffer for the requested slot
    const bufferMinutes = getServiceBufferMinutes(booking.service.slug ?? '');
    let assignedWorkerRetained = false;
    const activeAssignment = booking.assignments[0];

    if (typeof tx.workerProfile?.findMany === 'function') {
      const workers = await findSchedulableWorkersForService(
        booking.service.id,
        scheduledDate,
        scheduledDate,
        scheduledStartTime,
        new Date(scheduledEndTime.getTime() + bufferMinutes * 60_000),
        tx
      );

      const hasAnyWorker = workers.some((w) =>
        isWorkerAvailableForSlot(
          w,
          booking.service.id,
          input.scheduledDate,
          scheduledStartTime,
          scheduledEndTime,
          bufferMinutes,
          now
        )
      );

      if (!hasAnyWorker) {
        throw new ConflictError(
          'No qualified worker is available for the selected reschedule slot',
          'NO_WORKER_AVAILABLE'
        );
      }

      // Check if existing assigned worker is available for the new slot
      if (activeAssignment) {
        const assignedWorkerRecord = workers.find(
          (w) => w.id === activeAssignment.workerProfile.id
        );
        if (
          assignedWorkerRecord &&
          isWorkerAvailableForSlot(
            assignedWorkerRecord,
            booking.service.id,
            input.scheduledDate,
            scheduledStartTime,
            scheduledEndTime,
            bufferMinutes,
            now
          )
        ) {
          assignedWorkerRetained = true;
        }
      }
    }

    // 5. Handle worker assignment changes safely
    // If worker cannot be retained or assignment was pending offer, cancel current assignment
    // and transition status back to confirmed so it can be offered/assigned cleanly.
    let newStatus = booking.status;
    const affectedWorkerUserId = activeAssignment?.workerProfile?.userId;

    if (activeAssignment && !assignedWorkerRetained) {
      await tx.bookingAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          status: AssignmentStatus.cancelled,
          rejectionReason: 'Rescheduled by customer to slot when worker was unavailable',
          respondedAt: new Date(),
        },
      });

      // If booking was assigned or accepted, revert to confirmed
      if (
        booking.status === BookingStatus.assigned ||
        booking.status === BookingStatus.accepted
      ) {
        newStatus = BookingStatus.confirmed;
      }
    }

    const prevDateStr = formatDateYYYYMMDD(booking.scheduledDate);
    const prevStartStr = formatUtcToChennaiHHMM(booking.scheduledStartTime);
    const prevEndStr = formatUtcToChennaiHHMM(booking.scheduledEndTime);
    const rescheduleReason =
      input.reason?.trim() ||
      `Rescheduled by customer from ${prevDateStr} (${prevStartStr}-${prevEndStr}) to ${input.scheduledDate} (${input.scheduledTimeSlot})`;

    // 6. Update booking schedule
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        scheduledDate,
        scheduledStartTime,
        scheduledEndTime,
        status: newStatus,
      },
    });

    // 7. Record status history with schedule transition audit trail
    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: newStatus,
        changedByUserId: userId,
        reason: rescheduleReason,
      },
    });

    // 8. Prepare notifications to be sent post-commit
    const notifications: Array<{
      userId: string;
      title: string;
      message: string;
      type: string;
      metadata: Record<string, unknown>;
    }> = [
      {
        userId,
        title: 'Booking Rescheduled',
        message: `Your booking ${booking.bookingReference} for ${booking.service.name} has been rescheduled to ${input.scheduledDate} at ${input.scheduledTimeSlot}.`,
        type: 'booking_rescheduled',
        metadata: {
          bookingId,
          bookingReference: booking.bookingReference,
          newDate: input.scheduledDate,
          newTime: input.scheduledTimeSlot,
        },
      },
    ];

    if (affectedWorkerUserId) {
      const workerMsg = assignedWorkerRetained
        ? `Booking ${booking.bookingReference} (${booking.service.name}) was rescheduled by the customer to ${input.scheduledDate} at ${input.scheduledTimeSlot}.`
        : `Booking ${booking.bookingReference} (${booking.service.name}) was rescheduled by the customer to a different slot and unassigned.`;

      notifications.push({
        userId: affectedWorkerUserId,
        title: assignedWorkerRetained
          ? 'Assigned Booking Schedule Updated'
          : 'Assigned Booking Rescheduled & Unassigned',
        message: workerMsg,
        type: 'booking_rescheduled',
        metadata: {
          bookingId,
          bookingReference: booking.bookingReference,
          newDate: input.scheduledDate,
          newTime: input.scheduledTimeSlot,
        },
      });
    }

    const updated = await tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return {
      updatedDetail: mapBookingToDetail(updated),
      pendingNotifications: notifications,
    };
  });

  // 9. Dispatch notifications asynchronously ONLY after transaction commit.
  // Notification failures cannot roll back the committed booking rescheduling.
  for (const notif of pendingNotifications) {
    createNotification(notif).catch((err) => {
      logger.warn(
        { err, userId: notif.userId, type: notif.type, bookingId },
        'Post-commit notification creation failed for booking rescheduling'
      );
    });
    sendPushNotification(notif.userId, {
      title: notif.title,
      body: notif.message,
      data: { bookingId, type: notif.type },
    }).catch((err) => {
      logger.warn(
        { err, userId: notif.userId, bookingId },
        'Post-commit push notification dispatch failed for booking rescheduling'
      );
    });
  }

  return updatedDetail;
}


// ==============================================================================

export async function listAdminBookings(
  query: GetBookingsQuery
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.BookingWhereInput = {};
  if (query.status) {
    where.status = query.status as unknown as BookingStatus;
  } else if (query.filter === 'upcoming') {
    where.status = { in: UPCOMING_BOOKING_STATUSES };
  } else if (query.filter === 'completed') {
    where.status = BookingStatus.completed;
  } else if (query.filter === 'cancelled') {
    where.status = BookingStatus.cancelled;
  }

  if (query.serviceId) {
    where.serviceId = query.serviceId;
  }

  if (query.date) {
    where.scheduledDate = parseDateOnlyUtc(query.date);
  }

  if (query.search) {
    const q = query.search.trim();
    if (q.length > 0) {
      where.OR = [
        { bookingReference: { contains: q } },
        { recipientName: { contains: q } },
        {
          customerProfile: {
            user: {
              fullName: { contains: q },
            },
          },
        },
        {
          customerProfile: {
            user: {
              email: { contains: q },
            },
          },
        },
      ];
    }
  }

  const [totalItems, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ scheduledDate: 'desc' }, { createdAt: 'desc' }],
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

export async function getAdminBookingOverview(): Promise<AdminBookingOverviewDto> {
  const grouped = await prisma.booking.groupBy({
    by: ['status'],
    _count: { _all: true },
  });

  const overview: AdminBookingOverviewDto = {
    total: 0,
    pending: 0,
    confirmed: 0,
    assigned: 0,
    accepted: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  };

  for (const row of grouped) {
    const count = row._count._all;
    overview.total += count;
    overview[row.status] = count;
  }

  return overview;
}

export async function listEligibleWorkersForService(
  query: GetEligibleWorkersQuery
): Promise<EligibleWorkerDto[]> {
  let targetBooking: { id: string; scheduledStartTime: Date; scheduledEndTime: Date } | null = null;
  if (query.bookingId) {
    targetBooking = await prisma.booking.findUnique({
      where: { id: query.bookingId },
      select: {
        id: true,
        scheduledStartTime: true,
        scheduledEndTime: true,
      },
    });
  }

  const workers = await prisma.workerProfile.findMany({
    where: {
      verificationStatus: WorkerVerificationStatus.approved,
      isVerified: true,
      isAvailable: true,
      user: {
        status: UserStatus.active,
        deletedAt: null,
      },
      workerServices: {
        some: {
          serviceId: query.serviceId,
          isActive: true,
        },
      },
    },
    orderBy: [
      { averageRating: 'desc' },
      { totalCompletedJobs: 'desc' },
      { id: 'asc' },
    ],
    select: {
      id: true,
      averageRating: true,
      totalCompletedJobs: true,
      isAvailable: true,
      user: {
        select: {
          fullName: true,
        },
      },
      ...(targetBooking
        ? {
          assignments: {
            where: {
              status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
              booking: {
                id: { not: targetBooking.id },
                status: { not: BookingStatus.cancelled },
                scheduledStartTime: { lt: targetBooking.scheduledEndTime },
                scheduledEndTime: { gt: targetBooking.scheduledStartTime },
              },
            },
            take: 1,
            select: { id: true },
          },
        }
        : {}),
    },
  });

  return workers.map((w) => ({
    workerProfileId: w.id,
    fullName: w.user.fullName,
    averageRating: Number(w.averageRating),
    totalJobsCompleted: w.totalCompletedJobs,
    isAvailable: w.isAvailable,
    hasScheduleConflict:
      'assignments' in w && Array.isArray(w.assignments) ? w.assignments.length > 0 : false,
  }));
}

export async function updateBookingStatusByAdmin(
  bookingId: string,
  adminUserId: string,
  input: UpdateBookingStatusInput
): Promise<BookingDetailDto> {
  const detail = await prisma.$transaction(async (tx) => {
    await lockBookingRow(tx, bookingId);



    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { name: true } },
        customerProfile: { select: { userId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    const nextStatus = input.status as unknown as BookingStatus;
    assertValidBookingTransition(booking.status, nextStatus);

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: nextStatus,
        ...(nextStatus === BookingStatus.in_progress && !booking.actualStartTime
          ? { actualStartTime: new Date() }
          : {}),
        ...(nextStatus === BookingStatus.completed && !booking.actualEndTime
          ? { actualEndTime: new Date() }
          : {}),
        ...(nextStatus === BookingStatus.cancelled
          ? {
            cancellationReason: input.reason ?? 'Cancelled by admin',
            cancelledBy: adminUserId,
            cancelledAt: new Date(),
          }
          : {}),
      },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: nextStatus,
        changedByUserId: adminUserId,
        reason: input.reason ?? `Status updated to ${nextStatus} by admin`,
      },
    });

    await createNotification(
      {
        userId: booking.customerProfile.userId,
        title: 'Booking Status Updated',
        message: `Your booking ${booking.bookingReference} (${booking.service.name}) is now ${nextStatus.replace('_', ' ')}.`,
        type:
          nextStatus === BookingStatus.confirmed
            ? 'booking_confirmed'
            : nextStatus === BookingStatus.cancelled
              ? 'booking_cancelled'
              : 'booking_status_changed',
        metadata: { bookingId, bookingReference: booking.bookingReference, status: nextStatus },
      },
      tx
    );

    const updated = await tx.booking.findUniqueOrThrow({


      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return mapBookingToDetail(updated);
  });

  if (input.status === BookingStatus.confirmed) void alertEligibleWorkersOfOpenJob(bookingId);
  return detail;
}

async function hasWorkerBufferConflict(
  tx: Prisma.TransactionClient,
  workerProfileId: string,
  excludeBookingId: string,
  targetStart: Date,
  targetEnd: Date,
  targetBufferMinutes: number,
  now: Date
): Promise<boolean> {
  const targetEndWithBuffer = new Date(targetEnd.getTime() + targetBufferMinutes * 60_000);
  const searchStart = new Date(targetStart.getTime() - 120 * 60_000);

  const existingAssignments = await tx.bookingAssignment.findMany({
    where: {
      workerProfileId,
      bookingId: { not: excludeBookingId },
      OR: [
        { status: AssignmentStatus.accepted },
        { status: AssignmentStatus.offered, expiresAt: { gt: now } },
      ],
      booking: {
        status: { not: BookingStatus.cancelled },
        scheduledStartTime: { lt: targetEndWithBuffer },
        scheduledEndTime: { gt: searchStart },
      },
    },
    select: {
      booking: {
        select: {
          scheduledStartTime: true,
          scheduledEndTime: true,
          service: {
            select: { slug: true },
          },
        },
      },
    },
  });

  return existingAssignments.some((asg) => {
    const existingStart = asg.booking.scheduledStartTime;
    const existingBuffer = getServiceBufferMinutes(asg.booking.service?.slug ?? '');
    const existingEndWithBuffer = new Date(
      asg.booking.scheduledEndTime.getTime() + existingBuffer * 60_000
    );
    return existingStart < targetEndWithBuffer && existingEndWithBuffer > targetStart;
  });
}

export async function assignWorkerToBooking(
  bookingId: string,
  adminUserId: string,
  input: AssignWorkerInput
): Promise<BookingDetailDto> {
  let customerUserId = '';
  let workerUserId = '';
  let workerFullName = '';

  return prisma.$transaction(async (tx) => {
    await lockBookingRow(tx, bookingId);




    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { id: true, name: true, slug: true } },
        customerProfile: { select: { userId: true } },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    assertValidBookingTransition(booking.status, BookingStatus.assigned);

    const now = new Date();
    const bufferMinutes = getServiceBufferMinutes(booking.service.slug);
    const dateStr = formatDateYYYYMMDD(booking.scheduledDate);

    let targetWorkerProfileId = input.workerProfileId;

    if (!targetWorkerProfileId) {
      // Server-side matching: lock qualified workers in deterministic ID order (Level 2)
      const lockedWorkerIds = await lockQualifiedWorkersForService(tx, booking.serviceId);
      if (lockedWorkerIds.length === 0) {
        throw new ConflictError(
          'No qualified available worker found for this service',
          'NO_ELIGIBLE_WORKER_AVAILABLE'
        );
      }

      const rangeStartUtc = new Date(booking.scheduledStartTime.getTime() - 120 * 60_000);
      const rangeEndUtc = new Date(
        booking.scheduledEndTime.getTime() + bufferMinutes * 60_000
      );
      const candidateRecords = await findSchedulableWorkersForService(
        booking.serviceId,
        booking.scheduledDate,
        booking.scheduledDate,
        rangeStartUtc,
        rangeEndUtc,
        tx
      );

      const eligibleCandidate = candidateRecords.find((w) => {
        if (!lockedWorkerIds.includes(w.id)) return false;
        if (w.availabilities.length > 0) {
          return isWorkerAvailableForSlot(
            w,
            booking.serviceId,
            dateStr,
            booking.scheduledStartTime,
            booking.scheduledEndTime,
            bufferMinutes,
            now
          );
        }
        return !w.assignments.some((asg) => {
          if (asg.booking.status === BookingStatus.cancelled) return false;
          if (asg.status === AssignmentStatus.offered && asg.expiresAt <= now) return false;
          const bEndWithBuf = new Date(
            asg.booking.scheduledEndTime.getTime() + bufferMinutes * 60_000
          );
          const targetEndWithBuf = new Date(
            booking.scheduledEndTime.getTime() + bufferMinutes * 60_000
          );
          return asg.booking.scheduledStartTime < targetEndWithBuf && bEndWithBuf > booking.scheduledStartTime;
        });
      });

      if (!eligibleCandidate) {
        throw new ConflictError(
          'No eligible worker is available without schedule conflicts for this booking slot',
          'NO_ELIGIBLE_WORKER_AVAILABLE'
        );
      }
      targetWorkerProfileId = eligibleCandidate.id;
    } else {
      // Lock specific worker (Level 2 after Level 1 booking lock)
      await lockWorkerProfileRow(tx, targetWorkerProfileId);
    }

    const worker = await tx.workerProfile.findUnique({
      where: { id: targetWorkerProfileId },
      include: {
        user: { select: { id: true, fullName: true, status: true, deletedAt: true } },
        workerServices: {
          where: { serviceId: booking.serviceId, isActive: true },
        },
      },
    });

    if (!worker) {
      throw new NotFoundError('Worker profile not found', 'WORKER_NOT_FOUND');
    }

    if (
      worker.verificationStatus !== WorkerVerificationStatus.approved ||
      !worker.isVerified ||
      !worker.isAvailable ||
      worker.user.status !== UserStatus.active ||
      Boolean(worker.user.deletedAt)
    ) {
      throw new BadRequestError(
        'Worker is not approved, verified, or available for assignment',
        'WORKER_NOT_ELIGIBLE'
      );
    }

    if (worker.workerServices.length === 0) {
      throw new BadRequestError(
        'Worker is not assigned to perform this service',
        'WORKER_SERVICE_MISMATCH'
      );
    }

    // Check worker scheduling conflict respecting service duration and buffer
    const hasConflict = await hasWorkerBufferConflict(
      tx,
      targetWorkerProfileId,
      bookingId,
      booking.scheduledStartTime,
      booking.scheduledEndTime,
      bufferMinutes,
      now
    );

    if (hasConflict) {
      throw new ConflictError(
        'Worker already has an overlapping booking assignment in this time slot',
        'WORKER_SCHEDULE_CONFLICT'
      );
    }

    // Cancel any prior active assignment on this booking before creating new one
    await tx.bookingAssignment.updateMany({
      where: {
        bookingId,
        status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
      },
      data: {
        status: AssignmentStatus.cancelled,
        respondedAt: now,
      },
    });

    const expiresAt = new Date(now.getTime() + (input.expiresInMinutes ?? 30) * 60_000);
    await tx.bookingAssignment.create({
      data: {
        bookingId,
        workerProfileId: targetWorkerProfileId,
        status: AssignmentStatus.offered,
        expiresAt,
      },
    });

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.assigned },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: BookingStatus.assigned,
        changedByUserId: adminUserId,
        reason: `Assigned to worker ${worker.user.fullName}`,
      },
    });

    await createNotification(
      {
        userId: worker.user.id,
        title: 'New Job Offer',
        message: `You have been offered booking ${booking.bookingReference} for ${booking.service.name}.`,
        type: 'worker_assigned',
        metadata: { bookingId, bookingReference: booking.bookingReference },
      },
      tx
    );

    await createNotification(
      {
        userId: booking.customerProfile.userId,
        title: 'Professional Assigned',
        message: `${worker.user.fullName} has been assigned to your booking ${booking.bookingReference}.`,
        type: 'worker_assigned',
        metadata: { bookingId, bookingReference: booking.bookingReference },
      },
      tx
    );

    const updated = await tx.booking.findUniqueOrThrow({


      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            changedByUserId: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return mapBookingToDetail(updated);
  });
}
export async function listWorkerOffers(
  workerProfileId: string,
  query: GetBookingsQuery
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;
  const now = new Date();

  const where: Prisma.BookingWhereInput = {
    status: BookingStatus.assigned,
    assignments: {
      some: {
        workerProfileId,
        status: AssignmentStatus.offered,
        expiresAt: { gt: now },
      },
    },
  };

  const [totalItems, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ scheduledDate: 'asc' }, { scheduledStartTime: 'asc' }],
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

export async function listWorkerAssignedBookings(
  workerProfileId: string,
  query: GetBookingsQuery
): Promise<{ items: BookingSummaryDto[]; pagination: PaginationMeta }> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;
  const now = new Date();

  const where: Prisma.BookingWhereInput = {
    assignments: {
      some: {
        workerProfileId,
        OR: [
          { status: AssignmentStatus.accepted },
          { status: AssignmentStatus.offered, expiresAt: { gt: now } },
        ],
      },
    },
  };

  if (query.status) {
    where.status = query.status as unknown as BookingStatus;
  } else if (query.filter === 'upcoming') {
    where.status = {
      in: [BookingStatus.assigned, BookingStatus.accepted, BookingStatus.in_progress],
    };
  } else if ((query.filter as string) === 'in_progress') {
    where.status = BookingStatus.in_progress;
  } else if (query.filter === 'completed') {
    where.status = BookingStatus.completed;
  } else if (query.filter === 'cancelled') {
    where.status = BookingStatus.cancelled;
  } else if ((query.filter as string) === 'history') {
    where.status = {
      in: [BookingStatus.completed, BookingStatus.cancelled],
    };
  }

  const [totalItems, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ scheduledDate: 'asc' }, { scheduledStartTime: 'asc' }],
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

export async function getWorkerTodaySchedule(
  workerProfileId: string
): Promise<BookingSummaryDto[]> {
  const todayIstStr = getChennaiDateString(new Date());
  const todayDateOnly = parseDateOnlyUtc(todayIstStr);

  const rows = await prisma.booking.findMany({
    where: {
      scheduledDate: todayDateOnly,
      status: {
        in: [BookingStatus.accepted, BookingStatus.in_progress],
      },
      assignments: {
        some: {
          workerProfileId,
          status: AssignmentStatus.accepted,
        },
      },
    },
    orderBy: { scheduledStartTime: 'asc' },
    select: bookingSummarySelect,
  });

  return rows.map(mapBookingToSummary);
}

export async function getWorkerUpcomingJobs(
  workerProfileId: string,
  limit = 10
): Promise<BookingSummaryDto[]> {
  const rows = await prisma.booking.findMany({
    where: {
      status: BookingStatus.accepted,
      assignments: {
        some: {
          workerProfileId,
          status: AssignmentStatus.accepted,
        },
      },
    },
    orderBy: [{ scheduledDate: 'asc' }, { scheduledStartTime: 'asc' }],
    take: limit,
    select: bookingSummarySelect,
  });

  return rows.map(mapBookingToSummary);
}

export async function updateBookingStatusByWorker(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string,
  input: UpdateBookingStatusInput
): Promise<BookingDetailDto> {
  const result = await prisma.$transaction(async (tx) => {
    await lockBookingAndWorker(tx, bookingId, workerProfileId);

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { id: true, name: true, slug: true } },
        customerProfile: { select: { userId: true } },
        assignments: {
          where: {
            workerProfileId,
            status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] },
          },
          take: 1,
        },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    const activeAssignment = booking.assignments[0];
    if (!activeAssignment) {
      throw new ForbiddenError(
        'You are not assigned to this booking',
        'WORKER_NOT_ASSIGNED'
      );
    }

    const nextStatus = input.status as unknown as BookingStatus;
    assertWorkerAllowedTransition(booking.status, nextStatus);

    const now = new Date();

    if (nextStatus === BookingStatus.accepted) {
      if (activeAssignment.status !== AssignmentStatus.offered) {
        throw new ConflictError(
          'This offer has already been responded to',
          'ASSIGNMENT_ALREADY_RESPONDED'
        );
      }

      // Check offer expiry; if expired, persist timed_out and revert booking to pending
      if (activeAssignment.expiresAt && activeAssignment.expiresAt <= now) {
        await tx.bookingAssignment.update({
          where: { id: activeAssignment.id },
          data: {
            status: AssignmentStatus.timed_out,
            respondedAt: now,
          },
        });

        await tx.booking.update({
          where: { id: bookingId },
          data: { status: BookingStatus.pending },
        });

        await tx.bookingStatusHistory.create({
          data: {
            bookingId,
            fromStatus: booking.status,
            toStatus: BookingStatus.pending,
            changedByUserId: workerUserId,
            reason: 'Assignment offer expired before worker acceptance',
          },
        });

        return { expired: true as const };
      }

      // Revalidate worker approval, availability, skill mapping, and schedule conflict inside transaction
      const worker = await tx.workerProfile.findUnique({
        where: { id: workerProfileId },
        include: {
          user: { select: { status: true, deletedAt: true } },
          workerServices: {
            where: { serviceId: booking.serviceId, isActive: true },
          },
        },
      });

      if (
        !worker ||
        worker.verificationStatus !== WorkerVerificationStatus.approved ||
        !worker.isVerified ||
        !worker.isAvailable ||
        worker.user.status !== UserStatus.active ||
        Boolean(worker.user.deletedAt)
      ) {
        throw new ForbiddenError(
          'Worker account is not approved or available to accept bookings',
          'WORKER_NOT_ELIGIBLE'
        );
      }

      if (worker.workerServices.length === 0) {
        throw new ForbiddenError(
          'Worker does not hold the required service skill for this booking',
          'WORKER_SERVICE_MISMATCH'
        );
      }

      const bufferMinutes = getServiceBufferMinutes(booking.service.slug);
      const hasConflict = await hasWorkerBufferConflict(
        tx,
        workerProfileId,
        bookingId,
        booking.scheduledStartTime,
        booking.scheduledEndTime,
        bufferMinutes,
        now
      );

      if (hasConflict) {
        throw new ConflictError(
          'You already have a conflicting booking in this time slot',
          'WORKER_SCHEDULE_CONFLICT'
        );
      }

      await tx.bookingAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          status: AssignmentStatus.accepted,
          respondedAt: now,
        },
      });
    } else {
      if (activeAssignment.status !== AssignmentStatus.accepted) {
        throw new BadRequestError(
          'Worker must accept the assignment before starting or completing the booking',
          'ASSIGNMENT_NOT_ACCEPTED'
        );
      }

      const worker = await tx.workerProfile.findUnique({
        where: { id: workerProfileId },
        select: {
          verificationStatus: true,
          isVerified: true,
          user: { select: { status: true, deletedAt: true } },
        },
      });

      if (
        !worker ||
        worker.verificationStatus !== WorkerVerificationStatus.approved ||
        !worker.isVerified ||
        worker.user.status !== UserStatus.active ||
        Boolean(worker.user.deletedAt)
      ) {
        throw new ForbiddenError(
          'Worker account is not active or approved to execute bookings',
          'WORKER_NOT_ELIGIBLE'
        );
      }
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: nextStatus,
        ...(nextStatus === BookingStatus.in_progress && !booking.actualStartTime
          ? { actualStartTime: now }
          : {}),
        ...(nextStatus === BookingStatus.completed && !booking.actualEndTime
          ? { actualEndTime: now }
          : {}),
      },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: nextStatus,
        changedByUserId: workerUserId,
        reason: input.reason ?? `Status updated to ${nextStatus} by worker`,
      },
    });

    await createNotification(
      {
        userId: booking.customerProfile.userId,
        title: 'Booking Update',
        message: `Your booking ${booking.bookingReference} (${booking.service.name}) is now ${nextStatus.replace('_', ' ')}.`,
        type: 'booking_status_changed',
        metadata: { bookingId, bookingReference: booking.bookingReference, status: nextStatus },
      },
      tx
    );

    const updated = await tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            changedByUserId: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return {
      expired: false as const,
      customerUserId: booking.customerProfile.userId,
      detail: mapBookingToDetail(updated, { hideCustomerEmail: true }),
    };
  });


  if (result.expired) {
    throw new BadRequestError(
      'Assignment offer has expired and can no longer be accepted',
      'OFFER_EXPIRED'
    );
  }

  // Post-commit push delivery to customer
  let pushTitle = 'Booking Update';
  let pushBody = `Your booking ${result.detail.bookingReference} status changed to ${input.status}.`;
  if (input.status === BookingStatus.accepted) {
    pushTitle = 'Worker Accepted Booking';
    pushBody = `The assigned professional has accepted your booking ${result.detail.bookingReference}.`;
  } else if (input.status === BookingStatus.in_progress) {
    pushTitle = 'Service Started';
    pushBody = `Your service for booking ${result.detail.bookingReference} has started.`;
  } else if (input.status === BookingStatus.completed) {
    pushTitle = 'Service Completed';
    pushBody = `Your service for booking ${result.detail.bookingReference} is marked completed.`;
  }

  sendPushNotification(result.customerUserId, {
    title: pushTitle,
    body: pushBody,
    data: {
      type: `booking_${input.status}`,
      bookingId: result.detail.id,
      bookingReference: result.detail.bookingReference,
    },
  }).catch(() => {});

  return result.detail;
}


export async function acceptWorkerOffer(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string
): Promise<BookingDetailDto> {
  return updateBookingStatusByWorker(bookingId, workerProfileId, workerUserId, {
    status: BookingStatus.accepted as unknown as SharedBookingStatus,
    reason: 'Offer accepted by worker',
  });
}

export async function startWorkerService(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string
): Promise<BookingDetailDto> {
  return updateBookingStatusByWorker(bookingId, workerProfileId, workerUserId, {
    status: BookingStatus.in_progress as unknown as SharedBookingStatus,
    reason: 'Service started by assigned worker',
  });
}

export async function completeWorkerService(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string
): Promise<BookingDetailDto> {
  return updateBookingStatusByWorker(bookingId, workerProfileId, workerUserId, {
    status: BookingStatus.completed as unknown as SharedBookingStatus,
    reason: 'Service completed by assigned worker',
  });
}

export async function rejectWorkerOffer(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string,
  reason: string
): Promise<BookingDetailDto> {
  const result = await prisma.$transaction(async (tx) => {
    await lockBookingAndWorker(tx, bookingId, workerProfileId);

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        service: { select: { name: true } },
        customerProfile: { select: { userId: true } },
        assignments: {
          where: {
            workerProfileId,
            status: AssignmentStatus.offered,
          },
          take: 1,
        },
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    const activeOffer = booking.assignments[0];
    if (!activeOffer) {
      throw new ForbiddenError(
        'No active offer found for you on this booking',
        'WORKER_OFFER_NOT_FOUND'
      );
    }

    if (booking.status !== BookingStatus.assigned) {
      throw new BadRequestError(
        `Cannot reject offer when booking status is '${booking.status}'`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    assertValidBookingTransition(booking.status, BookingStatus.pending);

    const now = new Date();
    const cleanReason = reason.trim();

    if (activeOffer.expiresAt && activeOffer.expiresAt <= now) {
      await tx.bookingAssignment.update({
        where: { id: activeOffer.id },
        data: {
          status: AssignmentStatus.timed_out,
          respondedAt: now,
        },
      });

      await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.pending },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId,
          fromStatus: booking.status,
          toStatus: BookingStatus.pending,
          changedByUserId: workerUserId,
          reason: 'Assignment offer expired before worker response',
        },
      });

      return { expired: true as const };
    }

    await tx.bookingAssignment.update({
      where: { id: activeOffer.id },
      data: {
        status: AssignmentStatus.rejected,
        rejectionReason: cleanReason,
        respondedAt: now,
      },
    });

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.pending },
    });

    await tx.bookingStatusHistory.create({
      data: {
        bookingId,
        fromStatus: booking.status,
        toStatus: BookingStatus.pending,
        changedByUserId: workerUserId,
        reason: `Worker rejected offer: ${cleanReason}`,
      },
    });

    await createNotification(
      {
        userId: booking.customerProfile.userId,
        title: 'Reassigning Professional',
        message: `We are assigning another verified professional for your booking ${booking.bookingReference} (${booking.service.name}).`,
        type: 'worker_reassignment_pending',
        metadata: { bookingId, bookingReference: booking.bookingReference },
      },
      tx
    );

    const updated = await tx.booking.findUniqueOrThrow({


      where: { id: bookingId },
      select: {
        ...bookingSummarySelect,
        statusHistories: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            changedByUserId: true,
            reason: true,
            createdAt: true,
          },
        },
      },
    });

    return { expired: false as const, detail: mapBookingToDetail(updated, { hideCustomerEmail: true }) };
  });

  if (result.expired) {
    throw new BadRequestError(
      'Assignment offer has already expired',
      'OFFER_EXPIRED'
    );
  }

  return result.detail;
}


/* ------------------------------------------------------------------ */
/* Open jobs: broadcast dispatch. Every eligible worker sees a confirmed */
/* booking at once and the first to claim it wins. The race is settled   */
/* by the booking row lock plus the one-active-assignment DB constraint. */
/* ------------------------------------------------------------------ */

const MAX_ALARM_RECIPIENTS = 50;

type WorkerForDispatch = {
  verificationStatus: WorkerVerificationStatus;
  isVerified: boolean;
  isAvailable: boolean;
  user: { status: UserStatus; deletedAt: Date | null };
};

function isWorkerDispatchEligible(w: WorkerForDispatch | null): boolean {
  return Boolean(
    w &&
      w.verificationStatus === WorkerVerificationStatus.approved &&
      w.isVerified &&
      w.isAvailable &&
      w.user.status === UserStatus.active &&
      !w.user.deletedAt
  );
}

/** Confirmed, still-unassigned, future bookings this worker is qualified and free to take. */
export async function listOpenJobsForWorker(workerProfileId: string): Promise<BookingSummaryDto[]> {
  const worker = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      user: { select: { status: true, deletedAt: true } },
      workerServices: { where: { isActive: true }, select: { serviceId: true } },
    },
  });
  if (!worker || !isWorkerDispatchEligible(worker) || worker.workerServices.length === 0) {
    return [];
  }

  const now = new Date();
  const rows = await prisma.booking.findMany({
    where: {
      status: BookingStatus.confirmed,
      scheduledStartTime: { gt: now },
      serviceId: { in: worker.workerServices.map((ws) => ws.serviceId) },
      customerProfile: { userId: { not: worker.userId } }, // never offer a worker their own booking
      assignments: {
        none: { status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] } },
      },
    },
    orderBy: { scheduledStartTime: 'asc' },
    take: 20,
    select: { ...bookingSummarySelect, service: { select: { slug: true, id: true, name: true } } },
  });

  const open: BookingSummaryDto[] = [];
  for (const row of rows) {
    const conflict = await hasWorkerBufferConflict(
      prisma as unknown as Prisma.TransactionClient,
      workerProfileId,
      row.id,
      row.scheduledStartTime,
      row.scheduledEndTime,
      getServiceBufferMinutes(row.service?.slug ?? ''),
      now
    );
    if (!conflict) open.push(mapBookingToSummary(row as unknown as BookingWithSummaryRelations));
  }
  return open;
}

/** Worker taps Accept on the alarm screen. Throws JOB_ALREADY_TAKEN if someone else was first. */
export async function claimOpenJob(
  bookingId: string,
  workerProfileId: string,
  workerUserId: string
): Promise<BookingDetailDto> {
  const taken = () =>
    new ConflictError('This job has already been taken by another professional', 'JOB_ALREADY_TAKEN');

  const result = await prisma
    .$transaction(async (tx) => {
      await lockBookingAndWorker(tx, bookingId, workerProfileId);

      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          service: { select: { id: true, name: true, slug: true } },
          customerProfile: { select: { userId: true } },
          assignments: {
            where: { status: { in: [AssignmentStatus.offered, AssignmentStatus.accepted] } },
            take: 1,
          },
        },
      });
      if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      if (booking.customerProfile.userId === workerUserId) {
        throw new ConflictError('You cannot accept your own booking', 'OWN_BOOKING_NOT_ALLOWED');
      }
      if (booking.assignments.length > 0) throw taken();
      if (booking.status === BookingStatus.cancelled) {
        throw new ConflictError('This booking was cancelled', 'JOB_NO_LONGER_AVAILABLE');
      }
      const now = new Date();
      if (booking.status !== BookingStatus.confirmed || booking.scheduledStartTime <= now) {
        throw new ConflictError('This job is no longer available', 'JOB_NO_LONGER_AVAILABLE');
      }

      const worker = await tx.workerProfile.findUnique({
        where: { id: workerProfileId },
        include: {
          user: { select: { status: true, deletedAt: true } },
          workerServices: { where: { serviceId: booking.serviceId, isActive: true } },
        },
      });
      if (!isWorkerDispatchEligible(worker)) {
        throw new ForbiddenError(
          'Worker account is not approved or available to accept bookings',
          'WORKER_NOT_ELIGIBLE'
        );
      }
      if (!worker || worker.workerServices.length === 0) {
        throw new ForbiddenError(
          'Worker does not hold the required service skill for this booking',
          'WORKER_SERVICE_MISMATCH'
        );
      }
      if (
        await hasWorkerBufferConflict(
          tx,
          workerProfileId,
          bookingId,
          booking.scheduledStartTime,
          booking.scheduledEndTime,
          getServiceBufferMinutes(booking.service.slug),
          now
        )
      ) {
        throw new ConflictError(
          'You already have a conflicting booking in this time slot',
          'WORKER_SCHEDULE_CONFLICT'
        );
      }

      await tx.bookingAssignment.create({
        data: {
          bookingId,
          workerProfileId,
          status: AssignmentStatus.accepted,
          respondedAt: now,
          expiresAt: now,
        },
      });
      await tx.booking.update({ where: { id: bookingId }, data: { status: BookingStatus.accepted } });
      await tx.bookingStatusHistory.createMany({
        data: [
          {
            bookingId,
            fromStatus: BookingStatus.confirmed,
            toStatus: BookingStatus.assigned,
            changedByUserId: workerUserId,
            reason: 'Claimed by worker from open jobs',
          },
          {
            bookingId,
            fromStatus: BookingStatus.assigned,
            toStatus: BookingStatus.accepted,
            changedByUserId: workerUserId,
            reason: 'Accepted by worker',
          },
        ],
      });
      await createNotification(
        {
          userId: booking.customerProfile.userId,
          title: 'Professional Assigned',
          message: `A professional has accepted your booking ${booking.bookingReference}.`,
          type: 'worker_assigned',
          metadata: { bookingId, bookingReference: booking.bookingReference },
        },
        tx
      );

      const updated = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: {
          ...bookingSummarySelect,
          statusHistories: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              fromStatus: true,
              toStatus: true,
              changedByUserId: true,
              reason: true,
              createdAt: true,
            },
          },
        },
      });
      return {
        customerUserId: booking.customerProfile.userId,
        detail: mapBookingToDetail(updated, { hideCustomerEmail: true }),
      };
    })
    .catch((err: unknown) => {
      // Belt and braces: the unique active-assignment index rejects a second winner.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw taken();
      throw err;
    });

  void sendPushNotification(result.customerUserId, {
    title: 'Worker Accepted Booking',
    body: `The assigned professional has accepted your booking ${result.detail.bookingReference}.`,
    data: { bookingId, bookingReference: result.detail.bookingReference },
  });
  return result.detail;
}

/** Ring every eligible, free worker for a newly confirmed booking. Never throws. */
export async function alertEligibleWorkersOfOpenJob(bookingId: string): Promise<number> {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        status: true,
        serviceId: true,
        bookingReference: true,
        scheduledStartTime: true,
        scheduledEndTime: true,
        service: { select: { name: true, slug: true } },
        customerProfile: { select: { userId: true } },
      },
    });
    if (!booking || booking.status !== BookingStatus.confirmed) return 0;

    const workers = await prisma.workerProfile.findMany({
      where: {
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        isAvailable: true,
        user: { status: UserStatus.active, deletedAt: null },
        userId: { not: booking.customerProfile.userId },
        workerServices: { some: { serviceId: booking.serviceId, isActive: true } },
      },
      select: { id: true, userId: true },
      take: MAX_ALARM_RECIPIENTS,
    });

    const now = new Date();
    let alerted = 0;
    for (const w of workers) {
      const conflict = await hasWorkerBufferConflict(
        prisma as unknown as Prisma.TransactionClient,
        w.id,
        booking.id,
        booking.scheduledStartTime,
        booking.scheduledEndTime,
        getServiceBufferMinutes(booking.service.slug),
        now
      );
      if (conflict) continue;
      await notifyUser({
        userId: w.userId,
        title: 'New job request',
        message: `${booking.service.name} - tap to accept before another professional does.`,
        type: 'new_job_alarm',
        metadata: { bookingId: booking.id, bookingReference: booking.bookingReference },
        idempotencyKey: `new_job_alarm:${booking.id}`,
        pushPayload: { alarm: true },
      });
      alerted++;
    }
    return alerted;
  } catch (err) {
    logger.warn({ err, bookingId }, 'Failed to alert workers of open job');
    return 0;
  }
}
