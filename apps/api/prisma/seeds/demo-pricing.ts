import { Decimal } from '@prisma/client/runtime/library';
import { PricingModel, PrismaClient } from '@prisma/client';

export interface DemoPricingItem {
  id: string;
  serviceSlug: string;
  pricingModel: PricingModel;
  basePrice: number;
  currency: string;
  taxRatePercent: number;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  isActive: boolean;
  sampleNote: string;
}

/**
 * Deterministic Demo/Sample Pricing Definitions for 20 MVP Services.
 *
 * NOTE: These are strictly sample development/demo prices intended for
 * customer journey and payment simulation testing.
 * They are NOT business-approved prices and MUST NOT be used in production.
 */
export const demoPricingItems: DemoPricingItem[] = [
  // 1. Cleaning & Housekeeping
  {
    id: 'd3300000-0000-4000-8000-000000000001',
    serviceSlug: 'full-home-deep-cleaning',
    pricingModel: PricingModel.fixed,
    basePrice: 1999.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo fixed price for full home deep cleaning',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000002',
    serviceSlug: 'bathroom-deep-clean',
    pricingModel: PricingModel.fixed,
    basePrice: 499.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo fixed price for bathroom deep clean',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000003',
    serviceSlug: 'kitchen-degreasing',
    pricingModel: PricingModel.fixed,
    basePrice: 799.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo fixed price for kitchen degreasing',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000004',
    serviceSlug: 'hourly-housekeeper-assistant',
    pricingModel: PricingModel.hourly,
    basePrice: 199.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo hourly rate for housekeeping assistant',
  },

  // 2. Plumbing Solutions
  {
    id: 'd3300000-0000-4000-8000-000000000005',
    serviceSlug: 'drain-sink-unclogging',
    pricingModel: PricingModel.fixed,
    basePrice: 349.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for drain & sink unclogging',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000006',
    serviceSlug: 'flush-tank-repair',
    pricingModel: PricingModel.fixed,
    basePrice: 399.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for flush tank repair',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000007',
    serviceSlug: 'plumbing-inspection',
    pricingModel: PricingModel.fixed,
    basePrice: 199.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for plumbing diagnostic inspection',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000008',
    serviceSlug: 'tap-mixer-replacement',
    pricingModel: PricingModel.fixed,
    basePrice: 249.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for tap & mixer replacement',
  },

  // 3. Electrical & Wiring
  {
    id: 'd3300000-0000-4000-8000-000000000009',
    serviceSlug: 'ceiling-fan-fitting',
    pricingModel: PricingModel.fixed,
    basePrice: 249.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for ceiling fan fitting',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000010',
    serviceSlug: 'general-rewiring',
    pricingModel: PricingModel.hourly,
    basePrice: 299.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo hourly rate for general rewiring',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000011',
    serviceSlug: 'mcb-fuse-diagnosis',
    pricingModel: PricingModel.fixed,
    basePrice: 349.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for MCB fuse diagnosis',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000012',
    serviceSlug: 'switch-socket-replacement',
    pricingModel: PricingModel.fixed,
    basePrice: 149.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for switch & socket replacement',
  },

  // 4. Appliance Care & Repair
  {
    id: 'd3300000-0000-4000-8000-000000000013',
    serviceSlug: 'refrigerator-inspection',
    pricingModel: PricingModel.fixed,
    basePrice: 299.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for refrigerator inspection',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000014',
    serviceSlug: 'split-ac-jet-service',
    pricingModel: PricingModel.fixed,
    basePrice: 599.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for split AC jet service',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000015',
    serviceSlug: 'washing-machine-diagnosis',
    pricingModel: PricingModel.fixed,
    basePrice: 299.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for washing machine diagnosis',
  },

  // 5. Carpentry & Furniture
  {
    id: 'd3300000-0000-4000-8000-000000000016',
    serviceSlug: 'door-lock-fitting',
    pricingModel: PricingModel.fixed,
    basePrice: 349.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for door lock fitting',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000017',
    serviceSlug: 'furniture-assembly',
    pricingModel: PricingModel.fixed,
    basePrice: 549.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for furniture assembly',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000018',
    serviceSlug: 'hinge-drawer-repair',
    pricingModel: PricingModel.fixed,
    basePrice: 249.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for hinge & drawer repair',
  },

  // 6. Home Painting & Wall Care
  {
    id: 'd3300000-0000-4000-8000-000000000019',
    serviceSlug: 'single-room-accent-wall',
    pricingModel: PricingModel.fixed,
    basePrice: 1499.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for single room accent wall painting',
  },
  {
    id: 'd3300000-0000-4000-8000-000000000020',
    serviceSlug: 'water-seepage-inspection-patch',
    pricingModel: PricingModel.fixed,
    basePrice: 699.0,
    currency: 'INR',
    taxRatePercent: 18.0,
    effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
    isActive: true,
    sampleNote: 'Sample demo price for water seepage inspection & patch',
  },
];

/**
 * Idempotently seeds demo pricing for development/demo mode only.
 * Refuses execution if NODE_ENV=production.
 */
export async function seedDemoPricing(
  prisma: PrismaClient,
  items: DemoPricingItem[] = demoPricingItems
): Promise<{ seeded: number; updated: number; skipped: number }> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SECURITY VIOLATION: seedDemoPricing() is strictly prohibited in production environment!'
    );
  }

  let seeded = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of items) {
    const service = await prisma.service.findUnique({
      where: { slug: item.serviceSlug },
    });

    if (!service) {
      console.warn(`[DemoPricing] Service '${item.serviceSlug}' not found in DB. Skipping.`);
      skipped++;
      continue;
    }

    // Check for existing pricing with deterministic ID or matching service + effectiveFrom
    const existing = await prisma.servicePricing.findFirst({
      where: {
        OR: [
          { id: item.id },
          { serviceId: service.id, effectiveFrom: item.effectiveFrom },
        ],
      },
    });

    if (existing) {
      await prisma.servicePricing.update({
        where: { id: existing.id },
        data: {
          pricingModel: item.pricingModel,
          basePrice: new Decimal(item.basePrice),
          currency: item.currency,
          taxRatePercent: new Decimal(item.taxRatePercent),
          effectiveTo: item.effectiveTo ?? null,
          isActive: item.isActive,
        },
      });
      updated++;
    } else {
      await prisma.servicePricing.create({
        data: {
          id: item.id,
          serviceId: service.id,
          pricingModel: item.pricingModel,
          basePrice: new Decimal(item.basePrice),
          currency: item.currency,
          taxRatePercent: new Decimal(item.taxRatePercent),
          effectiveFrom: item.effectiveFrom,
          effectiveTo: item.effectiveTo ?? null,
          isActive: item.isActive,
        },
      });
      seeded++;
    }
  }

  return { seeded, updated, skipped };
}
