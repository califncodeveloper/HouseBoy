import {
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  Prisma,
  TransactionStatus,
  UserStatus,
} from '@prisma/client';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { lockBookingRow } from '../../common/utils/locking.js';
import { createNotification, sendPushNotification } from '../notifications/notifications.service.js';
import { alertEligibleWorkersOfOpenJob } from '../bookings/bookings.service.js';
import {
  findSchedulableWorkersForService,
} from '../bookings/bookings.service.js';
import {
  getServiceBufferMinutes,
  isWorkerAvailableForSlot,
} from '../bookings/scheduling.utils.js';
import { getPaymentProvider } from './payment-provider.factory.js';
import {
  AdminTransactionsQueryInput,
  ProcessDemoPaymentInput,
  VerifyRazorpayPaymentInput,
} from './payments.schema.js';

export interface InitiatePaymentResult {
  paymentId: string;
  bookingId: string;
  bookingReference: string;
  amount: number;
  currency: string;
  isDemo: boolean;
  paymentMode: string;
  providerOrderId: string;
  keyId?: string;
  status: PaymentStatus;
}

export interface ProcessPaymentResponse {
  success: boolean;
  isDemo: boolean;
  bookingId: string;
  bookingReference: string;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  transactionStatus: TransactionStatus;
  transactionId: string;
  providerPaymentId?: string;
  providerOrderId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  errorCode?: string;
  errorDescription?: string;
  confirmedAt?: string;
}

type BookingForAvailability = {
  serviceId: string;
  scheduledDate: Date;
  scheduledStartTime: Date;
  scheduledEndTime: Date;
  service: { slug?: string | null };
};

/** A booking is only worth charging for if a qualified, free worker exists for its slot. */
async function assertWorkerAvailableForBooking(
  db: Prisma.TransactionClient,
  booking: BookingForAvailability,
  now: Date
): Promise<void> {
  if (typeof db.workerProfile?.findMany !== 'function') return;
  const bufferMinutes = getServiceBufferMinutes(booking.service.slug ?? '');
  const schedulableWorkers = await findSchedulableWorkersForService(
    booking.serviceId,
    booking.scheduledDate,
    booking.scheduledDate,
    booking.scheduledStartTime,
    new Date(booking.scheduledEndTime.getTime() + bufferMinutes * 60_000),
    db
  );

  const hasWorker = schedulableWorkers.some((w) =>
    isWorkerAvailableForSlot(
      w,
      booking.serviceId,
      booking.scheduledDate.toISOString().slice(0, 10),
      booking.scheduledStartTime,
      booking.scheduledEndTime,
      bufferMinutes,
      now
    )
  );

  if (!hasWorker) {
    throw new ConflictError(
      'No qualified worker is available for the selected date and time slot. Please reschedule before confirming payment.',
      'NO_WORKER_AVAILABLE'
    );
  }
}

/** After a payment commits: tell the customer, then ring every eligible worker (first to accept wins). */
async function dispatchBookingConfirmed(
  info: { bookingId: string; bookingReference: string; userId: string },
  isDemo: boolean
): Promise<void> {
  const suffix = isDemo ? ' (Demo)' : '';
  try {
    await createNotification({
      userId: info.userId,
      title: `Booking Confirmed${suffix}`,
      message: `Your booking #${info.bookingReference} has been successfully paid and confirmed${isDemo ? ' in demo mode' : ''}.`,
      type: 'booking_confirmed',
      metadata: { bookingId: info.bookingId, bookingReference: info.bookingReference, isDemo },
    });
    await sendPushNotification(info.userId, {
      title: `Booking Confirmed${suffix}`,
      body: `Your booking #${info.bookingReference} is confirmed. A verified professional will be assigned.`,
      data: { bookingId: info.bookingId, bookingReference: info.bookingReference },
    });
  } catch (err) {
    console.warn('[PaymentsService] Error sending post-commit notification:', err);
  }
  void alertEligibleWorkersOfOpenJob(info.bookingId);
}

/**
 * Initiates an online payment order for a booking.
 * Idempotently returns existing order or generates a new provider order.
 */
export async function initiatePayment(
  bookingId: string,
  customerProfileId: string,
  _userId: string
): Promise<InitiatePaymentResult> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      service: true,
      customerProfile: {
        include: { user: true },
      },
      payment: true,
    },
  });

  if (!booking) {
    throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
  }

  if (booking.customerProfileId !== customerProfileId) {
    throw new ForbiddenError(
      'You do not have permission to pay for this booking',
      'FORBIDDEN_BOOKING_ACCESS'
    );
  }

  if (booking.status === BookingStatus.cancelled) {
    throw new BadRequestError('Cannot pay for a cancelled booking', 'BOOKING_CANCELLED');
  }

  // Ensure a Payment record exists for this booking
  let payment = booking.payment;
  if (!payment) {
    payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        customerProfileId,
        totalAmount: booking.totalAmount,
        paidAmount: 0,
        currency: booking.currency,
        status: PaymentStatus.pending,
      },
    });
  }

  if (booking.status === BookingStatus.confirmed && payment.status === PaymentStatus.paid) {
    throw new ConflictError('This booking is already paid', 'ALREADY_PAID');
  }

  const provider = getPaymentProvider();
  const result = (providerOrderId: string, keyId?: string): InitiatePaymentResult => ({
    paymentId: payment.id,
    bookingId: booking.id,
    bookingReference: booking.bookingReference,
    amount: Number(booking.totalAmount),
    currency: booking.currency,
    isDemo: provider.isDemo,
    paymentMode: env.PAYMENT_MODE || 'mock',
    providerOrderId,
    keyId,
    status: payment.status,
  });

  if (!provider.isDemo) {
    // Never take money for a slot nobody can serve.
    await assertWorkerAvailableForBooking(prisma as unknown as Prisma.TransactionClient, booking, new Date());

    // A retry reuses the open order instead of piling up new ones.
    const open = await prisma.paymentTransaction.findFirst({
      where: {
        paymentId: payment.id,
        provider: PaymentProvider.razorpay,
        status: TransactionStatus.initiated,
        amount: booking.totalAmount,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (open?.providerOrderId) return result(open.providerOrderId, env.RAZORPAY_KEY_ID);
  }

  const order = await provider.createOrder({
    bookingId: booking.id,
    bookingReference: booking.bookingReference,
    amount: Number(booking.totalAmount),
    currency: booking.currency,
    customerName: booking.customerProfile.user.fullName,
    customerEmail: booking.customerProfile.user.email,
    customerPhone: booking.customerProfile.user.phone ?? undefined,
  });

  if (!provider.isDemo) {
    // The order is bound to this booking here, so a later payment proof can only settle this booking.
    await prisma.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        idempotencyKey: `order:${order.providerOrderId}`,
        provider: PaymentProvider.razorpay,
        providerOrderId: order.providerOrderId,
        amount: booking.totalAmount,
        currency: booking.currency,
        status: TransactionStatus.initiated,
      },
    });
  }

  return result(order.providerOrderId, order.keyId);
}

/**
 * Processes a demo simulated payment transaction with full atomic sequencing:
 * 1. Validates environment (strictly rejects when NODE_ENV=production or PAYMENT_MODE!=mock).
 * 2. Concurrency lock on booking row.
 * 3. Validates customer ownership and booking state.
 * 4. Re-validates worker availability for the booking slot.
 * 5. Idempotent check on idempotencyKey.
 * 6. Invokes MockPaymentProvider.
 * 7. Records PaymentTransaction.
 * 8. Updates Payment record status.
 * 9. If payment succeeded: confirms booking and records BookingStatusHistory.
 * 10. Dispatches notifications after transaction commit.
 */
export async function processDemoPayment(
  input: ProcessDemoPaymentInput,
  customerProfileId: string,
  userId: string
): Promise<ProcessPaymentResponse> {
  // 1. Strict Server-Side Environment Protection
  if (process.env.NODE_ENV === 'production' || env.NODE_ENV === 'production') {
    throw new ForbiddenError(
      'SECURITY EXCEPTION: Demo/mock payment processing is prohibited in production environment.',
      'MOCK_PAYMENT_PROHIBITED_IN_PROD'
    );
  }

  if (process.env.PAYMENT_MODE !== 'mock' && env.PAYMENT_MODE !== 'mock') {
    throw new ForbiddenError(
      'Mock payment mode is not enabled on this server.',
      'MOCK_PAYMENT_DISABLED'
    );
  }

  const now = new Date();
  const notificationHolder: {
    current: { bookingId: string; bookingReference: string; userId: string } | null;
  } = { current: null };

  const response = await prisma.$transaction(async (tx) => {
    // 2. Concurrency lock on booking row
    await lockBookingRow(tx, input.bookingId);

    // 3. Validate booking & ownership
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
      include: {
        service: true,
        payment: true,
      },
    });

    if (!booking) {
      throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    }

    if (booking.customerProfileId !== customerProfileId) {
      throw new ForbiddenError(
        'You do not have permission to pay for this booking',
        'FORBIDDEN_BOOKING_ACCESS'
      );
    }

    if (booking.status === BookingStatus.cancelled) {
      throw new BadRequestError('Cannot pay for a cancelled booking', 'BOOKING_CANCELLED');
    }

    // 4. Check for duplicate idempotent execution
    const existingTx = await tx.paymentTransaction.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { payment: true },
    });

    if (existingTx) {
      const isPaid = existingTx.status === TransactionStatus.captured;
      return {
        success: isPaid,
        isDemo: true,
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        paymentStatus: existingTx.payment.status,
        transactionStatus: existingTx.status,
        transactionId: existingTx.id,
        providerPaymentId: existingTx.providerPaymentId ?? undefined,
        providerOrderId: existingTx.providerOrderId ?? '',
        amount: Number(existingTx.amount),
        currency: existingTx.currency,
        paymentMethod: existingTx.paymentMethod ?? 'demo_simulation',
        errorCode: existingTx.errorCode ?? undefined,
        errorDescription: existingTx.errorDescription ?? undefined,
        confirmedAt: isPaid ? booking.updatedAt.toISOString() : undefined,
      };
    }

    // If booking is already confirmed and paid, safely return confirmation
    if (
      booking.status === BookingStatus.confirmed &&
      booking.payment?.status === PaymentStatus.paid
    ) {
      return {
        success: true,
        isDemo: true,
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        bookingStatus: booking.status,
        paymentStatus: booking.payment.status,
        transactionStatus: TransactionStatus.captured,
        transactionId: 'already_confirmed',
        providerPaymentId: 'existing_payment',
        providerOrderId: 'existing_order',
        amount: Number(booking.totalAmount),
        currency: booking.currency,
        paymentMethod: 'demo_simulation',
        confirmedAt: booking.updatedAt.toISOString(),
      };
    }

    // 5. Ensure Payment record exists
    let payment = booking.payment;
    if (!payment) {
      payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          customerProfileId,
          totalAmount: booking.totalAmount,
          paidAmount: 0,
          currency: booking.currency,
          status: PaymentStatus.pending,
        },
      });
    }

    // 6. Validate worker qualification and availability (Requirement 5)
    await assertWorkerAvailableForBooking(tx, booking, now);

    // 7. Invoke Payment Provider Abstraction
    const provider = getPaymentProvider();
    const result = await provider.processPayment({
      bookingId: booking.id,
      paymentId: payment.id,
      amount: Number(booking.totalAmount),
      currency: booking.currency,
      idempotencyKey: input.idempotencyKey,
      simulatedOutcome: input.simulatedOutcome,
    });

    // 8. Save PaymentTransaction record
    const paymentTransaction = await tx.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        idempotencyKey: input.idempotencyKey,
        provider: result.provider,
        providerOrderId: result.providerOrderId,
        providerPaymentId: result.providerPaymentId ?? null,
        providerSignature: result.providerSignature ?? null,
        amount: booking.totalAmount,
        currency: booking.currency,
        status: result.status,
        paymentMethod: result.paymentMethod,
        errorCode: result.errorCode ?? null,
        errorDescription: result.errorDescription ?? null,
      },
    });

    // 9. Update Payment Record
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: result.paymentStatus,
        paidAmount: result.paymentStatus === PaymentStatus.paid ? booking.totalAmount : 0,
      },
    });

    // 10. Update Booking & History ONLY on successful payment
    let finalBookingStatus = booking.status;
    if (result.paymentStatus === PaymentStatus.paid) {
      finalBookingStatus = BookingStatus.confirmed;

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.confirmed,
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.confirmed,
          changedByUserId: userId,
          reason: 'Booking confirmed via demo online payment simulation',
        },
      });

      // Prepare notification to dispatch after commit
      notificationHolder.current = {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        userId,
      };
    }

    return {
      success: result.success,
      isDemo: true,
      bookingId: booking.id,
      bookingReference: booking.bookingReference,
      bookingStatus: finalBookingStatus,
      paymentStatus: result.paymentStatus,
      transactionStatus: result.status,
      transactionId: paymentTransaction.id,
      providerPaymentId: result.providerPaymentId,
      providerOrderId: result.providerOrderId,
      amount: Number(booking.totalAmount),
      currency: booking.currency,
      paymentMethod: result.paymentMethod,
      errorCode: result.errorCode,
      errorDescription: result.errorDescription,
      confirmedAt:
        result.paymentStatus === PaymentStatus.paid ? new Date().toISOString() : undefined,
    };
  });

  // 11. Dispatch notifications AFTER transaction commits (Requirement 11)
  if (notificationHolder.current) {
    await dispatchBookingConfirmed(notificationHolder.current, true);
  }

  return response;
}

/**
 * Settles a booking from a Razorpay checkout result.
 * The signature proves Razorpay issued this (order, payment) pair; the stored order proves
 * the order was created for this booking and amount. Repeating the call is safe.
 */
export async function verifyRazorpayPayment(
  input: VerifyRazorpayPaymentInput,
  customerProfileId: string,
  userId: string
): Promise<ProcessPaymentResponse> {
  const provider = getPaymentProvider();
  if (provider.isDemo) {
    throw new BadRequestError('Online payments are not enabled on this server.', 'PAYMENT_MODE_NOT_RAZORPAY');
  }

  const confirmation: { current: { bookingId: string; bookingReference: string; userId: string } | null } = {
    current: null,
  };

  const response = await prisma.$transaction(async (tx) => {
    await lockBookingRow(tx, input.bookingId);

    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
      include: { payment: true },
    });
    if (!booking) throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
    if (booking.customerProfileId !== customerProfileId) {
      throw new ForbiddenError('You do not have permission to pay for this booking', 'FORBIDDEN_BOOKING_ACCESS');
    }
    if (!booking.payment) {
      throw new BadRequestError('No payment was started for this booking', 'PAYMENT_NOT_INITIATED');
    }

    const order = await tx.paymentTransaction.findFirst({
      where: {
        paymentId: booking.payment.id,
        provider: PaymentProvider.razorpay,
        providerOrderId: input.razorpayOrderId,
      },
    });
    if (!order) throw new BadRequestError('This payment does not belong to the booking', 'ORDER_MISMATCH');

    const base = {
      isDemo: false,
      bookingId: booking.id,
      bookingReference: booking.bookingReference,
      transactionId: order.id,
      providerOrderId: input.razorpayOrderId,
      amount: Number(booking.totalAmount),
      currency: booking.currency,
    };

    if (order.status === TransactionStatus.captured) {
      return {
        ...base,
        success: true,
        bookingStatus: booking.status,
        paymentStatus: booking.payment.status,
        transactionStatus: order.status,
        providerPaymentId: order.providerPaymentId ?? undefined,
        paymentMethod: order.paymentMethod ?? 'razorpay',
        confirmedAt: booking.updatedAt.toISOString(),
      };
    }

    const result = await provider.processPayment({
      bookingId: booking.id,
      paymentId: booking.payment.id,
      amount: Number(booking.totalAmount),
      currency: booking.currency,
      idempotencyKey: order.idempotencyKey,
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
      providerSignature: input.razorpaySignature,
    });

    if (!result.success) {
      await tx.paymentTransaction.update({
        where: { id: order.id },
        data: {
          status: TransactionStatus.failed,
          errorCode: result.errorCode ?? null,
          errorDescription: result.errorDescription ?? null,
        },
      });
      return {
        ...base,
        success: false,
        bookingStatus: booking.status,
        paymentStatus: booking.payment.status,
        transactionStatus: TransactionStatus.failed,
        paymentMethod: result.paymentMethod,
        errorCode: result.errorCode,
        errorDescription: result.errorDescription,
      };
    }

    await tx.paymentTransaction.update({
      where: { id: order.id },
      data: {
        status: TransactionStatus.captured,
        providerPaymentId: input.razorpayPaymentId,
        providerSignature: input.razorpaySignature,
        paymentMethod: result.paymentMethod,
        errorCode: null,
        errorDescription: null,
      },
    });
    await tx.payment.update({
      where: { id: booking.payment.id },
      data: { status: PaymentStatus.paid, paidAmount: booking.totalAmount },
    });

    let finalStatus = booking.status;
    if (booking.status === BookingStatus.pending) {
      finalStatus = BookingStatus.confirmed;
      await tx.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.confirmed } });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.confirmed,
          changedByUserId: userId,
          reason: 'Booking confirmed via Razorpay online payment',
        },
      });
      confirmation.current = { bookingId: booking.id, bookingReference: booking.bookingReference, userId };
    }

    return {
      ...base,
      success: true,
      bookingStatus: finalStatus,
      paymentStatus: PaymentStatus.paid,
      transactionStatus: TransactionStatus.captured,
      providerPaymentId: input.razorpayPaymentId,
      paymentMethod: result.paymentMethod,
      confirmedAt: new Date().toISOString(),
    };
  });

  if (confirmation.current) await dispatchBookingConfirmed(confirmation.current, false);
  return response;
}

/**
 * Razorpay webhook (payment.captured / order.paid): confirms a booking whose customer paid
 * but never came back to the app. Safe to receive repeatedly and alongside the in-app verify.
 */
export async function captureRazorpayFromWebhook(event: {
  orderId: string;
  paymentId: string;
  amountMinor: number;
  method?: string;
}): Promise<'confirmed' | 'already_done' | 'unknown_order' | 'amount_mismatch'> {
  const confirmation: { current: { bookingId: string; bookingReference: string; userId: string } | null } = {
    current: null,
  };

  const outcome = await prisma.$transaction(async (tx) => {
    const order = await tx.paymentTransaction.findFirst({
      where: { provider: PaymentProvider.razorpay, providerOrderId: event.orderId },
      include: { payment: true },
    });
    if (!order) return 'unknown_order' as const;

    await lockBookingRow(tx, order.payment.bookingId);
    const fresh = await tx.paymentTransaction.findUnique({ where: { id: order.id } });
    if (!fresh || fresh.status === TransactionStatus.captured) return 'already_done' as const;

    const booking = await tx.booking.findUnique({
      where: { id: order.payment.bookingId },
      include: { customerProfile: { select: { userId: true } } },
    });
    if (!booking) return 'unknown_order' as const;
    if (Math.round(Number(booking.totalAmount) * 100) !== event.amountMinor) return 'amount_mismatch' as const;

    await tx.paymentTransaction.update({
      where: { id: order.id },
      data: {
        status: TransactionStatus.captured,
        providerPaymentId: event.paymentId,
        paymentMethod: event.method ? `razorpay_${event.method}` : 'razorpay',
        errorCode: null,
        errorDescription: null,
      },
    });
    await tx.payment.update({
      where: { id: order.payment.id },
      data: { status: PaymentStatus.paid, paidAmount: booking.totalAmount },
    });
    if (booking.status === BookingStatus.pending) {
      await tx.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.confirmed } });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: BookingStatus.confirmed,
          changedByUserId: booking.customerProfile.userId,
          reason: 'Booking confirmed via Razorpay webhook',
        },
      });
      confirmation.current = {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        userId: booking.customerProfile.userId,
      };
    }
    return 'confirmed' as const;
  });

  if (confirmation.current) await dispatchBookingConfirmed(confirmation.current, false);
  return outcome;
}

/**
 * Retrieves payment and transaction details for a booking.
 */
export async function getBookingPayment(
  bookingId: string,
  customerProfileId?: string,
  isAdmin = false
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      bookingReference: true,
      customerProfileId: true,
      status: true,
      totalAmount: true,
      currency: true,
      payment: {
        include: {
          transactions: {
            orderBy: { createdAt: 'desc' },
          },
        },
      },
    },
  });

  if (!booking) {
    throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
  }

  if (!isAdmin && customerProfileId && booking.customerProfileId !== customerProfileId) {
    throw new ForbiddenError(
      'You do not have access to view this payment',
      'FORBIDDEN_PAYMENT_ACCESS'
    );
  }

  const payment = booking.payment;
  const isDemo = payment?.transactions.some((t) => t.paymentMethod === 'demo_simulation') ?? true;

  return {
    bookingId: booking.id,
    bookingReference: booking.bookingReference,
    bookingStatus: booking.status,
    totalAmount: Number(booking.totalAmount),
    currency: booking.currency,
    isDemo,
    payment: payment
      ? {
          id: payment.id,
          status: payment.status,
          paidAmount: Number(payment.paidAmount),
          refundedAmount: Number(payment.refundedAmount),
          currency: payment.currency,
          transactions: payment.transactions.map((t) => ({
            id: t.id,
            idempotencyKey: t.idempotencyKey,
            provider: t.provider,
            providerOrderId: t.providerOrderId,
            providerPaymentId: t.providerPaymentId,
            amount: Number(t.amount),
            currency: t.currency,
            status: t.status,
            paymentMethod: t.paymentMethod,
            isDemo: t.paymentMethod === 'demo_simulation',
            errorCode: t.errorCode,
            errorDescription: t.errorDescription,
            createdAt: t.createdAt.toISOString(),
          })),
        }
      : null,
  };
}

/**
 * Admin view of payment transactions with clean separation of demo vs real transactions.
 */
export async function getAdminPaymentTransactions(query: AdminTransactionsQueryInput) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.PaymentTransactionWhereInput = {};

  if (query.type === 'demo') {
    where.paymentMethod = 'demo_simulation';
  } else if (query.type === 'real') {
    where.NOT = { paymentMethod: 'demo_simulation' };
  }

  if (query.status && query.status !== 'all') {
    where.status = query.status as TransactionStatus;
  }

  const [totalItems, transactions] = await Promise.all([
    prisma.paymentTransaction.count({ where }),
    prisma.paymentTransaction.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        payment: {
          include: {
            booking: {
              select: {
                id: true,
                bookingReference: true,
                status: true,
                customerProfile: {
                  select: {
                    user: { select: { fullName: true, email: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    items: transactions.map((t) => ({
      id: t.id,
      paymentId: t.paymentId,
      bookingId: t.payment.booking.id,
      bookingReference: t.payment.booking.bookingReference,
      customerName: t.payment.booking.customerProfile.user.fullName,
      customerEmail: t.payment.booking.customerProfile.user.email,
      provider: t.provider,
      providerOrderId: t.providerOrderId,
      providerPaymentId: t.providerPaymentId,
      amount: Number(t.amount),
      currency: t.currency,
      status: t.status,
      paymentMethod: t.paymentMethod,
      isDemo: t.paymentMethod === 'demo_simulation',
      errorCode: t.errorCode,
      errorDescription: t.errorDescription,
      createdAt: t.createdAt.toISOString(),
    })),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit) || 1,
      hasNextPage: page * limit < totalItems,
      hasPrevPage: page > 1,
    },
  };
}

/**
 * Admin revenue summary that STRICTLY separates demo payments from real revenue.
 */
export async function getAdminRevenueSummary() {
  const [realTransactions, demoTransactions] = await Promise.all([
    // Real captured transactions (excludes demo_simulation)
    prisma.paymentTransaction.aggregate({
      where: {
        status: TransactionStatus.captured,
        NOT: { paymentMethod: 'demo_simulation' },
      },
      _sum: { amount: true },
      _count: true,
    }),
    // Demo captured transactions
    prisma.paymentTransaction.aggregate({
      where: {
        status: TransactionStatus.captured,
        paymentMethod: 'demo_simulation',
      },
      _sum: { amount: true },
      _count: true,
    }),
  ]);

  const [totalPayments, demoFailedCount, demoPendingCount] = await Promise.all([
    prisma.payment.count(),
    prisma.paymentTransaction.count({
      where: { paymentMethod: 'demo_simulation', status: TransactionStatus.failed },
    }),
    prisma.paymentTransaction.count({
      where: { paymentMethod: 'demo_simulation', status: TransactionStatus.initiated },
    }),
  ]);

  return {
    realRevenue: {
      totalAmount: Number(realTransactions._sum.amount ?? 0),
      currency: 'INR',
      transactionCount: realTransactions._count,
      label: 'Actual Financial Revenue (Excludes Demo Transactions)',
    },
    demoVolume: {
      totalAmount: Number(demoTransactions._sum.amount ?? 0),
      currency: 'INR',
      successfulCount: demoTransactions._count,
      failedCount: demoFailedCount,
      pendingCount: demoPendingCount,
      label: 'Simulated Demo Volume (Non-Financial Testing)',
    },
    totalPaymentRecords: totalPayments,
    paymentMode: env.PAYMENT_MODE || 'mock',
  };
}
