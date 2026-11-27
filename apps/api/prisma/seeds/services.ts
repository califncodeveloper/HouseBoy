import { Prisma, PrismaClient } from '@prisma/client';
import { SeedResult } from './categories.js';

export interface ServiceSeedItem {
  id?: string;
  categorySlug: string;
  slug: string;
  name: string;
  shortDescription?: string | null;
  description?: string | null;
  estimatedDurationMinutes?: number;
  minimumDurationMinutes?: number;
  isActive?: boolean;
}

/**
 * Approved House Boy Bookable Services Catalogue
 *
 * POLICY:
 * In accordance with approved project architecture and governance rules,
 * only stakeholder-approved services may be seeded. Placeholder, dummy,
 * or fabricated services are strictly prohibited.
 *
 * Once bookable services are officially approved by business stakeholders,
 * add the approved service definitions below.
 */
import { approvedInitialServices } from './initial-catalogue-data.js';

/**
 * Approved House Boy Bookable Services Catalogue (Stage 8.4.5)
 *
 * POLICY:
 * In accordance with approved project architecture and governance rules,
 * only stakeholder-approved services may be seeded. Placeholder, dummy,
 * or fabricated services are strictly prohibited.
 */
export const approvedServices: ServiceSeedItem[] = approvedInitialServices;

/**
 * Idempotently seeds services linked to parent categories.
 */
export async function seedServices(
  prisma: PrismaClient,
  services: ServiceSeedItem[] = approvedServices
): Promise<SeedResult> {
  let seeded = 0;
  let skipped = 0;

  for (const item of services) {
    // Resolve parent category
    const category = await prisma.serviceCategory.findUnique({
      where: { slug: item.categorySlug },
    });

    if (!category) {
      console.warn(
        `[Seed:Service] Skipping '${item.slug}': Parent category '${item.categorySlug}' not found.`
      );
      continue;
    }

    const existing = await prisma.service.findUnique({
      where: { slug: item.slug },
    });

    if (existing) {
      await prisma.service.update({
        where: { slug: item.slug },
        data: {
          categoryId: category.id,
          name: item.name,
          shortDescription: item.shortDescription ?? null,
          description: item.description ?? null,
          estimatedDurationMinutes: item.estimatedDurationMinutes ?? 60,
          minimumDurationMinutes: item.minimumDurationMinutes ?? 60,
          isActive: item.isActive ?? true,
        },
      });
      skipped++;
    } else {
      await prisma.service.create({
        data: {
          ...(item.id ? { id: item.id } : {}),
          categoryId: category.id,
          slug: item.slug,
          name: item.name,
          shortDescription: item.shortDescription ?? null,
          description: item.description ?? null,
          estimatedDurationMinutes: item.estimatedDurationMinutes ?? 60,
          minimumDurationMinutes: item.minimumDurationMinutes ?? 60,
          isActive: item.isActive ?? true,
        },
      });
      seeded++;
    }
  }

  return { seeded, skipped, totalApproved: services.length };
}
