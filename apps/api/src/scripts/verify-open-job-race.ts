/**
 * Live check of the "first worker to accept wins" rule against the real database.
 * Creates confirmed test bookings, lets two approved workers claim each one at the same moment,
 * and asserts exactly one wins. Run: pnpm exec tsx src/scripts/verify-open-job-race.ts
 * Needs two approved workers who share a service skill; removes the bookings it creates.
 */
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { BookingStatus } from '@prisma/client';
import { prisma } from '../config/database.js';
import { claimOpenJob, listOpenJobsForWorker } from '../modules/bookings/bookings.service.js';

const ROUNDS = 20;

async function main() {
  const workers = await prisma.workerProfile.findMany({
    where: { verificationStatus: 'approved', isVerified: true },
    select: { id: true, userId: true, workerServices: { where: { isActive: true }, select: { serviceId: true } } },
    take: 2,
  });
  if (workers.length < 2) throw new Error('Need two approved workers');
  const [w1, w2] = workers;
  const shared = w1.workerServices.map((s) => s.serviceId).filter((id) => w2.workerServices.some((s) => s.serviceId === id));
  if (!shared.length) throw new Error('Workers share no service');
  const customer = await prisma.customerProfile.findFirstOrThrow({ select: { id: true } });

  const created: string[] = [];
  let failures = 0;
  const tally = { [w1.id]: 0, [w2.id]: 0 };

  try {
    for (let i = 0; i < ROUNDS; i++) {
      // Spread rounds 6h apart so a won job never conflicts with the next round's schedule.
      const start = new Date(Math.ceil((Date.now() + (24 + i * 6) * 3600_000) / 60_000) * 60_000);
      const end = new Date(start.getTime() + 3600_000);
      const booking = await prisma.booking.create({
        data: {
          bookingReference: `HB-RACE-${randomBytes(4).toString('hex').toUpperCase()}`,
          customerProfileId: customer.id,
          serviceId: shared[0],
          status: BookingStatus.confirmed,
          scheduledDate: new Date(start.toISOString().slice(0, 10)),
          scheduledStartTime: start,
          scheduledEndTime: end,
          estimatedDurationMinutes: 60,
          addressLabel: 'Home',
          recipientName: 'Race Test',
          recipientPhone: '9876543210',
          addressLine1: '1 Test Street',
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600020',
          pricingModel: 'fixed',
          basePrice: 499,
          totalAmount: 499,
        },
      });
      created.push(booking.id);

      if (i === 0) {
        const seen = await Promise.all([listOpenJobsForWorker(w1.id), listOpenJobsForWorker(w2.id)]);
        console.log(`both workers see the open job before claiming: ${seen.every((l) => l.some((j) => j.id === booking.id))}`);
      }

      const results = await Promise.allSettled([
        claimOpenJob(booking.id, w1.id, w1.userId),
        claimOpenJob(booking.id, w2.id, w2.userId),
      ]);
      const wins = results.filter((r) => r.status === 'fulfilled').length;
      const loser = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      const active = await prisma.bookingAssignment.findMany({
        where: { bookingId: booking.id, status: { in: ['offered', 'accepted'] } },
        select: { workerProfileId: true },
      });
      const after = await Promise.all([listOpenJobsForWorker(w1.id), listOpenJobsForWorker(w2.id)]);
      const gone = after.every((l) => !l.some((j) => j.id === booking.id));
      const ok = wins === 1 && active.length === 1 && gone && String((loser?.reason as Error)?.message ?? loser?.reason).includes('already been taken');
      if (!ok) {
        failures++;
        console.log(`round ${i + 1} FAILED wins=${wins} active=${active.length} gone=${gone} loser=${String((loser?.reason as Error)?.message ?? loser?.reason)}`);
      }
      if (active[0]) tally[active[0].workerProfileId]++;
    }
  } finally {
    if (created.length) {
      await prisma.bookingAssignment.deleteMany({ where: { bookingId: { in: created } } });
      await prisma.bookingStatusHistory.deleteMany({ where: { bookingId: { in: created } } });
      await prisma.booking.deleteMany({ where: { id: { in: created } } });
    }
  }

  console.log(`rounds=${ROUNDS} failures=${failures} wins: worker1=${tally[w1.id]} worker2=${tally[w2.id]}`);
  process.exitCode = failures ? 1 : 0;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
