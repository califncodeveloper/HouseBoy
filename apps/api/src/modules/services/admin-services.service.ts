import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  NotFoundError,
  ConflictError,
} from '../../common/errors/app-error.js';
import type {
  AdminCategoryItem,
  AdminCreateCategoryInput,
  AdminUpdateCategoryInput,
  AdminServiceSummaryDto,
  AdminServiceDetailDto,
  AdminCreateServiceInput,
  AdminUpdateServiceInput,
  AdminPricingItemDto,
  AdminCreatePricingInput,
  AdminUpdatePricingInput,
  AdminServicesQuerySchema,
  PaginationMeta,
  PricingModel,
} from '@house-boy/shared';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ============================================================================
// Category Management
// ============================================================================

export async function adminGetCategories(
  isActiveFilter?: 'true' | 'false' | 'all'
): Promise<AdminCategoryItem[]> {
  const where: Prisma.ServiceCategoryWhereInput = {
    deletedAt: null,
  };

  if (isActiveFilter === 'true') {
    where.isActive = true;
  } else if (isActiveFilter === 'false') {
    where.isActive = false;
  }

  const [categories, activeCounts] = await Promise.all([
    prisma.serviceCategory.findMany({
      where,
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            services: {
              where: { deletedAt: null },
            },
          },
        },
      },
    }),
    prisma.service.groupBy({
      by: ['categoryId'],
      where: {
        isActive: true,
        deletedAt: null,
      },
      _count: {
        id: true,
      },
    }),
  ]);

  const activeMap = new Map(activeCounts.map((g) => [g.categoryId, g._count.id]));

  return categories.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    iconUrl: cat.iconUrl,
    displayOrder: cat.displayOrder,
    isActive: cat.isActive,
    servicesCount: cat._count.services,
    activeServicesCount: activeMap.get(cat.id) ?? 0,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  }));
}

export async function adminCreateCategory(
  input: AdminCreateCategoryInput
): Promise<AdminCategoryItem> {
  const slug = (input.slug || slugify(input.name)).trim();
  if (!slug) {
    throw new BadRequestError('Category slug cannot be empty', 'INVALID_SLUG');
  }

  const existingSlug = await prisma.serviceCategory.findUnique({
    where: { slug },
  });
  if (existingSlug) {
    throw new ConflictError(
      `Category with slug '${slug}' already exists. Please choose a unique name or slug.`,
      'CATEGORY_SLUG_CONFLICT'
    );
  }

  const category = await prisma.serviceCategory.create({
    data: {
      name: input.name.trim(),
      slug,
      description: input.description?.trim() || null,
      iconUrl: input.iconUrl?.trim() || null,
      displayOrder: input.displayOrder ?? 0,
      isActive: input.isActive ?? true,
    },
  });

  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
    description: category.description,
    iconUrl: category.iconUrl,
    displayOrder: category.displayOrder,
    isActive: category.isActive,
    servicesCount: 0,
    activeServicesCount: 0,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export async function adminUpdateCategory(
  id: string,
  input: AdminUpdateCategoryInput
): Promise<AdminCategoryItem> {
  const existing = await prisma.serviceCategory.findFirst({
    where: { id, deletedAt: null },
    include: {
      _count: {
        select: {
          services: { where: { deletedAt: null } },
        },
      },
    },
  });

  if (!existing) {
    throw new NotFoundError('Category not found or deleted', 'CATEGORY_NOT_FOUND');
  }

  const newSlug = input.slug !== undefined ? input.slug.trim() : undefined;
  if (newSlug && newSlug !== existing.slug) {
    const slugConflict = await prisma.serviceCategory.findUnique({
      where: { slug: newSlug },
    });
    if (slugConflict && slugConflict.id !== id) {
      throw new ConflictError(
        `Category with slug '${newSlug}' already exists.`,
        'CATEGORY_SLUG_CONFLICT'
      );
    }
  }

  const updated = await prisma.serviceCategory.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(newSlug !== undefined ? { slug: newSlug } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.iconUrl !== undefined ? { iconUrl: input.iconUrl?.trim() || null } : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      _count: {
        select: {
          services: { where: { deletedAt: null } },
        },
      },
    },
  });

  const activeServicesCount = await prisma.service.count({
    where: { categoryId: id, isActive: true, deletedAt: null },
  });

  return {
    id: updated.id,
    slug: updated.slug,
    name: updated.name,
    description: updated.description,
    iconUrl: updated.iconUrl,
    displayOrder: updated.displayOrder,
    isActive: updated.isActive,
    servicesCount: updated._count.services,
    activeServicesCount,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function adminToggleCategoryStatus(
  id: string,
  isActive: boolean
): Promise<AdminCategoryItem> {
  return adminUpdateCategory(id, { isActive });
}

// ============================================================================
// Service Management
// ============================================================================

export async function adminGetServices(
  query: AdminServicesQuerySchema
): Promise<{ items: AdminServiceSummaryDto[]; pagination: PaginationMeta }> {
  const now = new Date();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  const where: Prisma.ServiceWhereInput = {
    deletedAt: null,
  };

  if (query.categoryId) {
    where.categoryId = query.categoryId;
  } else if (query.category) {
    if (UUID_REGEX.test(query.category)) {
      where.categoryId = query.category;
    } else {
      where.category = { slug: query.category, deletedAt: null };
    }
  }

  if (query.isActive === 'true') {
    where.isActive = true;
  } else if (query.isActive === 'false') {
    where.isActive = false;
  }

  const searchTerm = (query.search || query.q)?.trim();
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm } },
      { shortDescription: { contains: searchTerm } },
      { description: { contains: searchTerm } },
    ];
  }

  if (query.pricingModel) {
    where.pricing = {
      some: {
        isActive: true,
        pricingModel: query.pricingModel as unknown as Prisma.EnumPricingModelFilter['equals'],
      },
    };
  }

  let orderBy: Prisma.ServiceOrderByWithRelationInput[];
  const sortOrder = query.sortOrder ?? 'desc';
  if (query.sortBy === 'duration') {
    orderBy = [{ estimatedDurationMinutes: sortOrder }, { name: 'asc' }];
  } else if (query.sortBy === 'name') {
    orderBy = [{ name: sortOrder }];
  } else if (query.sortBy === 'updatedAt') {
    orderBy = [{ updatedAt: sortOrder }];
  } else {
    orderBy = [{ createdAt: sortOrder }];
  }

  const [totalItems, services] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        category: {
          select: {
            id: true,
            slug: true,
            name: true,
          },
        },
        pricing: {
          where: {
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    }),
  ]);

  const totalPages = Math.ceil(totalItems / limit) || 1;
  const pagination: PaginationMeta = {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };

  const items: AdminServiceSummaryDto[] = services.map((svc) => {
    const currentRate = svc.pricing[0] ?? null;
    return {
      id: svc.id,
      categoryId: svc.categoryId,
      categoryName: svc.category?.name ?? 'Unknown',
      categorySlug: svc.category?.slug ?? 'unknown',
      slug: svc.slug,
      name: svc.name,
      shortDescription: svc.shortDescription,
      description: svc.description,
      estimatedDurationMinutes: svc.estimatedDurationMinutes,
      minimumDurationMinutes: svc.minimumDurationMinutes,
      pricingModel: (currentRate?.pricingModel as unknown as PricingModel) ?? null,
      basePrice: currentRate ? Number(currentRate.basePrice) : null,
      currency: currentRate?.currency ?? 'INR',
      taxRatePercent: currentRate ? Number(currentRate.taxRatePercent) : null,
      isActive: svc.isActive,
      createdAt: svc.createdAt.toISOString(),
      updatedAt: svc.updatedAt.toISOString(),
    };
  });

  return { items, pagination };
}

export async function adminGetServiceDetail(idOrSlug: string): Promise<AdminServiceDetailDto> {
  const now = new Date();
  const isUuid = UUID_REGEX.test(idOrSlug);

  const service = await prisma.service.findFirst({
    where: {
      deletedAt: null,
      ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }),
    },
    include: {
      category: {
        select: {
          id: true,
          slug: true,
          name: true,
          iconUrl: true,
        },
      },
      pricing: {
        orderBy: { effectiveFrom: 'desc' },
      },
      _count: {
        select: {
          workerServices: { where: { isActive: true } },
          bookings: { where: { status: 'completed' } },
        },
      },
    },
  });

  if (!service) {
    throw new NotFoundError('Service not found or deleted', 'SERVICE_NOT_FOUND');
  }

  // Determine current active rate
  const currentRate =
    service.pricing.find(
      (p) =>
        p.isActive &&
        p.effectiveFrom <= now &&
        (p.effectiveTo === null || p.effectiveTo > now)
    ) ?? null;

  const pricingHistory: AdminPricingItemDto[] = service.pricing.map((p) => ({
    id: p.id,
    serviceId: p.serviceId,
    pricingModel: p.pricingModel as unknown as PricingModel,
    basePrice: Number(p.basePrice),
    currency: p.currency,
    taxRatePercent: Number(p.taxRatePercent),
    effectiveFrom: p.effectiveFrom.toISOString(),
    effectiveTo: p.effectiveTo ? p.effectiveTo.toISOString() : null,
    isActive: p.isActive,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  const currentPricing: AdminPricingItemDto | null = currentRate
    ? {
        id: currentRate.id,
        serviceId: currentRate.serviceId,
        pricingModel: currentRate.pricingModel as unknown as PricingModel,
        basePrice: Number(currentRate.basePrice),
        currency: currentRate.currency,
        taxRatePercent: Number(currentRate.taxRatePercent),
        effectiveFrom: currentRate.effectiveFrom.toISOString(),
        effectiveTo: currentRate.effectiveTo ? currentRate.effectiveTo.toISOString() : null,
        isActive: currentRate.isActive,
        createdAt: currentRate.createdAt.toISOString(),
        updatedAt: currentRate.updatedAt.toISOString(),
      }
    : null;

  return {
    id: service.id,
    categoryId: service.categoryId,
    slug: service.slug,
    name: service.name,
    shortDescription: service.shortDescription,
    description: service.description,
    estimatedDurationMinutes: service.estimatedDurationMinutes,
    minimumDurationMinutes: service.minimumDurationMinutes,
    isActive: service.isActive,
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
    category: service.category,
    currentPricing,
    pricingHistory,
    workerCount: service._count.workerServices,
    completedBookingsCount: service._count.bookings,
  };
}

export async function adminCreateService(
  input: AdminCreateServiceInput
): Promise<AdminServiceDetailDto> {
  const category = await prisma.serviceCategory.findFirst({
    where: { id: input.categoryId, deletedAt: null },
  });
  if (!category) {
    throw new NotFoundError(
      `Category with ID '${input.categoryId}' does not exist or has been deleted.`,
      'CATEGORY_NOT_FOUND'
    );
  }

  const slug = (input.slug || slugify(input.name)).trim();
  if (!slug) {
    throw new BadRequestError('Service slug cannot be empty', 'INVALID_SLUG');
  }

  const existingSlug = await prisma.service.findUnique({
    where: { slug },
  });
  if (existingSlug) {
    throw new ConflictError(
      `Service with slug '${slug}' already exists. Please choose a unique name or slug.`,
      'SERVICE_SLUG_CONFLICT'
    );
  }

  const minDuration = input.minimumDurationMinutes ?? 60;
  const estDuration = input.estimatedDurationMinutes ?? 60;
  if (minDuration > estDuration) {
    throw new BadRequestError(
      'Minimum duration cannot be greater than estimated duration',
      'INVALID_DURATION'
    );
  }

  const newServiceId = await prisma.$transaction(async (tx) => {
    const service = await tx.service.create({
      data: {
        categoryId: input.categoryId,
        name: input.name.trim(),
        slug,
        shortDescription: input.shortDescription?.trim() || null,
        description: input.description?.trim() || null,
        estimatedDurationMinutes: estDuration,
        minimumDurationMinutes: minDuration,
        isActive: input.isActive ?? true,
      },
    });

    if (input.initialPricing) {
      const from = input.initialPricing.effectiveFrom
        ? new Date(input.initialPricing.effectiveFrom)
        : new Date();
      const to = input.initialPricing.effectiveTo
        ? new Date(input.initialPricing.effectiveTo)
        : null;

      if (to && to <= from) {
        throw new BadRequestError(
          'effectiveTo must be strictly after effectiveFrom',
          'INVALID_DATE_RANGE'
        );
      }

      await tx.servicePricing.create({
        data: {
          serviceId: service.id,
          pricingModel: input.initialPricing.pricingModel,
          basePrice: new Prisma.Decimal(input.initialPricing.basePrice),
          currency: input.initialPricing.currency || 'INR',
          taxRatePercent: new Prisma.Decimal(input.initialPricing.taxRatePercent ?? 0),
          effectiveFrom: from,
          effectiveTo: to,
          isActive: true,
        },
      });
    }

    return service.id;
  });

  return adminGetServiceDetail(newServiceId);
}

export async function adminUpdateService(
  id: string,
  input: AdminUpdateServiceInput
): Promise<AdminServiceDetailDto> {
  const existing = await prisma.service.findFirst({
    where: { id, deletedAt: null },
  });
  if (!existing) {
    throw new NotFoundError('Service not found or deleted', 'SERVICE_NOT_FOUND');
  }

  if (input.categoryId && input.categoryId !== existing.categoryId) {
    const category = await prisma.serviceCategory.findFirst({
      where: { id: input.categoryId, deletedAt: null },
    });
    if (!category) {
      throw new NotFoundError(
        `Category with ID '${input.categoryId}' does not exist.`,
        'CATEGORY_NOT_FOUND'
      );
    }
  }

  const newSlug = input.slug !== undefined ? input.slug.trim() : undefined;
  if (newSlug && newSlug !== existing.slug) {
    const conflict = await prisma.service.findUnique({
      where: { slug: newSlug },
    });
    if (conflict && conflict.id !== id) {
      throw new ConflictError(
        `Service with slug '${newSlug}' already exists.`,
        'SERVICE_SLUG_CONFLICT'
      );
    }
  }

  const estDuration = input.estimatedDurationMinutes ?? existing.estimatedDurationMinutes;
  const minDuration = input.minimumDurationMinutes ?? existing.minimumDurationMinutes;
  if (minDuration > estDuration) {
    throw new BadRequestError(
      'Minimum duration cannot exceed estimated duration',
      'INVALID_DURATION'
    );
  }

  await prisma.service.update({
    where: { id },
    data: {
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(newSlug !== undefined ? { slug: newSlug } : {}),
      ...(input.shortDescription !== undefined
        ? { shortDescription: input.shortDescription?.trim() || null }
        : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.estimatedDurationMinutes !== undefined
        ? { estimatedDurationMinutes: input.estimatedDurationMinutes }
        : {}),
      ...(input.minimumDurationMinutes !== undefined
        ? { minimumDurationMinutes: input.minimumDurationMinutes }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  return adminGetServiceDetail(id);
}

export async function adminToggleServiceStatus(
  id: string,
  isActive: boolean
): Promise<AdminServiceDetailDto> {
  return adminUpdateService(id, { isActive });
}

// ============================================================================
// Pricing Management
// ============================================================================

export async function adminGetServicePricing(
  serviceId: string
): Promise<AdminPricingItemDto[]> {
  const service = await prisma.service.findFirst({
    where: { id: serviceId, deletedAt: null },
  });
  if (!service) {
    throw new NotFoundError('Service not found or deleted', 'SERVICE_NOT_FOUND');
  }

  const pricings = await prisma.servicePricing.findMany({
    where: { serviceId },
    orderBy: { effectiveFrom: 'desc' },
  });

  return pricings.map((p) => ({
    id: p.id,
    serviceId: p.serviceId,
    pricingModel: p.pricingModel as unknown as PricingModel,
    basePrice: Number(p.basePrice),
    currency: p.currency,
    taxRatePercent: Number(p.taxRatePercent),
    effectiveFrom: p.effectiveFrom.toISOString(),
    effectiveTo: p.effectiveTo ? p.effectiveTo.toISOString() : null,
    isActive: p.isActive,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));
}

export async function adminCreateServicePricing(
  serviceId: string,
  input: AdminCreatePricingInput
): Promise<AdminPricingItemDto> {
  const service = await prisma.service.findFirst({
    where: { id: serviceId, deletedAt: null },
  });
  if (!service) {
    throw new NotFoundError('Service not found or deleted', 'SERVICE_NOT_FOUND');
  }

  const from = input.effectiveFrom ? new Date(input.effectiveFrom) : new Date();
  const to = input.effectiveTo ? new Date(input.effectiveTo) : null;

  if (to && to <= from) {
    throw new BadRequestError(
      'effectiveTo must be strictly after effectiveFrom',
      'INVALID_DATE_RANGE'
    );
  }

  const targetIsActive = input.isActive ?? true;

  // Prevent accidental overlapping active pricing periods
  if (targetIsActive) {
    const existingActive = await prisma.servicePricing.findMany({
      where: {
        serviceId,
        isActive: true,
      },
    });

    for (const p of existingActive) {
      const pFrom = p.effectiveFrom;
      const pTo = p.effectiveTo;
      // Overlap:
      // A [from, to ?? Infinity] overlaps with B [pFrom, pTo ?? Infinity]
      // if (to == null || to > pFrom) && (pTo == null || pTo > from)
      const isOverlap = (to === null || to > pFrom) && (pTo === null || pTo > from);
      if (isOverlap) {
        const pToStr = pTo ? pTo.toISOString().slice(0, 10) : 'open-ended';
        throw new ConflictError(
          `Accidental overlapping active pricing detected: existing active rate (${p.pricingModel} ₹${Number(
            p.basePrice
          )}) is active from ${pFrom.toISOString().slice(0, 10)} to ${pToStr}. Please deactivate it or set an end date first.`,
          'PRICING_OVERLAP_CONFLICT'
        );
      }
    }
  }

  const created = await prisma.servicePricing.create({
    data: {
      serviceId,
      pricingModel: input.pricingModel,
      basePrice: new Prisma.Decimal(input.basePrice),
      currency: input.currency || 'INR',
      taxRatePercent: new Prisma.Decimal(input.taxRatePercent ?? 0),
      effectiveFrom: from,
      effectiveTo: to,
      isActive: targetIsActive,
    },
  });

  return {
    id: created.id,
    serviceId: created.serviceId,
    pricingModel: created.pricingModel as unknown as PricingModel,
    basePrice: Number(created.basePrice),
    currency: created.currency,
    taxRatePercent: Number(created.taxRatePercent),
    effectiveFrom: created.effectiveFrom.toISOString(),
    effectiveTo: created.effectiveTo ? created.effectiveTo.toISOString() : null,
    isActive: created.isActive,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function adminUpdateServicePricing(
  pricingId: string,
  input: AdminUpdatePricingInput
): Promise<AdminPricingItemDto> {
  const existing = await prisma.servicePricing.findUnique({
    where: { id: pricingId },
  });
  if (!existing) {
    throw new NotFoundError('Pricing tier not found', 'PRICING_NOT_FOUND');
  }

  const from = input.effectiveFrom !== undefined ? new Date(input.effectiveFrom) : existing.effectiveFrom;
  const to = input.effectiveTo !== undefined ? (input.effectiveTo ? new Date(input.effectiveTo) : null) : existing.effectiveTo;

  if (to && to <= from) {
    throw new BadRequestError(
      'effectiveTo must be strictly after effectiveFrom',
      'INVALID_DATE_RANGE'
    );
  }

  const targetIsActive = input.isActive !== undefined ? input.isActive : existing.isActive;

  if (targetIsActive) {
    const otherActive = await prisma.servicePricing.findMany({
      where: {
        serviceId: existing.serviceId,
        isActive: true,
        id: { not: pricingId },
      },
    });

    for (const p of otherActive) {
      const pFrom = p.effectiveFrom;
      const pTo = p.effectiveTo;
      const isOverlap = (to === null || to > pFrom) && (pTo === null || pTo > from);
      if (isOverlap) {
        const pToStr = pTo ? pTo.toISOString().slice(0, 10) : 'open-ended';
        throw new ConflictError(
          `Accidental overlapping active pricing detected: existing active rate (${p.pricingModel} ₹${Number(
            p.basePrice
          )}) is active from ${pFrom.toISOString().slice(0, 10)} to ${pToStr}.`,
          'PRICING_OVERLAP_CONFLICT'
        );
      }
    }
  }

  const updated = await prisma.servicePricing.update({
    where: { id: pricingId },
    data: {
      ...(input.basePrice !== undefined ? { basePrice: new Prisma.Decimal(input.basePrice) } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.taxRatePercent !== undefined ? { taxRatePercent: new Prisma.Decimal(input.taxRatePercent) } : {}),
      ...(input.effectiveFrom !== undefined ? { effectiveFrom: from } : {}),
      ...(input.effectiveTo !== undefined ? { effectiveTo: to } : {}),
      ...(input.isActive !== undefined ? { isActive: targetIsActive } : {}),
    },
  });

  return {
    id: updated.id,
    serviceId: updated.serviceId,
    pricingModel: updated.pricingModel as unknown as PricingModel,
    basePrice: Number(updated.basePrice),
    currency: updated.currency,
    taxRatePercent: Number(updated.taxRatePercent),
    effectiveFrom: updated.effectiveFrom.toISOString(),
    effectiveTo: updated.effectiveTo ? updated.effectiveTo.toISOString() : null,
    isActive: updated.isActive,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
