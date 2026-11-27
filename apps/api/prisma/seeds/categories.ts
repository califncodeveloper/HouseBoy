import { Prisma, PrismaClient } from '@prisma/client';

export interface CategorySeedItem {
  id?: string;
  slug: string;
  name: string;
  description?: string | null;
  iconUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

/**
 * Approved House Boy Service Categories Catalogue
 *
 * POLICY:
 * In accordance with approved project specifications, only stakeholder-approved
 * categories may be seeded. Placeholder, mock, or fabricated categories are strictly prohibited.
 *
 * Once service categories are officially approved by business stakeholders,
 * add the approved category definitions below.
 */
import { approvedInitialCategories } from './initial-catalogue-data.js';

/**
 * Approved House Boy Service Categories Catalogue (Stage 8.4.5)
 *
 * POLICY:
 * In accordance with approved project specifications, only stakeholder-approved
 * categories may be seeded. Placeholder, mock, or fabricated categories are strictly prohibited.
 */
export const approvedCategories: CategorySeedItem[] = approvedInitialCategories;

export interface SeedResult {
  seeded: number;
  skipped: number;
  totalApproved: number;
}

/**
 * Idempotently seeds service categories using unique slug keys.
 */
export async function seedCategories(
  prisma: PrismaClient,
  categories: CategorySeedItem[] = approvedCategories
): Promise<SeedResult> {
  let seeded = 0;
  let skipped = 0;

  for (const cat of categories) {
    const existing = await prisma.serviceCategory.findUnique({
      where: { slug: cat.slug },
    });

    if (existing) {
      // Idempotent update without changing primary key or audit history
      await prisma.serviceCategory.update({
        where: { slug: cat.slug },
        data: {
          name: cat.name,
          description: cat.description ?? null,
          iconUrl: cat.iconUrl ?? null,
          displayOrder: cat.displayOrder ?? 0,
          isActive: cat.isActive ?? true,
        },
      });
      skipped++;
    } else {
      await prisma.serviceCategory.create({
        data: {
          ...(cat.id ? { id: cat.id } : {}),
          slug: cat.slug,
          name: cat.name,
          description: cat.description ?? null,
          iconUrl: cat.iconUrl ?? null,
          displayOrder: cat.displayOrder ?? 0,
          isActive: cat.isActive ?? true,
        },
      });
      seeded++;
    }
  }

  return { seeded, skipped, totalApproved: categories.length };
}
