import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { PaymentProvider, PaymentStatus, TransactionStatus } from '@prisma/client';
import { MockPaymentProvider } from '../../src/modules/payments/mock-payment.provider.js';
import { getPaymentProvider } from '../../src/modules/payments/payment-provider.factory.js';
import {
  demoPricingItems,
  seedDemoPricing,
} from '../../src/modules/payments/demo-pricing.data.js';

describe('Demo Payment and Pricing Unit Tests', () => {
  const originalEnv = process.env.NODE_ENV;
  const originalPaymentMode = process.env.PAYMENT_MODE;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.PAYMENT_MODE = 'mock';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    process.env.PAYMENT_MODE = originalPaymentMode;
  });

  describe('MockPaymentProvider', () => {
    it('generates simulated order successfully in non-production mode', async () => {
      const provider = new MockPaymentProvider();
      expect(provider.isDemo).toBe(true);

      const order = await provider.createOrder({
        bookingId: 'test-booking-id',
        bookingReference: 'HB-20261127-TEST01',
        amount: 499.0,
        currency: 'INR',
      });

      expect(order.isDemo).toBe(true);
      expect(order.provider).toBe(PaymentProvider.razorpay);
      expect(order.providerOrderId).toMatch(/^demo_ord_/);
      expect(order.amount).toBe(499.0);
    });

    it('simulates successful payment with captured status and demo IDs', async () => {
      const provider = new MockPaymentProvider();

      const result = await provider.processPayment({
        bookingId: 'test-booking-id',
        paymentId: 'test-payment-id',
        amount: 499.0,
        currency: 'INR',
        idempotencyKey: 'test_idempotency_key_1',
        simulatedOutcome: 'success',
      });

      expect(result.success).toBe(true);
      expect(result.isDemo).toBe(true);
      expect(result.status).toBe(TransactionStatus.captured);
      expect(result.paymentStatus).toBe(PaymentStatus.paid);
      expect(result.paidAmount).toBe(499.0);
      expect(result.providerPaymentId).toMatch(/^demo_pay_/);
      expect(result.providerSignature).toMatch(/^demo_sig_/);
      expect(result.paymentMethod).toBe('demo_simulation');
      expect(result.errorCode).toBeUndefined();
    });

    it('simulates failed payment without throwing unhandled crash, returning failure details', async () => {
      const provider = new MockPaymentProvider();

      const result = await provider.processPayment({
        bookingId: 'test-booking-id',
        paymentId: 'test-payment-id',
        amount: 499.0,
        currency: 'INR',
        idempotencyKey: 'test_idempotency_key_2',
        simulatedOutcome: 'failure',
      });

      expect(result.success).toBe(false);
      expect(result.isDemo).toBe(true);
      expect(result.status).toBe(TransactionStatus.failed);
      expect(result.paymentStatus).toBe(PaymentStatus.failed);
      expect(result.paidAmount).toBe(0);
      expect(result.errorCode).toBe('DEMO_PAYMENT_DECLINED');
      expect(result.errorDescription).toContain('Simulated payment failure');
    });

    it('simulates pending payment returning initiated transaction status', async () => {
      const provider = new MockPaymentProvider();

      const result = await provider.processPayment({
        bookingId: 'test-booking-id',
        paymentId: 'test-payment-id',
        amount: 499.0,
        currency: 'INR',
        idempotencyKey: 'test_idempotency_key_3',
        simulatedOutcome: 'pending',
      });

      expect(result.success).toBe(false);
      expect(result.isDemo).toBe(true);
      expect(result.status).toBe(TransactionStatus.initiated);
      expect(result.paymentStatus).toBe(PaymentStatus.processing);
      expect(result.paidAmount).toBe(0);
      expect(result.errorCode).toBe('DEMO_PAYMENT_PENDING');
    });

    it('strictly forbids initialization in production mode', () => {
      process.env.NODE_ENV = 'production';
      expect(() => new MockPaymentProvider()).toThrow(/production environment/i);
    });
  });

  describe('Demo Pricing Configuration', () => {
    it('contains pricing for all 20 MVP services with valid positive rates', () => {
      expect(demoPricingItems.length).toBe(20);

      for (const item of demoPricingItems) {
        expect(item.id).toMatch(/^d3300000-0000-4000-8000-/);
        expect(item.basePrice).toBeGreaterThan(0);
        expect(item.currency).toBe('INR');
        expect(item.taxRatePercent).toBe(18.0);
        expect(item.isActive).toBe(true);
        expect(item.serviceSlug).toBeTruthy();
      }
    });

    it('prevents running seedDemoPricing in production environment', async () => {
      process.env.NODE_ENV = 'production';
      const mockPrisma = {} as any;

      await expect(seedDemoPricing(mockPrisma)).rejects.toThrow(/strictly prohibited in production/i);
    });
  });
});
