import { PaymentProvider, PaymentStatus, TransactionStatus } from '@prisma/client';

export type SimulatedOutcome = 'success' | 'failure' | 'pending';

export interface CreateOrderParams {
  bookingId: string;
  bookingReference: string;
  amount: number; // in INR
  currency: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  notes?: Record<string, string>;
}

export interface OrderResult {
  provider: PaymentProvider;
  providerOrderId: string;
  amount: number;
  currency: string;
  isDemo: boolean;
  keyId?: string;
}

export interface ProcessPaymentParams {
  bookingId: string;
  paymentId: string;
  amount: number;
  currency: string;
  idempotencyKey: string;
  simulatedOutcome?: SimulatedOutcome;
  providerOrderId?: string;
  providerPaymentId?: string;
  providerSignature?: string;
}

export interface PaymentProcessResult {
  success: boolean;
  isDemo: boolean;
  provider: PaymentProvider;
  providerOrderId: string;
  providerPaymentId?: string;
  providerSignature?: string;
  status: TransactionStatus;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  paymentMethod: string;
  errorCode?: string;
  errorDescription?: string;
}

export interface IPaymentProvider {
  readonly providerName: string;
  readonly isDemo: boolean;

  createOrder(params: CreateOrderParams): Promise<OrderResult>;
  processPayment(params: ProcessPaymentParams): Promise<PaymentProcessResult>;
  verifyWebhookSignature?(payload: string, signature: string): boolean;
}
