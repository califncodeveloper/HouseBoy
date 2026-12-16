import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { createHmac } from 'node:crypto';
import type { Request, Response } from 'express';
import { BookingStatus, PaymentStatus, TransactionStatus } from '@prisma/client';
import { env } from '../../src/config/env.js';
import { prisma } from '../../src/config/database.js';
import { razorpayWebhookHandler } from '../../src/modules/payments/payments.controller.js';

const SECRET = 'whsec-unit';
const ORDER = 'order_WH123456';

describe('razorpay webhook', () => {
  const savedSecret = env.RAZORPAY_WEBHOOK_SECRET;
  let db: { tx: TransactionStatus; payment: PaymentStatus; booking: BookingStatus };

  beforeEach(() => {
    env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    db = { tx: TransactionStatus.initiated, payment: PaymentStatus.pending, booking: BookingStatus.pending };
    jest.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) =>
      fn({
        $queryRaw: async () => [{ id: 'locked' }],
        paymentTransaction: {
          findFirst: async ({ where }: any) =>
            where.providerOrderId === ORDER ? { id: 'tx-1', payment: { id: 'pay-1', bookingId: 'b1' } } : null,
          findUnique: async () => ({ id: 'tx-1', status: db.tx }),
          update: async ({ data }: any) => void (db.tx = data.status),
        },
        booking: {
          findUnique: async () => ({
            id: 'b1',
            bookingReference: 'HB-1',
            totalAmount: 293.82,
            status: db.booking,
            customerProfile: { userId: 'u1' },
          }),
          update: async ({ data }: any) => void (db.booking = data.status),
        },
        payment: { update: async ({ data }: any) => void (db.payment = data.status) },
        bookingStatusHistory: { create: async () => ({}) },
      })) as any);
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValue(null as never);
  });

  afterEach(() => {
    env.RAZORPAY_WEBHOOK_SECRET = savedSecret;
    jest.restoreAllMocks();
  });

  const event = (amount = 29382, order = ORDER) =>
    Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_W1', order_id: order, amount, method: 'upi' } } },
      })
    );
  const sig = (raw: Buffer) => createHmac('sha256', SECRET).update(raw).digest('hex');

  async function call(raw: Buffer, signature?: string) {
    const out = { status: 0 };
    const res = { status: (c: number) => ((out.status = c), { json: () => undefined }) } as unknown as Response;
    const req = { body: raw, header: () => signature } as unknown as Request;
    await razorpayWebhookHandler(req, res, (e) => {
      throw e;
    });
    return out.status;
  }

  it('confirms a pending booking for a correctly signed capture', async () => {
    const raw = event();
    expect(await call(raw, sig(raw))).toBe(200);
    expect(db).toEqual({ tx: TransactionStatus.captured, payment: PaymentStatus.paid, booking: BookingStatus.confirmed });
  });

  it('rejects a bad signature and changes nothing', async () => {
    const raw = event();
    expect(await call(raw, sig(Buffer.from('tampered')))).toBe(400);
    expect(db.booking).toBe(BookingStatus.pending);
  });

  it('refuses when no webhook secret is configured', async () => {
    env.RAZORPAY_WEBHOOK_SECRET = undefined;
    const raw = event();
    expect(await call(raw, sig(raw))).toBe(503);
    expect(db.booking).toBe(BookingStatus.pending);
  });

  it('does not confirm when the paid amount differs from the booking total', async () => {
    const raw = event(100);
    expect(await call(raw, sig(raw))).toBe(200);
    expect(db.booking).toBe(BookingStatus.pending);
  });

  it('ignores unknown orders and repeats', async () => {
    const unknown = event(29382, 'order_NOPE');
    expect(await call(unknown, sig(unknown))).toBe(200);
    db.tx = TransactionStatus.captured;
    const raw = event();
    expect(await call(raw, sig(raw))).toBe(200);
    expect(db.booking).toBe(BookingStatus.pending);
  });
});
