import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import request from 'supertest';
import {
  BookingStatus,
  PaymentProvider,
  PaymentStatus,
  PricingModel,
  Role,
  TransactionStatus,
  UserStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Demo Payment & Booking Integration Tests (Section 10)', () => {
  const app = createApp();

  const CUST_UID = 'fb-demo-cust-1';
  const ADMIN_UID = 'fb-demo-admin-1';
  const OTHER_CUST_UID = 'fb-demo-cust-2';

  const BOOKING_ID = '99999999-9999-4999-8999-999999999991';
  const SERVICE_ID = '88888888-8888-4888-8888-888888888881';
  const PAYMENT_ID = '77777777-7777-4777-8777-777777777771';

  const mockCustomer = {
    id: 'user-demo-cust-1',
    firebaseUid: CUST_UID,
    email: 'demo-cust@example.com',
    fullName: 'Demo Customer',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-c1', userId: 'user-demo-cust-1', role: Role.customer }],
    customerProfile: { id: 'cp-demo-1', userId: 'user-demo-cust-1' },
    workerProfile: null,
  };

  const mockOtherCustomer = {
    id: 'user-demo-cust-2',
    firebaseUid: OTHER_CUST_UID,
    email: 'other-cust@example.com',
    fullName: 'Other Customer',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-c2', userId: 'user-demo-cust-2', role: Role.customer }],
    customerProfile: { id: 'cp-demo-2', userId: 'user-demo-cust-2' },
    workerProfile: null,
  };

  const mockAdmin = {
    id: 'user-demo-admin-1',
    firebaseUid: ADMIN_UID,
    email: 'demo-admin@example.com',
    fullName: 'Demo Admin',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-a1', userId: 'user-demo-admin-1', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  function setupAuth(tokenMap: Record<string, any>) {
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      const user = tokenMap[token];
      if (!user) throw new Error('Invalid token');
      return { uid: user.firebaseUid, email: user.email } as any;
    });
    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const found = Object.values(tokenMap).find((u) => u.firebaseUid === uid);
      return (found ?? null) as any;
    });
  }

  beforeEach(() => {
    process.env.PAYMENT_MODE = 'mock';
    setupAuth({
      'customer-token': mockCustomer,
      'other-customer-token': mockOtherCustomer,
      'admin-token': mockAdmin,
    });
    jest.spyOn(prisma.notification, 'findFirst').mockResolvedValue(null);
    jest.spyOn(prisma.notification, 'create').mockResolvedValue({ id: 'notif-1' } as any);
    jest.spyOn(prisma.userDevice, 'findMany').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/v1/payments/config', () => {
    it('returns mock payment mode configuration in demo environment', async () => {
      const res = await request(app).get('/api/v1/payments/config');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isDemo).toBe(true);
      expect(res.body.data.paymentMode).toBe('mock');
      expect(res.body.data.supportedSimulations).toEqual(['success', 'failure', 'pending']);
    });
  });

  describe('POST /api/v1/payments/initiate', () => {
    it('initiates demo payment order and creates linked pending payment record', async () => {
      jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
        id: BOOKING_ID,
        bookingReference: 'HB-20261127-DEMO1',
        customerProfileId: 'cp-demo-1',
        totalAmount: 799.0 as any,
        currency: 'INR',
        status: BookingStatus.pending,
        customerProfile: {
          user: {
            fullName: 'Demo Customer',
            email: 'demo-cust@example.com',
            phone: '+919876543210',
          },
        },
        payment: null,
        service: { name: 'Full Home Deep Cleaning' },
      } as any);

      jest.spyOn(prisma.payment, 'create').mockResolvedValueOnce({
        id: PAYMENT_ID,
        bookingId: BOOKING_ID,
        customerProfileId: 'cp-demo-1',
        totalAmount: 799.0 as any,
        paidAmount: 0 as any,
        refundedAmount: 0 as any,
        currency: 'INR',
        status: PaymentStatus.pending,
      } as any);

      const res = await request(app)
        .post('/api/v1/payments/initiate')
        .set('Authorization', 'Bearer customer-token')
        .send({ bookingId: BOOKING_ID });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isDemo).toBe(true);
      expect(res.body.data.providerOrderId).toMatch(/^demo_ord_/);
      expect(res.body.data.amount).toBe(799.0);
    });
  });

  describe('POST /api/v1/payments/demo-process', () => {
    it('confirms booking when simulatedOutcome=success', async () => {
      const mockBooking = {
        id: BOOKING_ID,
        bookingReference: 'HB-20261127-DEMO1',
        customerProfileId: 'cp-demo-1',
        serviceId: SERVICE_ID,
        totalAmount: 799.0 as any,
        currency: 'INR',
        status: BookingStatus.pending,
        scheduledDate: new Date('2026-11-29T00:00:00.000Z'),
        scheduledStartTime: new Date('2026-11-29T10:00:00.000Z'),
        scheduledEndTime: new Date('2026-11-29T12:00:00.000Z'),
        service: { slug: 'full-home-deep-cleaning', name: 'Full Home Deep Cleaning' },
        payment: {
          id: PAYMENT_ID,
          status: PaymentStatus.pending,
          totalAmount: 799.0 as any,
          paidAmount: 0 as any,
        },
        updatedAt: new Date(),
      };

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: BOOKING_ID }]),
          booking: {
            findUnique: jest.fn().mockResolvedValue(mockBooking),
            update: jest.fn().mockResolvedValue({ ...mockBooking, status: BookingStatus.confirmed }),
          },
          payment: {
            create: jest.fn(),
            update: jest.fn().mockResolvedValue({
              ...mockBooking.payment,
              status: PaymentStatus.paid,
              paidAmount: 799.0,
            }),
          },
          paymentTransaction: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({
              id: 'tx-demo-success',
              idempotencyKey: 'idemp-succ-1',
              status: TransactionStatus.captured,
              amount: 799.0,
              currency: 'INR',
              paymentMethod: 'demo_simulation',
            }),
          },
          bookingStatusHistory: {
            create: jest.fn().mockResolvedValue({ id: 'bsh-1' }),
          },
        };
        return callback(tx);
      });

      const res = await request(app)
        .post('/api/v1/payments/demo-process')
        .set('Authorization', 'Bearer customer-token')
        .send({
          bookingId: BOOKING_ID,
          simulatedOutcome: 'success',
          idempotencyKey: 'idemp-succ-1',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.bookingStatus).toBe('confirmed');
      expect(res.body.data.paymentStatus).toBe('paid');
      expect(res.body.data.transactionStatus).toBe('captured');
      expect(res.body.data.providerPaymentId).toMatch(/^demo_pay_/);
      expect(res.body.data.isDemo).toBe(true);
    });

    it('does NOT confirm booking when simulatedOutcome=failure', async () => {
      const mockBooking = {
        id: BOOKING_ID,
        bookingReference: 'HB-20261127-DEMO1',
        customerProfileId: 'cp-demo-1',
        serviceId: SERVICE_ID,
        totalAmount: 799.0 as any,
        currency: 'INR',
        status: BookingStatus.pending,
        scheduledDate: new Date('2026-11-29T00:00:00.000Z'),
        scheduledStartTime: new Date('2026-11-29T10:00:00.000Z'),
        scheduledEndTime: new Date('2026-11-29T12:00:00.000Z'),
        service: { slug: 'full-home-deep-cleaning', name: 'Full Home Deep Cleaning' },
        payment: {
          id: PAYMENT_ID,
          status: PaymentStatus.pending,
          totalAmount: 799.0 as any,
          paidAmount: 0 as any,
        },
        updatedAt: new Date(),
      };

      const bookingUpdateSpy = jest.fn();

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: BOOKING_ID }]),
          booking: {
            findUnique: jest.fn().mockResolvedValue(mockBooking),
            update: bookingUpdateSpy,
          },
          payment: {
            create: jest.fn(),
            update: jest.fn().mockResolvedValue({
              ...mockBooking.payment,
              status: PaymentStatus.failed,
            }),
          },
          paymentTransaction: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({
              id: 'tx-demo-fail',
              idempotencyKey: 'idemp-fail-1',
              status: TransactionStatus.failed,
              amount: 799.0,
              currency: 'INR',
              paymentMethod: 'demo_simulation',
              errorCode: 'DEMO_PAYMENT_DECLINED',
            }),
          },
          bookingStatusHistory: {
            create: jest.fn(),
          },
        };
        return callback(tx);
      });

      const res = await request(app)
        .post('/api/v1/payments/demo-process')
        .set('Authorization', 'Bearer customer-token')
        .send({
          bookingId: BOOKING_ID,
          simulatedOutcome: 'failure',
          idempotencyKey: 'idemp-fail-1',
        });

      expect(res.status).toBe(402); // Payment Required
      expect(res.body.success).toBe(false);
      expect(res.body.data.bookingStatus).toBe('pending');
      expect(res.body.data.paymentStatus).toBe('failed');
      expect(res.body.data.transactionStatus).toBe('failed');
      expect(bookingUpdateSpy).not.toHaveBeenCalled();
    });

    it('does NOT confirm booking when simulatedOutcome=pending', async () => {
      const mockBooking = {
        id: BOOKING_ID,
        bookingReference: 'HB-20261127-DEMO1',
        customerProfileId: 'cp-demo-1',
        serviceId: SERVICE_ID,
        totalAmount: 799.0 as any,
        currency: 'INR',
        status: BookingStatus.pending,
        scheduledDate: new Date('2026-11-29T00:00:00.000Z'),
        scheduledStartTime: new Date('2026-11-29T10:00:00.000Z'),
        scheduledEndTime: new Date('2026-11-29T12:00:00.000Z'),
        service: { slug: 'full-home-deep-cleaning', name: 'Full Home Deep Cleaning' },
        payment: {
          id: PAYMENT_ID,
          status: PaymentStatus.pending,
          totalAmount: 799.0 as any,
          paidAmount: 0 as any,
        },
        updatedAt: new Date(),
      };

      const bookingUpdateSpy = jest.fn();

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: BOOKING_ID }]),
          booking: {
            findUnique: jest.fn().mockResolvedValue(mockBooking),
            update: bookingUpdateSpy,
          },
          payment: {
            create: jest.fn(),
            update: jest.fn().mockResolvedValue({
              ...mockBooking.payment,
              status: PaymentStatus.processing,
            }),
          },
          paymentTransaction: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({
              id: 'tx-demo-pending',
              idempotencyKey: 'idemp-pending-1',
              status: TransactionStatus.initiated,
              amount: 799.0,
              currency: 'INR',
              paymentMethod: 'demo_simulation',
            }),
          },
          bookingStatusHistory: {
            create: jest.fn(),
          },
        };
        return callback(tx);
      });

      const res = await request(app)
        .post('/api/v1/payments/demo-process')
        .set('Authorization', 'Bearer customer-token')
        .send({
          bookingId: BOOKING_ID,
          simulatedOutcome: 'pending',
          idempotencyKey: 'idemp-pending-1',
        });

      expect(res.status).toBe(402);
      expect(res.body.data.bookingStatus).toBe('pending');
      expect(res.body.data.paymentStatus).toBe('processing');
      expect(res.body.data.transactionStatus).toBe('initiated');
      expect(bookingUpdateSpy).not.toHaveBeenCalled();
    });

    it('rejects mock payment if requested in production environment', async () => {
      const originalNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        const res = await request(app)
          .post('/api/v1/payments/demo-process')
          .set('Authorization', 'Bearer customer-token')
          .send({
            bookingId: BOOKING_ID,
            simulatedOutcome: 'success',
            idempotencyKey: 'idemp-prod-1',
          });

        expect(res.status).toBe(403);
        expect(res.body.message).toMatch(/prohibited in production/i);
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
      }
    });

    it('returns existing transaction idempotently without double-charging or re-creating records', async () => {
      const mockExistingTx = {
        id: 'tx-existing-1',
        idempotencyKey: 'idemp-repeat-1',
        status: TransactionStatus.captured,
        amount: 799.0 as any,
        currency: 'INR',
        providerOrderId: 'demo_ord_repeat',
        providerPaymentId: 'demo_pay_repeat',
        paymentMethod: 'demo_simulation',
        payment: {
          status: PaymentStatus.paid,
        },
      };

      const mockBooking = {
        id: BOOKING_ID,
        bookingReference: 'HB-20261127-DEMO1',
        customerProfileId: 'cp-demo-1',
        status: BookingStatus.confirmed,
        updatedAt: new Date(),
        service: { slug: 'full-home-deep-cleaning' },
      };

      const txCreateSpy = jest.fn();

      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          $queryRaw: jest.fn().mockResolvedValue([{ id: BOOKING_ID }]),
          booking: {
            findUnique: jest.fn().mockResolvedValue(mockBooking),
          },
          paymentTransaction: {
            findUnique: jest.fn().mockResolvedValue(mockExistingTx),
            create: txCreateSpy,
          },
        };
        return callback(tx);
      });

      const res = await request(app)
        .post('/api/v1/payments/demo-process')
        .set('Authorization', 'Bearer customer-token')
        .send({
          bookingId: BOOKING_ID,
          simulatedOutcome: 'success',
          idempotencyKey: 'idemp-repeat-1',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.transactionId).toBe('tx-existing-1');
      expect(txCreateSpy).not.toHaveBeenCalled();
    });
  });

  describe('Admin Revenue Isolation', () => {
    it('strictly excludes demo transactions from actual real revenue in summary', async () => {
      jest.spyOn(prisma.paymentTransaction, 'aggregate')
        .mockResolvedValueOnce({
          _sum: { amount: 5000.0 as any },
          _count: 5,
        } as any) // Real transactions
        .mockResolvedValueOnce({
          _sum: { amount: 15000.0 as any },
          _count: 20,
        } as any); // Demo transactions

      jest.spyOn(prisma.payment, 'count').mockResolvedValue(25);
      jest.spyOn(prisma.paymentTransaction, 'count')
        .mockResolvedValueOnce(3) // failed demo
        .mockResolvedValueOnce(2); // pending demo

      const res = await request(app)
        .get('/api/v1/payments/admin/revenue-summary')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.realRevenue.totalAmount).toBe(5000.0);
      expect(res.body.data.realRevenue.transactionCount).toBe(5);
      expect(res.body.data.demoVolume.totalAmount).toBe(15000.0);
      expect(res.body.data.demoVolume.successfulCount).toBe(20);
      expect(res.body.data.demoVolume.failedCount).toBe(3);
    });
  });
});
