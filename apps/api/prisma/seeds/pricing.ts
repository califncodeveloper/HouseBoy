import { Decimal } from '@prisma/client/runtime/library';
import { PricingModel, PrismaClient } from '@prisma/client';
import { SeedResult } from './categories.js';

export interface PricingSeedItem {
  id?: string;
  serviceSlug: string;
  pricingModel?: PricingModel;
  basePrice: number | string;
  currency?: string;
  taxRatePercent?: number | string;
  effectiveFrom: Date | string;
  effectiveTo?: Date | string | null;
  isActive?: boolean;
}

/**
 * Approved House Boy Service Pricing Tiers
 *
 * POLICY:
 * In accordance with approved project architecture and financial policies,
 * pricing tiers and rates must reflect officially sanctioned business rates.
 * Arbitrary or fabricated pricing is strictly prohibited.
 *
 * Once pricing structures are officially approved by business stakeholders,
 * add the approved pricing definitions below.
 */
export const approvedPricing: PricingSeedItem[] = [
  // Awaiting formal business stakeholder pricing sign-off.
  // Left unseeded to prevent polluting the production/development database.
];

/**
 * Idempotently seeds service pricing tiers linked to parent services.
 */
export async function seedPricing(
  prisma: PrismaClient,
  pricingList: PricingSeedItem[] = approvedPricing
): Promise<SeedResult> {
  let seeded = 0;
  let skipped = 0;

  for (const item of pricingList) {
    const service = await prisma.service.findUnique({
      where: { slug: item.serviceSlug },
    });

    if (!service) {
      console.warn(
        `[Seed:Pricing] Skipping pricing for '${item.serviceSlug}': Service not found.`
      );
      continue;
    }

    const effectiveFromDate =
      typeof item.effectiveFrom === 'string'
        ? new Date(item.effectiveFrom)
        : item.effectiveFrom;
    const effectiveToDate = item.effectiveTo
      ? typeof item.effectiveTo === 'string'
        ? new Date(item.effectiveTo)
        : item.effectiveTo
      : null;

    // Check for existing pricing with same service and effectiveFrom timestamp
    const existing = await prisma.servicePricing.findFirst({
      where: {
        serviceId: service.id,
        effectiveFrom: effectiveFromDate,
      },
    });

    if (existing) {
      await prisma.servicePricing.update({
        where: { id: existing.id },
        data: {
          pricingModel: item.pricingModel ?? PricingModel.fixed,
          basePrice: new Decimal(item.basePrice),
          currency: item.currency ?? 'INR',
          taxRatePercent: new Decimal(item.taxRatePercent ?? 18.0),
          effectiveTo: effectiveToDate,
          isActive: item.isActive ?? true,
        },
      });
      skipped++;
    } else {
      await prisma.servicePricing.create({
        data: {
          ...(item.id ? { id: item.id } : {}),
          serviceId: service.id,
          pricingModel: item.pricingModel ?? PricingModel.fixed,
          basePrice: new Decimal(item.basePrice),
          currency: item.currency ?? 'INR',
          taxRatePercent: new Decimal(item.taxRatePercent ?? 18.0),
          effectiveFrom: effectiveFromDate,
          effectiveTo: effectiveToDate,
          isActive: item.isActive ?? true,
        },
      });
      seeded++;
    }
  }

  return { seeded, skipped, totalApproved: pricingList.length };
}
