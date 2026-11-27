import { BookingStatus } from '@prisma/client';
import { BadRequestError } from '../../common/errors/app-error.js';

/**
 * Valid booking status transitions enforced by the backend.
 */
export const VALID_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.pending]: [
    BookingStatus.confirmed,
    BookingStatus.assigned,
    BookingStatus.cancelled,
  ],
  [BookingStatus.confirmed]: [BookingStatus.assigned, BookingStatus.cancelled],
  [BookingStatus.assigned]: [
    BookingStatus.accepted,
    BookingStatus.pending, // Reverted for reassignment after worker rejection or offer expiry
    BookingStatus.confirmed, // Unassigned / reverted to confirmed
    BookingStatus.cancelled,
  ],
  [BookingStatus.accepted]: [BookingStatus.in_progress, BookingStatus.cancelled],
  [BookingStatus.in_progress]: [BookingStatus.completed, BookingStatus.cancelled],
  [BookingStatus.completed]: [],
  [BookingStatus.cancelled]: [],
};

export const CUSTOMER_CANCELLABLE_STATUSES: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.pending,
  BookingStatus.confirmed,
  BookingStatus.assigned,
  BookingStatus.accepted,
]);

export const CUSTOMER_RESCHEDULABLE_STATUSES: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.pending,
  BookingStatus.confirmed,
  BookingStatus.assigned,
  BookingStatus.accepted,
]);

export const UPCOMING_BOOKING_STATUSES: BookingStatus[] = [
  BookingStatus.pending,
  BookingStatus.confirmed,
  BookingStatus.assigned,
  BookingStatus.accepted,
  BookingStatus.in_progress,
];

export const WORKER_ALLOWED_TRANSITIONS: Partial<Record<BookingStatus, BookingStatus[]>> = {
  [BookingStatus.assigned]: [BookingStatus.accepted],
  [BookingStatus.accepted]: [BookingStatus.in_progress],
  [BookingStatus.in_progress]: [BookingStatus.completed],
};

export function canCustomerCancel(status: BookingStatus): boolean {
  return CUSTOMER_CANCELLABLE_STATUSES.has(status);
}

export function canCustomerReschedule(status: BookingStatus): boolean {
  return CUSTOMER_RESCHEDULABLE_STATUSES.has(status);
}

export function assertValidBookingTransition(
  fromStatus: BookingStatus,
  toStatus: BookingStatus
): void {
  if (fromStatus === toStatus) {
    throw new BadRequestError(
      `Booking is already in '${toStatus}' status`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const allowed = VALID_BOOKING_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new BadRequestError(
      `Invalid booking status transition from '${fromStatus}' to '${toStatus}'`,
      'INVALID_STATUS_TRANSITION'
    );
  }
}

export function assertWorkerAllowedTransition(
  fromStatus: BookingStatus,
  toStatus: BookingStatus
): void {
  assertValidBookingTransition(fromStatus, toStatus);
  const allowed = WORKER_ALLOWED_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new BadRequestError(
      `Workers cannot transition a booking from '${fromStatus}' to '${toStatus}'`,
      'FORBIDDEN_STATUS_TRANSITION'
    );
  }
}
