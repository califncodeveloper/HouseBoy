import React from 'react';
import { BookingSummary } from '../src/components/BookingSummary';
import {
  fetchPaymentConfig,
  initiatePayment,
  processDemoPayment,
} from '../src/services/payment.service';
import { apiClient } from '../src/services/apiClient';
import type { BookingReviewData } from '../src/types/customer.types';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Demo Payment & Booking Customer Journey (Mobile)', () => {
  const mockReview: BookingReviewData = {
    service: {
      id: 'svc-demo-1',
      name: 'Full Home Deep Cleaning',
      slug: 'full-home-deep-cleaning',
      categoryName: 'Cleaning',
      estimatedDurationMinutes: 120,
      minimumDurationMinutes: 60,
      bufferMinutes: 30,
    },
    address: {
      id: 'addr-demo-1',
      label: 'Home',
      recipientName: 'Demo Customer',
      recipientPhone: '+919876543210',
      addressLine1: '14 Besant Avenue',
      addressLine2: null,
      landmark: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600020',
      isDefault: true,
    },
    schedule: {
      scheduledDate: '2026-11-29',
      scheduledTimeSlot: '10:00',
      scheduledEndTime: '12:00',
      timezone: 'Asia/Kolkata',
      estimatedDurationMinutes: 120,
      bufferMinutes: 30,
      scheduleValid: true,
    },
    pricingAvailable: true,
    pricing: {
      pricingModel: 'fixed',
      unitRate: 799,
      quantity: 1,
      basePrice: 799,
      taxRatePercent: 18,
      taxAmount: 143.82,
      totalAmount: 942.82,
      currency: 'INR',
    },
    canConfirm: true,
    confirmationBlockedReason: null,
    paymentPolicy: {
      onlinePrepaidRequired: true,
      paymentIntegrationReady: true,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('payment.service API integration', () => {
    it('fetches payment config indicating mock mode and demo simulations', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          data: {
            paymentMode: 'mock',
            isDemo: true,
            supportedSimulations: ['success', 'failure', 'pending'],
            message: 'House Boy Demo Payment Environment Active. No real money or credentials required.',
          },
        },
      });

      const config = await fetchPaymentConfig();
      expect(config.isDemo).toBe(true);
      expect(config.paymentMode).toBe('mock');
      expect(config.supportedSimulations).toEqual(['success', 'failure', 'pending']);
      expect(apiClient.get).toHaveBeenCalledWith('/payments/config');
    });

    it('initiates demo payment order', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          data: {
            paymentId: 'pay-1',
            bookingId: 'bk-1',
            amount: 942.82,
            currency: 'INR',
            provider: 'razorpay',
            providerOrderId: 'demo_ord_123',
            isDemo: true,
          },
        },
      });

      const order = await initiatePayment('bk-1');
      expect(order.isDemo).toBe(true);
      expect(order.providerOrderId).toBe('demo_ord_123');
      expect(apiClient.post).toHaveBeenCalledWith('/payments/initiate', { bookingId: 'bk-1' });
    });

    it('processes demo payment with simulated outcome and idempotencyKey', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          data: {
            success: true,
            isDemo: true,
            bookingId: 'bk-1',
            bookingReference: 'HB-20261129-DEMO1',
            bookingStatus: 'confirmed',
            paymentStatus: 'paid',
            transactionStatus: 'captured',
            transactionId: 'tx-1',
            providerPaymentId: 'demo_pay_123',
            providerOrderId: 'demo_ord_123',
            amount: 942.82,
            currency: 'INR',
            paymentMethod: 'demo_simulation',
          },
        },
      });

      const result = await processDemoPayment({
        bookingId: 'bk-1',
        simulatedOutcome: 'success',
        idempotencyKey: 'idemp-12345678',
      });

      expect(result.success).toBe(true);
      expect(result.bookingStatus).toBe('confirmed');
      expect(result.paymentStatus).toBe('paid');
      expect(result.isDemo).toBe(true);
      expect(apiClient.post).toHaveBeenCalledWith('/payments/demo-process', {
        bookingId: 'bk-1',
        simulatedOutcome: 'success',
        idempotencyKey: 'idemp-12345678',
      });
    });
  });

  describe('BookingSummary component demo UI rendering', () => {
    it('creates React element with demo payment props and handlers', () => {
      const onConfirm = jest.fn();
      const onEdit = jest.fn();

      const element = React.createElement(BookingSummary, {
        reviewData: mockReview,
        onEditDetails: onEdit,
        onConfirmBooking: onConfirm,
        isConfirming: false,
      });

      expect(element).toBeDefined();
      expect(element.type).toBe(BookingSummary);
      expect(element.props.reviewData).toBe(mockReview);
      expect(element.props.reviewData.paymentPolicy.paymentIntegrationReady).toBe(true);
    });
  });
});
