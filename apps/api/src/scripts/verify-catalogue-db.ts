import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== VERIFYING LIVE MYSQL DATABASE STATE ===');
  const [categoriesCount, servicesCount, pricingCount] = await Promise.all([
    prisma.serviceCategory.count(),
    prisma.service.count(),
    prisma.servicePricing.count(),
  ]);

  console.log(`ServiceCategory count: ${categoriesCount}`);
  console.log(`Service count: ${servicesCount}`);
  console.log(`ServicePricing count: ${pricingCount}`);

  const categories = await prisma.serviceCategory.findMany({
    orderBy: { displayOrder: 'asc' },
    include: {
      _count: {
        select: { services: true },
      },
    },
  });

  console.log('\n--- Live Categories in DB ---');
  for (const cat of categories) {
    console.log(
      `[#${cat.displayOrder}] ${cat.name} (${cat.slug}) - Active: ${cat.isActive} - Services: ${cat._count.services}`
    );
  }

  const services = await prisma.service.findMany({
    orderBy: [{ categoryId: 'asc' }, { name: 'asc' }],
    include: {
      category: {
        select: { slug: true, name: true },
      },
      pricing: {
        where: { isActive: true },
      },
    },
  });

  console.log(`\n--- Live Services in DB (${services.length}) ---`);
  for (const s of services) {
    console.log(
      `- [${s.category.slug}] ${s.name} (${s.slug}) | Est: ${s.estimatedDurationMinutes}m, Min: ${s.minimumDurationMinutes}m | Active: ${s.isActive} | Pricing records: ${s.pricing.length}`
    );
  }

  console.log('\n=== VERIFICATION COMPLETE ===');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
