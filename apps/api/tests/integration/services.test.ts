import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { PricingModel } from '@prisma/client';

describe('Service Catalogue Read-Only APIs (Stage 8.4.3)', () => {
  const app = createApp();

  const mockCategories = [
    {
      id: 'cat-uuid-1',
      slug: 'cleaning',
      name: 'Cleaning & Housekeeping',
      description: 'Comprehensive residential cleaning and upkeep.',
      iconUrl: 'https://assets.houseboy.in/categories/cleaning.png',
      displayOrder: 1,
      isActive: true,
      deletedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      _count: { services: 4 },
    },
    {
      id: 'cat-uuid-2',
      slug: 'plumbing',
      name: 'Plumbing Solutions',
      description: 'Tap repair, pipe unclogging, and sanitary fittings.',
      iconUrl: 'https://assets.houseboy.in/categories/plumbing.png',
      displayOrder: 2,
      isActive: true,
      deletedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      _count: { services: 4 },
    },
  ];

  const mockServices = [
    {
      id: 'svc-uuid-1',
      categoryId: 'cat-uuid-1',
      slug: 'full-home-deep-cleaning',
      name: 'Full Home Deep Cleaning',
      shortDescription: 'Complete dusting, floor scrubbing, and sanitization.',
      description: 'Comprehensive residential deep cleaning including all rooms and balconies.',
      estimatedDurationMinutes: 240,
      minimumDurationMinutes: 180,
      isActive: true,
      deletedAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      category: {
        id: 'cat-uuid-1',
        slug: 'cleaning',
        name: 'Cleaning & Housekeeping',
        iconUrl: 'https://assets.houseboy.in/categories/cleaning.png',
      },
      pricing: [
        {
          id: 'pricing-uuid-1',
          serviceId: 'svc-uuid-1',
          pricingModel: PricingModel.fixed,
          basePrice: '2499.00',
          currency: 'INR',
          taxRatePercent: '18.00',
          effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
          effectiveTo: null,
          isActive: true,
        },
      ],
    },
    {
      id: 'svc-uuid-2',
      categoryId: 'cat-uuid-1',
      slug: 'hourly-housekeeper-assistant',
      name: 'Hourly Housekeeper Assistant',
      shortDescription: 'Flexible residential domestic housekeeping.',
      description: 'Brooming, mopping, utensil washing, and general home assistance.',
      estimatedDurationMinutes: 120,
      minimumDurationMinutes: 60,
      isActive: true,
      deletedAt: null,
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      category: {
        id: 'cat-uuid-1',
        slug: 'cleaning',
        name: 'Cleaning & Housekeeping',
        iconUrl: 'https://assets.houseboy.in/categories/cleaning.png',
      },
      pricing: [
        {
          id: 'pricing-uuid-2',
          serviceId: 'svc-uuid-2',
          pricingModel: PricingModel.hourly,
          basePrice: '299.00',
          currency: 'INR',
          taxRatePercent: '18.00',
          effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
          effectiveTo: null,
          isActive: true,
        },
      ],
    },
    {
      id: 'svc-uuid-3',
      categoryId: 'cat-uuid-2',
      slug: 'tap-mixer-replacement',
      name: 'Tap & Mixer Replacement',
      shortDescription: 'Replacement and installation of taps or mixers.',
      description: 'PTFE thread sealing and precision mounting for taps and sink mixers.',
      estimatedDurationMinutes: 45,
      minimumDurationMinutes: 30,
      isActive: true,
      deletedAt: null,
      createdAt: new Date('2026-01-03T00:00:00.000Z'),
      updatedAt: new Date('2026-01-03T00:00:00.000Z'),
      category: {
        id: 'cat-uuid-2',
        slug: 'plumbing',
        name: 'Plumbing Solutions',
        iconUrl: 'https://assets.houseboy.in/categories/plumbing.png',
      },
      pricing: [], // Unpriced / pending business approval
    },
  ];

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ============================================================================
  // 1. GET /api/v1/services/categories
  // ============================================================================
  describe('GET /api/v1/services/categories', () => {
    it('should return 200 with all active categories sorted by displayOrder', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce(mockCategories as never);

      const res = await request(app).get('/api/v1/services/categories');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0]).toMatchObject({
        id: 'cat-uuid-1',
        slug: 'cleaning',
        name: 'Cleaning & Housekeeping',
        displayOrder: 1,
        isActive: true,
        servicesCount: 4,
      });
      expect(res.body.data[1]).toMatchObject({
        id: 'cat-uuid-2',
        slug: 'plumbing',
        displayOrder: 2,
      });
    });

    it('should exclude servicesCount when includeServicesCount=false', async () => {
      const categoriesWithoutCount = mockCategories.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        iconUrl: c.iconUrl,
        displayOrder: c.displayOrder,
        isActive: c.isActive,
      }));
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce(categoriesWithoutCount as never);

      const res = await request(app).get('/api/v1/services/categories?includeServicesCount=false');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data[0].servicesCount).toBeUndefined();
    });

    it('should return empty array gracefully when catalogue is empty', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([]);

      const res = await request(app).get('/api/v1/services/categories');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual([]);
    });

    it('should be accessible without authentication header (public endpoint)', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([]);

      const res = await request(app).get('/api/v1/services/categories');

      expect(res.status).toBe(200);
      expect(res.body.error).toBeNull();
    });
  });

  // ============================================================================
  // 2. GET /api/v1/services (Catalogue Listing)
  // ============================================================================
  describe('GET /api/v1/services', () => {
    it('should return paginated active services with metadata', async () => {
      jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(3);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce(mockServices as never);

      const res = await request(app).get('/api/v1/services?page=1&limit=20');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(3);
      expect(res.body.pagination).toMatchObject({
        page: 1,
        limit: 20,
        totalItems: 3,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });

      // Verify pricing serialization
      expect(res.body.data[0]).toMatchObject({
        slug: 'full-home-deep-cleaning',
        basePrice: 2499,
        pricingModel: 'fixed',
        currency: 'INR',
        taxRatePercent: 18,
      });

      // Verify unpriced service has null price without inventing rates
      expect(res.body.data[2]).toMatchObject({
        slug: 'tap-mixer-replacement',
        basePrice: null,
        pricingModel: null,
        taxRatePercent: null,
        currency: 'INR',
      });
    });

    it('should support category filtering by slug', async () => {
      const countSpy = jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(2);
      const findSpy = jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([mockServices[0], mockServices[1]] as never);

      const res = await request(app).get('/api/v1/services?category=cleaning');

      expect(res.status).toBe(200);
      expect(countSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            category: expect.objectContaining({ slug: 'cleaning' }),
          }),
        })
      );
      expect(findSpy).toHaveBeenCalled();
    });

    it('should support category filtering by UUID', async () => {
      const countSpy = jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(1);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([mockServices[2]] as never);

      const res = await request(app).get('/api/v1/services?category=c1f7a28e-5b3d-4c91-9e20-8e1d23a45678');

      expect(res.status).toBe(200);
      expect(countSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            categoryId: 'c1f7a28e-5b3d-4c91-9e20-8e1d23a45678',
          }),
        })
      );
    });

    it('should support search term query', async () => {
      const countSpy = jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(1);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([mockServices[0]] as never);

      const res = await request(app).get('/api/v1/services?search=deep+clean');

      expect(res.status).toBe(200);
      expect(countSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: { contains: 'deep clean' } }),
            ]),
          }),
        })
      );
    });

    it('should reject invalid page parameter with 400 validation error', async () => {
      const res = await request(app).get('/api/v1/services?page=0');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject limit greater than 50 with 400 validation error', async () => {
      const res = await request(app).get('/api/v1/services?limit=100');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid sort field with 400 validation error', async () => {
      const res = await request(app).get('/api/v1/services?sort=unsupportedField');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // 3. GET /api/v1/services/:id (Service Detail)
  // ============================================================================
  describe('GET /api/v1/services/:id', () => {
    it('should return service details by valid UUID with active pricing', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockServices[0] as never);

      const res = await request(app).get('/api/v1/services/svc-uuid-1');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        id: 'svc-uuid-1',
        slug: 'full-home-deep-cleaning',
        name: 'Full Home Deep Cleaning',
        estimatedDurationMinutes: 240,
        minimumDurationMinutes: 180,
        category: {
          id: 'cat-uuid-1',
          slug: 'cleaning',
          name: 'Cleaning & Housekeeping',
        },
        currentPricing: {
          id: 'pricing-uuid-1',
          pricingModel: 'fixed',
          basePrice: 2499,
          currency: 'INR',
          taxRatePercent: 18,
        },
      });
      // Ensure internal database fields are not leaked
      expect(res.body.data.deletedAt).toBeUndefined();
    });

    it('should return service details by valid slug', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockServices[1] as never);

      const res = await request(app).get('/api/v1/services/hourly-housekeeper-assistant');

      expect(res.status).toBe(200);
      expect(res.body.data.slug).toBe('hourly-housekeeper-assistant');
      expect(res.body.data.pricingModel).toBeUndefined(); // pricingModel lives on currentPricing
      expect(res.body.data.currentPricing).toMatchObject({
        pricingModel: 'hourly',
        basePrice: 299,
      });
    });

    it('should return currentPricing: null when no active pricing record exists', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockServices[2] as never);

      const res = await request(app).get('/api/v1/services/tap-mixer-replacement');

      expect(res.status).toBe(200);
      expect(res.body.data.currentPricing).toBeNull();
    });

    it('should return 404 with SERVICE_NOT_FOUND when service does not exist', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app).get('/api/v1/services/non-existent-service');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('SERVICE_NOT_FOUND');
    });

    it('should return 404 when service is inactive or soft-deleted', async () => {
      // Prisma findFirst query enforces isActive: true, deletedAt: null; returns null
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app).get('/api/v1/services/inactive-service');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICE_NOT_FOUND');
    });
  });

  // ============================================================================
  // 4. GET /api/v1/services/popular (Popular Services Algorithm)
  // ============================================================================
  describe('GET /api/v1/services/popular', () => {
    it('should rank services achieving 5-booking threshold above fallback', async () => {
      // Mock groupBy returning svc-uuid-1 with 8 completed bookings and svc-uuid-2 with 3 (below threshold)
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([
        { serviceId: 'svc-uuid-1', _count: { id: 8 } },
        { serviceId: 'svc-uuid-2', _count: { id: 3 } }, // below 5 threshold
      ] as never);

      // Mock findMany for qualified services (svc-uuid-1 has 5-star review)
      jest.spyOn(prisma.service, 'findMany')
        .mockResolvedValueOnce([
          {
            id: 'svc-uuid-1',
            name: 'Full Home Deep Cleaning',
            bookings: [{ review: { rating: 5 } }],
          },
        ] as never)
        // Cold start fallback query for remaining services
        .mockResolvedValueOnce([
          { id: 'svc-uuid-2' },
          { id: 'svc-uuid-3' },
        ] as never)
        // Final full services lookup
        .mockResolvedValueOnce(mockServices as never);

      const res = await request(app).get('/api/v1/services/popular?limit=3');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(3);
      // svc-uuid-1 must be ranked first because it met the >= 5 completed booking threshold
      expect(res.body.data[0].id).toBe('svc-uuid-1');
      expect(res.body.data[0].slug).toBe('full-home-deep-cleaning');
    });

    it('should use average review rating as tie-breaker for identical booking counts', async () => {
      // Both services have 6 completed bookings
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([
        { serviceId: 'svc-uuid-1', _count: { id: 6 } },
        { serviceId: 'svc-uuid-2', _count: { id: 6 } },
      ] as never);

      // svc-uuid-1 has average rating 4.0; svc-uuid-2 has average rating 4.8
      jest.spyOn(prisma.service, 'findMany')
        .mockResolvedValueOnce([
          {
            id: 'svc-uuid-1',
            name: 'Full Home Deep Cleaning',
            bookings: [{ review: { rating: 4 } }],
          },
          {
            id: 'svc-uuid-2',
            name: 'Hourly Housekeeper Assistant',
            bookings: [{ review: { rating: 5 } }, { review: { rating: 4 } }],
          },
        ] as never)
        // Full services lookup
        .mockResolvedValueOnce([mockServices[0], mockServices[1]] as never);

      const res = await request(app).get('/api/v1/services/popular?limit=2');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      // svc-uuid-2 must rank first due to higher average rating (4.5 vs 4.0)
      expect(res.body.data[0].id).toBe('svc-uuid-2');
      expect(res.body.data[1].id).toBe('svc-uuid-1');
    });

    it('should use alphabetical name sort as final tie-breaker', async () => {
      // Both services have 7 completed bookings and identical rating
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([
        { serviceId: 'svc-uuid-2', _count: { id: 7 } },
        { serviceId: 'svc-uuid-1', _count: { id: 7 } },
      ] as never);

      jest.spyOn(prisma.service, 'findMany')
        .mockResolvedValueOnce([
          {
            id: 'svc-uuid-2',
            name: 'Hourly Housekeeper Assistant',
            bookings: [{ review: { rating: 5 } }],
          },
          {
            id: 'svc-uuid-1',
            name: 'Full Home Deep Cleaning',
            bookings: [{ review: { rating: 5 } }],
          },
        ] as never)
        .mockResolvedValueOnce([mockServices[0], mockServices[1]] as never);

      const res = await request(app).get('/api/v1/services/popular?limit=2');

      expect(res.status).toBe(200);
      // Alphabetical: "Full Home Deep Cleaning" comes before "Hourly Housekeeper Assistant"
      expect(res.body.data[0].id).toBe('svc-uuid-1');
      expect(res.body.data[1].id).toBe('svc-uuid-2');
    });

    it('should gracefully fallback to category displayOrder on cold start without fabricating numbers', async () => {
      // Zero completed bookings in DB
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([]);

      // Fallback query selects services ordered by category.displayOrder
      jest.spyOn(prisma.service, 'findMany')
        .mockResolvedValueOnce([
          { id: 'svc-uuid-1' },
          { id: 'svc-uuid-2' },
          { id: 'svc-uuid-3' },
        ] as never)
        .mockResolvedValueOnce(mockServices as never);

      const res = await request(app).get('/api/v1/services/popular?limit=3');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(3);
      // Never fabricate review counts or artificial ratings
      expect(res.body.data[0].rating).toBeUndefined();
      expect(res.body.data[0].reviewCount).toBeUndefined();
    });

    it('should return empty array on cold start if catalogue is completely empty', async () => {
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([]);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([]);

      const res = await request(app).get('/api/v1/services/popular');

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    });

    it('should reject invalid limit parameter with 400 validation error', async () => {
      const res = await request(app).get('/api/v1/services/popular?limit=50');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // 5. Route Shadowing & Security Integrity
  // ============================================================================
  describe('Route Shadowing & Security Integrity', () => {
    it('should NOT treat /popular as a service ID parameter', async () => {
      jest.spyOn(prisma.booking, 'groupBy').mockResolvedValueOnce([]);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([]);

      const res = await request(app).get('/api/v1/services/popular');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should NOT treat /categories as a service ID parameter', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([]);

      const res = await request(app).get('/api/v1/services/categories');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
