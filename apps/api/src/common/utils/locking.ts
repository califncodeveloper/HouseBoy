import { Prisma } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/app-error.js';

/**
 * Deterministic Row Locking Utilities for MySQL 8.0 InnoDB via Prisma
 *
 * RULES:
 * 1. findUnique() / findUniqueOrThrow() DOES NOT acquire an exclusive lock in MySQL.
 * 2. In REPEATABLE READ, a standard SELECT is a snapshot read; concurrent transactions do not block each other.
 * 3. Exclusive locks MUST be acquired via typed `SELECT ... FOR UPDATE` raw queries inside interactive transactions.
 * 4. GLOBAL LOCK ORDER HIERARCHY:
 *    Level 1: bookings
 *    Level 2: worker_profiles
 *    Level 3: payments
 *    Level 4: customer_profiles
 *    Always acquire locks in ascending level order to mathematically eliminate deadlocks.
 */

/**
 * Acquires an exclusive row-level lock on a booking row (Level 1).
 */
export async function lockBookingRow(
  tx: Prisma.TransactionClient,
  bookingId: string
): Promise<void> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM bookings WHERE id = ${bookingId} FOR UPDATE`
  );
  if (!locked || locked.length === 0) {
    throw new NotFoundError(`Booking '${bookingId}' not found for locking`);
  }
}

/**
 * Acquires an exclusive row-level lock on a worker profile row (Level 2).
 */
export async function lockWorkerProfileRow(
  tx: Prisma.TransactionClient,
  workerProfileId: string
): Promise<void> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM worker_profiles WHERE id = ${workerProfileId} FOR UPDATE`
  );
  if (!locked || locked.length === 0) {
    throw new NotFoundError(
      `WorkerProfile '${workerProfileId}' not found for locking`
    );
  }
}

/**
 * Acquires an exclusive row-level lock on a payment row (Level 3).
 */
export async function lockPaymentRow(
  tx: Prisma.TransactionClient,
  paymentId: string
): Promise<void> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM payments WHERE id = ${paymentId} FOR UPDATE`
  );
  if (!locked || locked.length === 0) {
    throw new NotFoundError(`Payment '${paymentId}' not found for locking`);
  }
}

/**
 * Acquires exclusive row-level locks on all qualified, active, approved worker_profiles
 * for a given service in deterministic ID order (Level 2).
 * Must be called BEFORE locking customer_profiles (Level 4) to preserve the lock hierarchy.
 */
export async function lockQualifiedWorkersForService(
  tx: Prisma.TransactionClient,
  serviceId: string
): Promise<string[]> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`
      SELECT wp.id
      FROM worker_profiles wp
      INNER JOIN worker_services ws ON ws.worker_profile_id = wp.id
      WHERE ws.service_id = ${serviceId}
        AND ws.is_active = 1
        AND wp.verification_status = 'approved'
        AND wp.is_verified = 1
        AND wp.is_available = 1
      ORDER BY wp.id ASC
      FOR UPDATE
    `
  );
  return Array.isArray(locked) ? locked.map((row) => row.id) : [];
}

/**
 * Acquires an exclusive row-level lock on a customer profile row (Level 4).
 */
export async function lockCustomerProfileRow(
  tx: Prisma.TransactionClient,
  customerProfileId: string
): Promise<void> {
  const locked = await tx.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`SELECT id FROM customer_profiles WHERE id = ${customerProfileId} FOR UPDATE`
  );
  if (!locked || locked.length === 0) {
    throw new NotFoundError('Customer profile not found', 'CUSTOMER_PROFILE_NOT_FOUND');
  }
}

/**
 * Atomically locks Booking and WorkerProfile in strict deterministic hierarchy order (Level 1 -> Level 2).
 * Prevents deadlocks during dispatch offer, assignment acceptance, and reassignment.
 */
export async function lockBookingAndWorker(
  tx: Prisma.TransactionClient,
  bookingId: string,
  workerProfileId: string
): Promise<void> {
  // Step 1: Lock booking first
  await lockBookingRow(tx, bookingId);
  // Step 2: Lock worker second
  await lockWorkerProfileRow(tx, workerProfileId);
}

/**
 * Authoritative Payment Ownership & Amount Verification
 * Executes inside an interactive transaction AFTER locking the booking row.
 */
export async function validateAndDerivePaymentInput(
  tx: Prisma.TransactionClient,
  bookingId: string,
  authenticatedCustomerProfileId: string,
  expectedAmount?: Prisma.Decimal | number | string
) {
  // Lock the booking row before authoritative read
  await lockBookingRow(tx, bookingId);

  // Authoritative state read from primary index record
  const booking = await tx.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      customerProfileId: true,
      status: true,
      totalAmount: true,
      currency: true,
    },
  });

  if (!booking) {
    throw new NotFoundError(`Booking '${bookingId}' not found`);
  }

  // Verify ownership
  if (booking.customerProfileId !== authenticatedCustomerProfileId) {
    throw new ForbiddenError(
      'Authenticated customer does not own this booking'
    );
  }

  // Verify lifecycle status
  if (booking.status === 'cancelled') {
    throw new BadRequestError('Cannot initiate payment for a cancelled booking');
  }

  // Verify amount if provided
  if (expectedAmount !== undefined) {
    const expected = new Prisma.Decimal(expectedAmount);
    if (!booking.totalAmount.equals(expected)) {
      throw new BadRequestError(
        `Payment amount mismatch: requested ${expected.toFixed(2)}, booking total is ${booking.totalAmount.toFixed(2)}`
      );
    }
  }

  // Derive trusted payment attributes directly from authoritative booking record
  return {
    bookingId: booking.id,
    customerProfileId: booking.customerProfileId,
    totalAmount: booking.totalAmount,
    currency: booking.currency,
  };
}

/**
 * Authoritative Review Ownership & Worker Verification
 * Executes inside an interactive transaction AFTER locking the booking row.
 */
export async function validateAndDeriveReviewInput(
  tx: Prisma.TransactionClient,
  bookingId: string,
  authenticatedCustomerProfileId: string,
  targetWorkerProfileId?: string,
  rating?: number,
  comment?: string
) {
  // Lock the booking row before authoritative read
  await lockBookingRow(tx, bookingId);

  // Authoritative state read including accepted assignment
  const booking = await tx.booking.findUnique({
    where: { id: bookingId },
    include: {
      assignments: {
        where: { status: 'accepted' },
        select: { workerProfileId: true },
      },
      review: {
        select: { id: true },
      },
    },
  });

  if (!booking) {
    throw new NotFoundError(`Booking '${bookingId}' not found`);
  }

  // 1. Completion check
  if (booking.status !== 'completed') {
    throw new BadRequestError(
      `Reviews can only be submitted for completed bookings (current status: ${booking.status})`
    );
  }

  // 2. Ownership check: Must match booking customer
  if (booking.customerProfileId !== authenticatedCustomerProfileId) {
    throw new ForbiddenError(
      'Only the customer who booked the service can submit a review'
    );
  }

  // 3. Worker check: Must match the worker who actually accepted and executed the booking
  const acceptedAssignment = booking.assignments[0];
  if (!acceptedAssignment) {
    throw new ConflictError(
      'No accepted worker assignment found for this completed booking'
    );
  }

  if (targetWorkerProfileId && acceptedAssignment.workerProfileId !== targetWorkerProfileId) {
    throw new BadRequestError(
      'Target worker does not match the worker who fulfilled this booking'
    );
  }

  // 4. Duplicate check
  if (booking.review) {
    throw new ConflictError(
      'A review has already been submitted for this booking'
    );
  }

  // 5. Rating bounds check (aligned with MySQL CHECK constraint)
  if (rating === undefined || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new BadRequestError('Rating must be an integer between 1 and 5');
  }

  return {
    bookingId: booking.id,
    customerProfileId: booking.customerProfileId,
    workerProfileId: acceptedAssignment.workerProfileId,
    rating,
    comment: comment?.trim() || null,
  };
}
