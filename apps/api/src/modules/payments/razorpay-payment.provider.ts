import { createHmac } from 'node:crypto';
import { PaymentProvider, PaymentStatus, TransactionStatus } from '@prisma/client';
import { BadRequestError } from '../../common/errors/app-error.js';
import {
  CreateOrderParams,
  IPaymentProvider,
  OrderResult,
  PaymentProcessResult,
  ProcessPaymentParams,
} from './payment-provider.interface.js';

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
}

/**
 * RazorpayPaymentProvider
 *
 * Production payment gateway provider for real financial transactions.
 * Requires genuine Razorpay API credentials.
 */
export class RazorpayPaymentProvider implements IPaymentProvider {
  public readonly providerName = 'razorpay';
  public readonly isDemo = false;

  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret?: string;

  constructor(config: RazorpayConfig) {
    if (!config.keyId || !config.keySecret) {
      throw new BadRequestError(
        'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are missing.',
        'RAZORPAY_CONFIG_ERROR'
      );
    }
    this.keyId = config.keyId;
    this.keySecret = config.keySecret;
    this.webhookSecret = config.webhookSecret;
  }

  public async createOrder(params: CreateOrderParams): Promise<OrderResult> {
    // In live production, calls Razorpay Orders API:
    // POST https://api.razorpay.com/v1/orders
    // For now, throws if called without active live gateway credentials
    if (!this.keyId.startsWith('rzp_live_') && !this.keyId.startsWith('rzp_test_')) {
      throw new BadRequestError(
        'Invalid Razorpay key ID format.',
        'RAZORPAY_INVALID_KEY'
      );
    }

    // In a live integration, Razorpay SDK or fetch is invoked here
    throw new BadRequestError(
      'Live Razorpay gateway integration is pending official gateway activation. Please use PAYMENT_MODE=mock for demo testing.',
      'GATEWAY_PENDING_ACTIVATION'
    );
  }

  public async processPayment(params: ProcessPaymentParams): Promise<PaymentProcessResult> {
    if (!params.providerOrderId || !params.providerPaymentId || !params.providerSignature) {
      throw new BadRequestError(
        'Missing Razorpay signature verification parameters.',
        'RAZORPAY_MISSING_PARAMS'
      );
    }

    // Verify cryptographic signature
    const expectedSignature = createHmac('sha256', this.keySecret)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest('hex');

    if (expectedSignature !== params.providerSignature) {
      return {
        success: false,
        isDemo: false,
        provider: PaymentProvider.razorpay,
        providerOrderId: params.providerOrderId,
        providerPaymentId: params.providerPaymentId,
        providerSignature: params.providerSignature,
        status: TransactionStatus.failed,
        paymentStatus: PaymentStatus.failed,
        paidAmount: 0,
        paymentMethod: 'razorpay_card_or_upi',
        errorCode: 'SIGNATURE_VERIFICATION_FAILED',
        errorDescription: 'Payment signature could not be verified by the cryptographic checksum.',
      };
    }

    return {
      success: true,
      isDemo: false,
      provider: PaymentProvider.razorpay,
      providerOrderId: params.providerOrderId,
      providerPaymentId: params.providerPaymentId,
      providerSignature: params.providerSignature,
      status: TransactionStatus.captured,
      paymentStatus: PaymentStatus.paid,
      paidAmount: params.amount,
      paymentMethod: 'razorpay_card_or_upi',
    };
  }

  public verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!this.webhookSecret) return false;
    const expectedSignature = createHmac('sha256', this.webhookSecret)
      .update(payload)
      .digest('hex');
    return expectedSignature === signature;
  }
}
