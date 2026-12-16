import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { createHmac } from 'node:crypto';
import { BookingStatus, PaymentStatus, TransactionStatus } from '@prisma/client';
import { env } from '../../src/config/env.js';
import { prisma } from '../../src/config/database.js';
import { RazorpayPaymentProvider } from '../../src/modules/payments/razorpay-payment.provider.js';
import { verifyRazorpayPayment } from '../../src/modules/payments/payments.service.js';

const KEY_ID = 'rzp_test_unit';
const SECRET = 'unit-test-secret';
const sign = (order: string, pay: string) => createHmac('sha256', SECRET).update(`${order}|${pay}`).digest('hex');

describe('RazorpayPaymentProvider.createOrder', () => {
  afterEach(() => jest.restoreAllMocks());

  it('creates an order in paise with basic auth and returns the key id', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'order_ABC12345', amount: 29382 }),
    } as Response);

    const provider = new RazorpayPaymentProvider({ keyId: KEY_ID, keySecret: SECRET });
    const order = await provider.createOrder({
      bookingId: 'b1',
      bookingReference: 'HB-20261219-AB7EFE',
      amount: 293.82,
      currency: 'INR',
    });

    expect(order).toMatchObject({ providerOrderId: 'order_ABC12345', keyId: KEY_ID, isDemo: false });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    expect(JSON.parse(init.body as string)).toMatchObject({ amount: 29382, currency: 'INR', receipt: 'HB-20261219-AB7EFE' });
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from(`${KEY_ID}:${SECRET}`).toString('base64')}`
    );
  });

  it('hides gateway error details from the customer', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      json: async () => ({ error: { description: 'Authentication failed for rzp_test_unit' } }),
    } as Response);
    const provider = new RazorpayPaymentProvider({ keyId: KEY_ID, keySecret: SECRET });
    await expect(
      provider.createOrder({ bookingId: 'b1', bookingReference: 'HB-1', amount: 10, currency: 'INR' })
    ).rejects.toMatchObject({ code: 'RAZORPAY_ORDER_FAILED', message: expect.not.stringContaining('rzp_') });
  });
});

describe('verifyRazorpayPayment', () => {
  const saved = { mode: env.PAYMENT_MODE, id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET };
  const ORDER = 'order_ABC12345';
  const PAY = 'pay_XYZ98765';
  let db: { txStatus: TransactionStatus; paymentStatus: PaymentStatus; bookingStatus: BookingStatus; tx: Record<string, unknown> };

  beforeEach(() => {
    (env as { PAYMENT_MODE: string }).PAYMENT_MODE = 'razorpay';
    env.RAZORPAY_KEY_ID = KEY_ID;
    env.RAZORPAY_KEY_SECRET = SECRET;
    db = { txStatus: TransactionStatus.initiated, paymentStatus: PaymentStatus.pending, bookingStatus: BookingStatus.pending, tx: {} };

    jest.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) =>
      fn({
        $queryRaw: async () => [{ id: 'locked' }],
        booking: {
          findUnique: async () => ({
            id: 'b1',
            bookingReference: 'HB-1',
            customerProfileId: 'cp-1',
            totalAmount: 293.82,
            currency: 'INR',
            status: db.bookingStatus,
            updatedAt: new Date(),
            payment: { id: 'pay-1', status: db.paymentStatus },
          }),
          update: async ({ data }: any) => void (db.bookingStatus = data.status),
        },
        paymentTransaction: {
          findFirst: async ({ where }: any) =>
            where.providerOrderId === ORDER
              ? { id: 'tx-1', status: db.txStatus, idempotencyKey: `order:${ORDER}`, providerPaymentId: null, paymentMethod: null }
              : null,
          update: async ({ data }: any) => void (db.txStatus = data.status),
        },
        payment: { update: async ({ data }: any) => void (db.paymentStatus = data.status) },
        bookingStatusHistory: { create: async () => ({}) },
      })) as any);
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(null as never); // post-commit worker alert: nothing to do
  });

  afterEach(() => {
    (env as { PAYMENT_MODE: string }).PAYMENT_MODE = saved.mode;
    env.RAZORPAY_KEY_ID = saved.id;
    env.RAZORPAY_KEY_SECRET = saved.secret;
    jest.restoreAllMocks();
  });

  const input = (over: Partial<Record<string, string>> = {}) => ({
    bookingId: '11111111-1111-4111-8111-111111111111',
    razorpayOrderId: ORDER,
    razorpayPaymentId: PAY,
    razorpaySignature: sign(ORDER, PAY),
    ...over,
  });

  it('confirms the booking when the signature is genuine', async () => {
    const res = await verifyRazorpayPayment(input(), 'cp-1', 'user-1');
    expect(res).toMatchObject({ success: true, bookingStatus: BookingStatus.confirmed, paymentStatus: PaymentStatus.paid });
    expect(db.bookingStatus).toBe(BookingStatus.confirmed);
    expect(db.txStatus).toBe(TransactionStatus.captured);
  });

  it('rejects a forged signature and leaves the booking unpaid', async () => {
    const res = await verifyRazorpayPayment(input({ razorpaySignature: sign(ORDER, 'pay_OTHER1234') }), 'cp-1', 'user-1');
    expect(res.success).toBe(false);
    expect(db.bookingStatus).toBe(BookingStatus.pending);
    expect(db.paymentStatus).toBe(PaymentStatus.pending);
    expect(db.txStatus).toBe(TransactionStatus.failed);
  });

  it('rejects an order that was not created for this booking', async () => {
    const other = 'order_OTHER1234';
    await expect(
      verifyRazorpayPayment(input({ razorpayOrderId: other, razorpaySignature: sign(other, PAY) }), 'cp-1', 'user-1')
    ).rejects.toMatchObject({ code: 'ORDER_MISMATCH' });
    expect(db.bookingStatus).toBe(BookingStatus.pending);
  });

  it('refuses another customer paying for this booking', async () => {
    await expect(verifyRazorpayPayment(input(), 'cp-OTHER', 'user-2')).rejects.toMatchObject({
      code: 'FORBIDDEN_BOOKING_ACCESS',
    });
  });

  it('is safe to repeat once captured', async () => {
    db.txStatus = TransactionStatus.captured;
    db.paymentStatus = PaymentStatus.paid;
    db.bookingStatus = BookingStatus.confirmed;
    const res = await verifyRazorpayPayment(input(), 'cp-1', 'user-1');
    expect(res.success).toBe(true);
  });
});
