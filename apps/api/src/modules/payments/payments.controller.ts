import { createHmac, timingSafeEqual } from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import { env } from '../../config/env.js';
import { sendPaginatedSuccess, sendSuccess } from '../../common/utils/response.js';
import { UnauthorizedError } from '../../common/errors/app-error.js';
import { AuthenticatedRequest } from '../../common/types/index.js';
import {
  initiatePayment,
  processDemoPayment,
  verifyRazorpayPayment,
  captureRazorpayFromWebhook,
  getBookingPayment,
  getAdminPaymentTransactions,
  getAdminRevenueSummary,
} from './payments.service.js';
import {
  AdminTransactionsQueryInput,
  InitiatePaymentInput,
  ProcessDemoPaymentInput,
  VerifyRazorpayPaymentInput,
} from './payments.schema.js';

export async function getPaymentConfigHandler(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const mode = env.PAYMENT_MODE || 'mock';
    return sendSuccess(res, 'Payment configuration retrieved', {
      paymentMode: mode,
      isDemo: mode === 'mock',
      supportedSimulations: mode === 'mock' ? ['success', 'failure', 'pending'] : [],
      message:
        mode === 'mock'
          ? 'House Boy Demo Payment Environment Active. No real money or credentials required.'
          : 'Live Payment Gateway Integration Active.',
    });
  } catch (error) {
    next(error);
  }
}

export async function initiatePaymentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const dbUser = req.dbUser;
    if (!dbUser || !dbUser.customerProfile) {
      throw new UnauthorizedError('Customer authentication required to initiate payment');
    }

    const body = req.body as InitiatePaymentInput;
    const result = await initiatePayment(
      body.bookingId,
      dbUser.customerProfile.id,
      dbUser.id
    );

    return sendSuccess(res, 'Payment order initiated successfully', result, 201);
  } catch (error) {
    next(error);
  }
}

export async function verifyRazorpayPaymentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const dbUser = req.dbUser;
    if (!dbUser || !dbUser.customerProfile) {
      throw new UnauthorizedError('Customer authentication required to verify a payment');
    }

    const result = await verifyRazorpayPayment(
      req.body as VerifyRazorpayPaymentInput,
      dbUser.customerProfile.id,
      dbUser.id
    );

    if (result.success) {
      return sendSuccess(res, 'Payment verified. Booking confirmed!', result, 200);
    }
    return res.status(402).json({
      success: false,
      message: result.errorDescription || 'Payment could not be verified.',
      data: result,
      error: {
        code: result.errorCode || 'PAYMENT_VERIFICATION_FAILED',
        message: result.errorDescription || 'Payment could not be verified.',
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function processDemoPaymentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const dbUser = req.dbUser;
    if (!dbUser || !dbUser.customerProfile) {
      throw new UnauthorizedError('Customer authentication required to process demo payment');
    }

    const body = req.body as ProcessDemoPaymentInput;
    const result = await processDemoPayment(body, dbUser.customerProfile.id, dbUser.id);

    if (result.success) {
      return sendSuccess(res, 'Demo payment successful. Booking confirmed!', result, 200);
    } else {
      return res.status(402).json({
        success: false,
        message: result.errorDescription || 'Demo payment was not completed.',
        data: result,
        error: {
          code: result.errorCode || 'DEMO_PAYMENT_FAILED',
          message: result.errorDescription || 'Demo payment was not completed.',
        },
      });
    }
  } catch (error) {
    next(error);
  }
}

export async function getBookingPaymentHandler(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const dbUser = req.dbUser;
    if (!dbUser) {
      throw new UnauthorizedError('Authentication required');
    }

    const isAdmin = dbUser.userRoles?.some((r) => r.role === 'admin') ?? false;
    const result = await getBookingPayment(
      req.params.bookingId,
      dbUser.customerProfile?.id ?? undefined,
      isAdmin
    );

    return sendSuccess(res, 'Payment details retrieved', result);
  } catch (error) {
    next(error);
  }
}

export async function getAdminPaymentTransactionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const query = req.query as unknown as AdminTransactionsQueryInput;
    const result = await getAdminPaymentTransactions(query);
    return sendPaginatedSuccess(
      res,
      'Transactions retrieved successfully',
      result.items,
      result.pagination
    );
  } catch (error) {
    next(error);
  }
}

export async function getAdminRevenueSummaryHandler(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const result = await getAdminRevenueSummary();
    return sendSuccess(res, 'Revenue and demo volume summary retrieved', result);
  } catch (error) {
    next(error);
  }
}

const WEBHOOK_EVENTS = new Set(['payment.captured', 'order.paid']);

/** Public endpoint: trust comes only from the HMAC of the raw body, keyed by the webhook secret. */
export async function razorpayWebhookHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
  const secret = env.RAZORPAY_WEBHOOK_SECRET;
  const signature = req.header('x-razorpay-signature');
  const raw = req.body as Buffer;
  if (!secret || !Buffer.isBuffer(raw)) {
    res.status(503).json({ success: false });
    return;
  }
  const expected = createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature ?? '');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(400).json({ success: false });
    return;
  }

  const body = JSON.parse(raw.toString('utf8')) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; method?: string; status?: string } } };
  };
  const payment = body.payload?.payment?.entity;
  if (WEBHOOK_EVENTS.has(body.event ?? '') && payment?.id && payment.order_id && typeof payment.amount === 'number') {
    await captureRazorpayFromWebhook({
      orderId: payment.order_id,
      paymentId: payment.id,
      amountMinor: payment.amount,
      method: payment.method,
    });
  }
  // Always 200 for valid signatures so Razorpay stops retrying events we do not act on.
  res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}
