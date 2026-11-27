import { PrismaClient } from '@prisma/client';
import { seedCategories, approvedCategories } from './seeds/categories.js';
import { seedServices, approvedServices } from './seeds/services.js';
import { seedPricing, approvedPricing } from './seeds/pricing.js';

const prisma = new PrismaClient();

/**
 * Main Database Seeding Orchestrator
 *
 * Guarantees:
 * 1. Safe, repeatable, idempotent execution.
 * 2. Only stakeholder-approved system configuration is inserted.
 * 3. Never seeds fake customers, workers, bookings, payments, or reviews.
 * 4. Never seeds admin user credentials (admin provisioning is handled via
 *    a dedicated CLI verification script with Firebase UID validation).
 */
export async function main(): Promise<void> {
  console.log('================================================================');
  console.log('       HOUSE BOY DATABASE SEEDING INFRASTRUCTURE                ');
  console.log('================================================================');
  console.log(`Node Environment : ${process.env.NODE_ENV ?? 'development'}`);
  console.log(`Database Target  : MySQL (house_boy_db)`);
  console.log(`Execution Mode   : Idempotent Seed\n`);

  try {
    // 1. Seed Service Categories
    console.log('Seeding Service Categories...');
    const catResult = await seedCategories(prisma, approvedCategories);

    // 2. Seed Services
    console.log('Seeding Bookable Services...');
    const svcResult = await seedServices(prisma, approvedServices);

    // 3. Seed Pricing Tiers
    console.log('Seeding Service Pricing...');
    const prcResult = await seedPricing(prisma, approvedPricing);

    console.log('\n----------------------------------------------------------------');
    console.log('                 SEEDING EXECUTION SUMMARY                      ');
    console.log('----------------------------------------------------------------');
    console.log(
      `Categories : ${catResult.seeded} created, ${catResult.skipped} updated/skipped (Approved: ${catResult.totalApproved})`
    );
    console.log(
      `Services   : ${svcResult.seeded} created, ${svcResult.skipped} updated/skipped (Approved: ${svcResult.totalApproved})`
    );
    console.log(
      `Pricing    : ${prcResult.seeded} created, ${prcResult.skipped} updated/skipped (Approved: ${prcResult.totalApproved})`
    );
    console.log('----------------------------------------------------------------');

    if (
      catResult.totalApproved === 0 &&
      svcResult.totalApproved === 0 &&
      prcResult.totalApproved === 0
    ) {
      console.log('Catalogue Status: Awaiting formal stakeholder sign-off.');
      console.log('No unapproved or placeholder catalogue records were inserted.');
    }

    console.log('User Integrity  : 0 customer/worker/admin user records seeded.');
    console.log('(Admin accounts must be provisioned via scripts/provision-admin.ts)');
    console.log('================================================================\n');
  } catch (error) {
    console.error('Fatal error during database seeding:', error);
    process.exitCode = 1;
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Execute when invoked directly
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('seed.ts')) {
  main()
    .then(() => {
      process.exit(0);
    })
    .catch(() => {
      process.exit(1);
    });
}
