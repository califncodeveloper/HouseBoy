import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../common/errors/app-error.js';
import type {
  ServiceCategorySummary,
  ServiceSummary,
  ServiceDetail,
  ServicePricingSummary,
  PopularServiceItem,
  PaginationMeta,
  PricingModel,
  GetServiceCategoriesQuery,
  GetServicesQuery,
} from '@house-boy/shared';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Retrieves all active service categories sorted by displayOrder ASC, then name ASC.
 */
export async function getActiveCategories(
  query: GetServiceCategoriesQuery
): Promise<ServiceCategorySummary[]> {
  const includeCount = query.includeServicesCount ?? true;

  const categories = await prisma.serviceCategory.findMany({
    where: {
      isActive: true,
      deletedAt: null,
    },
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      iconUrl: true,
      displayOrder: true,
      isActive: true,
      ...(includeCount
        ? {
            _count: {
              select: {
                services: {
                  where: {
                    isActive: true,
                    deletedAt: null,
                  },
                },
              },
            },
          }
        : {}),
    },
  });

  return categories.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description,
    iconUrl: cat.iconUrl,
    displayOrder: cat.displayOrder,
    isActive: cat.isActive,
    ...(includeCount
      ? {
          servicesCount: (cat as unknown as { _count?: { services?: number } })._count?.services ?? 0,
        }
      : {}),
  }));
}

/**
 * Retrieves active services with database-level filtering, sorting, and pagination.
 */
export async function getServices(
  query: GetServicesQuery
): Promise<{ items: ServiceSummary[]; pagination: PaginationMeta }> {
  const now = new Date();
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const skip = (page - 1) * limit;

  // Build Prisma where conditions
  const where: Prisma.ServiceWhereInput = {
    isActive: true,
    deletedAt: null,
    category: {
      isActive: true,
      deletedAt: null,
    },
  };

  // Category filter: by ID or slug
  const categoryFilter = query.categoryId || query.categorySlug || query.category;
  if (categoryFilter) {
    if (UUID_REGEX.test(categoryFilter)) {
      where.categoryId = categoryFilter;
    } else {
      where.category = {
        isActive: true,
        deletedAt: null,
        slug: categoryFilter,
      };
    }
  }

  // Search filter
  const searchTerm = (query.search || query.q)?.trim();
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm } },
      { shortDescription: { contains: searchTerm } },
      { description: { contains: searchTerm } },
    ];
  }

  // Pricing model filter
  if (query.pricingModel) {
    where.pricing = {
      some: {
        isActive: true,
        pricingModel: query.pricingModel as unknown as Prisma.EnumPricingModelFilter['equals'],
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
    };
  }

  // Sorting
  const sortBy = query.sortBy || query.sort || 'name';
  const sortOrder = (query.order || query.sortOrder || 'asc').toLowerCase() as 'asc' | 'desc';

  let orderBy: Prisma.ServiceOrderByWithRelationInput[];
  if (sortBy === 'duration') {
    orderBy = [{ estimatedDurationMinutes: sortOrder }, { name: 'asc' }];
  } else if (sortBy === 'createdAt') {
    orderBy = [{ createdAt: sortOrder }, { name: 'asc' }];
  } else {
    orderBy = [{ name: sortOrder }];
  }

  // Parallel database execution: count total and fetch paginated items
  const [totalItems, services] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      select: {
        id: true,
        categoryId: true,
        slug: true,
        name: true,
        shortDescription: true,
        estimatedDurationMinutes: true,
        minimumDurationMinutes: true,
        isActive: true,
        category: {
          select: {
            id: true,
            slug: true,
            name: true,
            iconUrl: true,
          },
        },
        pricing: {
          where: {
            isActive: true,
            effectiveFrom: { lte: now },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
          orderBy: {
            effectiveFrom: 'desc',
          },
          take: 1,
          select: {
            id: true,
            pricingModel: true,
            basePrice: true,
            currency: true,
            taxRatePercent: true,
          },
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

  // shortcut: reorders within the fetched page only, fine for a ~20-service catalog; move into the query if it grows.
  if (searchTerm && !query.sortBy && !query.sort) {
    const needle = searchTerm.toLowerCase();
    services.sort(
      (a, b) =>
        Number(!a.name.toLowerCase().includes(needle)) - Number(!b.name.toLowerCase().includes(needle))
    );
  }

  const items: ServiceSummary[] = services.map((svc) => {
    const currentRate = svc.pricing[0] ?? null;
    return {
      id: svc.id,
      categoryId: svc.categoryId,
      categoryName: svc.category?.name,
      categorySlug: svc.category?.slug,
      slug: svc.slug,
      name: svc.name,
      shortDescription: svc.shortDescription,
      estimatedDurationMinutes: svc.estimatedDurationMinutes,
      minimumDurationMinutes: svc.minimumDurationMinutes,
      pricingModel: (currentRate?.pricingModel as unknown as PricingModel) ?? null,
      basePrice: currentRate ? Number(currentRate.basePrice) : null,
      currency: currentRate?.currency ?? 'INR',
      taxRatePercent: currentRate?.taxRatePercent ? Number(currentRate.taxRatePercent) : null,
      imageUrl: null,
      isActive: svc.isActive,
    };
  });

  return { items, pagination };
}

/**
 * Retrieves full details for an active service by UUID or URL slug.
 */
export async function getServiceByIdOrSlug(idOrSlug: string): Promise<ServiceDetail> {
  const now = new Date();
  const isUuid = UUID_REGEX.test(idOrSlug);

  const service = await prisma.service.findFirst({
    where: {
      isActive: true,
      deletedAt: null,
      category: {
        isActive: true,
        deletedAt: null,
      },
      ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }),
    },
    select: {
      id: true,
      categoryId: true,
      slug: true,
      name: true,
      shortDescription: true,
      description: true,
      estimatedDurationMinutes: true,
      minimumDurationMinutes: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      category: {
        select: {
          id: true,
          slug: true,
          name: true,
          iconUrl: true,
        },
      },
      pricing: {
        where: {
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: {
          effectiveFrom: 'desc',
        },
        take: 1,
        select: {
          id: true,
          pricingModel: true,
          basePrice: true,
          currency: true,
          taxRatePercent: true,
          effectiveFrom: true,
          effectiveTo: true,
        },
      },
    },
  });

  if (!service) {
    throw new NotFoundError(
      'Service not found or is currently inactive',
      'SERVICE_NOT_FOUND'
    );
  }

  const currentRate = service.pricing[0] ?? null;
  const currentPricing: ServicePricingSummary | null = currentRate
    ? {
        id: currentRate.id,
        pricingModel: currentRate.pricingModel as unknown as PricingModel,
        basePrice: Number(currentRate.basePrice),
        currency: currentRate.currency,
        taxRatePercent: currentRate.taxRatePercent ? Number(currentRate.taxRatePercent) : null,
        effectiveFrom: currentRate.effectiveFrom.toISOString(),
        effectiveTo: currentRate.effectiveTo ? currentRate.effectiveTo.toISOString() : null,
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
    category: {
      id: service.category.id,
      slug: service.category.slug,
      name: service.category.name,
      iconUrl: service.category.iconUrl,
    },
    currentPricing,
  };
}

/**
 * Retrieves popular active services using real completed booking counts, rolling 30-day window,
 * 5-booking threshold, review rating tie-breaking, and cold-start fallback.
 */
export async function getPopularServices(limit = 6): Promise<PopularServiceItem[]> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // 1. Group completed bookings in the last 30 days by serviceId
  const bookingGroups = await prisma.booking.groupBy({
    by: ['serviceId'],
    where: {
      status: 'completed',
      createdAt: { gte: thirtyDaysAgo },
      service: {
        isActive: true,
        deletedAt: null,
        category: {
          isActive: true,
          deletedAt: null,
        },
      },
    },
    _count: {
      id: true,
    },
  });

  // 2. Filter for services achieving the minimum 5 completed bookings threshold
  const qualifiedGroups = bookingGroups.filter((g) => g._count.id >= 5);
  const qualifiedServiceIds = qualifiedGroups.map((g) => g.serviceId);

  let rankedServiceIds: string[] = [];

  if (qualifiedServiceIds.length > 0) {
    // Retrieve services and published reviews to compute average rating tie-breaker
    const qualifiedServices = await prisma.service.findMany({
      where: {
        id: { in: qualifiedServiceIds },
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        bookings: {
          where: {
            status: 'completed',
            review: {
              isPublished: true,
            },
          },
          select: {
            review: {
              select: {
                rating: true,
              },
            },
          },
        },
      },
    });

    const countMap = new Map(qualifiedGroups.map((g) => [g.serviceId, g._count.id]));

    const scored = qualifiedServices.map((svc) => {
      const bookingCount = countMap.get(svc.id) ?? 0;
      const ratings = svc.bookings
        .map((b) => b.review?.rating)
        .filter((r): r is number => typeof r === 'number');
      const avgRating = ratings.length > 0 ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : 0;

      return {
        id: svc.id,
        name: svc.name,
        bookingCount,
        avgRating,
      };
    });

    // Sort: bookingCount DESC -> avgRating DESC -> name ASC
    scored.sort((a, b) => {
      if (b.bookingCount !== a.bookingCount) {
        return b.bookingCount - a.bookingCount;
      }
      if (b.avgRating !== a.avgRating) {
        return b.avgRating - a.avgRating;
      }
      return a.name.localeCompare(b.name);
    });

    rankedServiceIds = scored.map((s) => s.id);
  }

  // 3. Cold-Start Fallback: If fewer than limit services qualify, backfill from active services
  // ordered by category.displayOrder ASC, then service.name ASC
  if (rankedServiceIds.length < limit) {
    const needed = limit - rankedServiceIds.length;
    const fallbackServices = await prisma.service.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        category: {
          isActive: true,
          deletedAt: null,
        },
        ...(rankedServiceIds.length > 0 ? { id: { notIn: rankedServiceIds } } : {}),
      },
      orderBy: [{ category: { displayOrder: 'asc' } }, { name: 'asc' }],
      take: needed,
      select: { id: true },
    });

    rankedServiceIds = [...rankedServiceIds, ...fallbackServices.map((s) => s.id)];
  }

  if (rankedServiceIds.length === 0) {
    return [];
  }

  // 4. Fetch full service information and active pricing for ranked services
  const fullServices = await prisma.service.findMany({
    where: {
      id: { in: rankedServiceIds },
    },
    select: {
      id: true,
      categoryId: true,
      slug: true,
      name: true,
      shortDescription: true,
      estimatedDurationMinutes: true,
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
        select: {
          pricingModel: true,
          basePrice: true,
          currency: true,
        },
      },
    },
  });

  const serviceMap = new Map(fullServices.map((s) => [s.id, s]));

  // Preserve the exact ranked order
  return rankedServiceIds
    .map((id) => serviceMap.get(id))
    .filter((svc): svc is NonNullable<typeof svc> => svc !== undefined)
    .map((svc) => {
      const currentRate = svc.pricing[0] ?? null;
      return {
        id: svc.id,
        categoryId: svc.categoryId,
        categoryName: svc.category?.name,
        categorySlug: svc.category?.slug,
        slug: svc.slug,
        name: svc.name,
        shortDescription: svc.shortDescription,
        estimatedDurationMinutes: svc.estimatedDurationMinutes,
        pricingModel: (currentRate?.pricingModel as unknown as PricingModel) ?? null,
        basePrice: currentRate ? Number(currentRate.basePrice) : null,
        currency: currentRate?.currency ?? 'INR',
        imageUrl: null,
      };
    });
}
