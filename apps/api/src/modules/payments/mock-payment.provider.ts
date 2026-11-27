import { randomBytes } from 'node:crypto';
import { PaymentProvider, PaymentStatus, TransactionStatus } from '@prisma/client';
import { ForbiddenError } from '../../common/errors/app-error.js';
import {
  CreateOrderParams,
  IPaymentProvider,
  OrderResult,
  PaymentProcessResult,
  ProcessPaymentParams,
} from './payment-provider.interface.js';

/**
 * MockPaymentProvider
 *
 * Implements server-side controlled simulated payments for the House Boy demo environment.
 * Guarantees:
 * 1. Zero real payment gateway calls.
 * 2. Zero financial movement or real credentials.
 * 3. Prohibited unconditionally when NODE_ENV === 'production'.
 * 4. Deterministic simulation of success, failure, and pending states.
 * 5. Distinctly tagged as 'demo_simulation' so demo records are never confused with real transactions.
 */
export class MockPaymentProvider implements IPaymentProvider {
  public readonly providerName = 'mock_provider';
  public readonly isDemo = true;

  constructor() {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenError(
        'SECURITY VIOLATION: MockPaymentProvider cannot be initialized in production environment.',
        'MOCK_PAYMENT_PROHIBITED_IN_PROD'
      );
    }
  }

  public async createOrder(params: CreateOrderParams): Promise<OrderResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenError(
        'Mock payment order creation is forbidden in production',
        'MOCK_PAYMENT_PROHIBITED_IN_PROD'
      );
    }

    const orderSuffix = randomBytes(6).toString('hex').toLowerCase();
    const providerOrderId = `demo_ord_${orderSuffix}`;

    return {
      provider: PaymentProvider.razorpay, // Reuses razorpay enum slot as mock provider target
      providerOrderId,
      amount: params.amount,
      currency: params.currency || 'INR',
      isDemo: true,
      keyId: 'demo_key_hb_simulated',
    };
  }

  public async processPayment(params: ProcessPaymentParams): Promise<PaymentProcessResult> {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenError(
        'Mock payment processing is forbidden in production',
        'MOCK_PAYMENT_PROHIBITED_IN_PROD'
      );
    }

    const outcome = params.simulatedOutcome || 'success';
    const providerOrderId = params.providerOrderId || `demo_ord_${randomBytes(6).toString('hex')}`;

    if (outcome === 'success') {
      const paySuffix = randomBytes(8).toString('hex').toLowerCase();
      const sigSuffix = randomBytes(16).toString('hex').toLowerCase();
      return {
        success: true,
        isDemo: true,
        provider: PaymentProvider.razorpay,
        providerOrderId,
        providerPaymentId: `demo_pay_${paySuffix}`,
        providerSignature: `demo_sig_${sigSuffix}`,
        status: TransactionStatus.captured,
        paymentStatus: PaymentStatus.paid,
        paidAmount: params.amount,
        paymentMethod: 'demo_simulation',
      };
    }

    if (outcome === 'failure') {
      return {
        success: false,
        isDemo: true,
        provider: PaymentProvider.razorpay,
        providerOrderId,
        status: TransactionStatus.failed,
        paymentStatus: PaymentStatus.failed,
        paidAmount: 0,
        paymentMethod: 'demo_simulation',
        errorCode: 'DEMO_PAYMENT_DECLINED',
        errorDescription:
          'Simulated payment failure: The test transaction was declined by the demo payment processor. You can safely retry.',
      };
    }

    // Pending state simulation
    return {
      success: false,
      isDemo: true,
      provider: PaymentProvider.razorpay,
      providerOrderId,
      status: TransactionStatus.initiated,
      paymentStatus: PaymentStatus.processing,
      paidAmount: 0,
      paymentMethod: 'demo_simulation',
      errorCode: 'DEMO_PAYMENT_PENDING',
      errorDescription:
        'Simulated payment pending: The transaction is currently awaiting bank settlement. Your booking remains unconfirmed until confirmed.',
    };
  }

  public verifyWebhookSignature(_payload: string, _signature: string): boolean {
    return true;
  }
}
