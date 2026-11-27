import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedDemoPricing } from '../modules/payments/demo-pricing.data.js';

const prisma = new PrismaClient();

async function main() {
  console.log('================================================================');
  console.log('         HOUSE BOY DEMO SERVICE PRICING SEED                    ');
  console.log('================================================================');
  console.log(`Node Environment : ${process.env.NODE_ENV ?? 'development'}`);
  console.log(`Payment Mode     : ${process.env.PAYMENT_MODE ?? 'mock'}`);

  if (process.env.NODE_ENV === 'production') {
    console.error('❌ FATAL: Cannot run demo pricing seed in production mode!');
    process.exit(1);
  }

  const result = await seedDemoPricing(prisma);
  console.log(
    `✅ Demo pricing seeded: ${result.seeded} created, ${result.updated} updated, ${result.skipped} skipped.`
  );
  console.log('================================================================\n');
}

main()
  .catch((e) => {
    console.error('Fatal error seeding demo pricing:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
