import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { PrismaClient } from '@prisma/client';
import {
  seedCategories,
  approvedCategories,
  type CategorySeedItem,
} from '../../prisma/seeds/categories.js';
import {
  seedServices,
  approvedServices,
  type ServiceSeedItem,
} from '../../prisma/seeds/services.js';
import {
  seedPricing,
  approvedPricing,
  type PricingSeedItem,
} from '../../prisma/seeds/pricing.js';

describe('Database Seeding Modules', () => {
  let mockPrisma: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma = {
      serviceCategory: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      service: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      servicePricing: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $disconnect: jest.fn(),
    } as unknown as PrismaClient;
  });

  describe('Approved Initial Catalogue (Stage 8.4.5)', () => {
    it('approvedCategories should contain the 6 approved MVP categories', () => {
      expect(approvedCategories).toHaveLength(6);
      expect(approvedCategories.map((c) => c.slug)).toEqual([
        'cleaning',
        'plumbing',
        'electrical',
        'appliance-repair',
        'carpentry',
        'painting',
      ]);
    });

    it('approvedServices should contain the 20 approved MVP services', () => {
      expect(approvedServices).toHaveLength(20);
    });

    it('approvedPricing should remain empty pending pricing sign-off', () => {
      expect(approvedPricing).toHaveLength(0);
    });

    it('seedCategories with default array should seed 6 categories on clean DB', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValue(null);
      mockPrisma.serviceCategory.create.mockResolvedValue({ id: 'cat-id' });
      const result = await seedCategories(mockPrisma);
      expect(result).toEqual({ seeded: 6, skipped: 0, totalApproved: 6 });
      expect(mockPrisma.serviceCategory.create).toHaveBeenCalledTimes(6);
    });

    it('seedServices with default array should seed 20 services when categories exist', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValue({ id: 'parent-cat-id' });
      mockPrisma.service.findUnique.mockResolvedValue(null);
      mockPrisma.service.create.mockResolvedValue({ id: 'svc-id' });
      const result = await seedServices(mockPrisma);
      expect(result).toEqual({ seeded: 20, skipped: 0, totalApproved: 20 });
      expect(mockPrisma.service.create).toHaveBeenCalledTimes(20);
    });

    it('seedPricing with default array should create 0 records', async () => {
      const result = await seedPricing(mockPrisma);
      expect(result).toEqual({ seeded: 0, skipped: 0, totalApproved: 0 });
      expect(mockPrisma.servicePricing.create).not.toHaveBeenCalled();
      expect(mockPrisma.servicePricing.update).not.toHaveBeenCalled();
    });
  });

  describe('seedCategories Idempotency', () => {
    const testCategories: CategorySeedItem[] = [
      {
        slug: 'home-cleaning',
        name: 'Home Cleaning',
        description: 'Comprehensive cleaning',
        displayOrder: 1,
      },
    ];

    it('should create new category when it does not exist', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValueOnce(null);
      mockPrisma.serviceCategory.create.mockResolvedValueOnce({
        id: 'cat-1',
        ...testCategories[0],
      });

      const result = await seedCategories(mockPrisma, testCategories);

      expect(result).toEqual({ seeded: 1, skipped: 0, totalApproved: 1 });
      expect(mockPrisma.serviceCategory.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.serviceCategory.update).not.toHaveBeenCalled();
    });

    it('should update existing category idempotently without re-creating', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        slug: 'home-cleaning',
        name: 'Old Name',
      });
      mockPrisma.serviceCategory.update.mockResolvedValueOnce({
        id: 'cat-1',
        ...testCategories[0],
      });

      const result = await seedCategories(mockPrisma, testCategories);

      expect(result).toEqual({ seeded: 0, skipped: 1, totalApproved: 1 });
      expect(mockPrisma.serviceCategory.create).not.toHaveBeenCalled();
      expect(mockPrisma.serviceCategory.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('seedServices Idempotency', () => {
    const testServices: ServiceSeedItem[] = [
      {
        categorySlug: 'home-cleaning',
        slug: 'deep-cleaning',
        name: 'Deep Cleaning',
        estimatedDurationMinutes: 120,
      },
    ];

    it('should skip service when parent category does not exist', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValueOnce(null);

      const result = await seedServices(mockPrisma, testServices);

      expect(result).toEqual({ seeded: 0, skipped: 0, totalApproved: 1 });
      expect(mockPrisma.service.create).not.toHaveBeenCalled();
    });

    it('should create service when parent category exists and service is new', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        slug: 'home-cleaning',
      });
      mockPrisma.service.findUnique.mockResolvedValueOnce(null);
      mockPrisma.service.create.mockResolvedValueOnce({
        id: 'svc-1',
        categoryId: 'cat-1',
        ...testServices[0],
      });

      const result = await seedServices(mockPrisma, testServices);

      expect(result).toEqual({ seeded: 1, skipped: 0, totalApproved: 1 });
      expect(mockPrisma.service.create).toHaveBeenCalledTimes(1);
    });

    it('should update service idempotently when it already exists', async () => {
      mockPrisma.serviceCategory.findUnique.mockResolvedValueOnce({
        id: 'cat-1',
        slug: 'home-cleaning',
      });
      mockPrisma.service.findUnique.mockResolvedValueOnce({
        id: 'svc-1',
        slug: 'deep-cleaning',
      });
      mockPrisma.service.update.mockResolvedValueOnce({
        id: 'svc-1',
      });

      const result = await seedServices(mockPrisma, testServices);

      expect(result).toEqual({ seeded: 0, skipped: 1, totalApproved: 1 });
      expect(mockPrisma.service.create).not.toHaveBeenCalled();
      expect(mockPrisma.service.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('seedPricing Idempotency', () => {
    const testPricing: PricingSeedItem[] = [
      {
        serviceSlug: 'deep-cleaning',
        basePrice: '1499.00',
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      },
    ];

    it('should skip pricing when service does not exist', async () => {
      mockPrisma.service.findUnique.mockResolvedValueOnce(null);

      const result = await seedPricing(mockPrisma, testPricing);

      expect(result).toEqual({ seeded: 0, skipped: 0, totalApproved: 1 });
      expect(mockPrisma.servicePricing.create).not.toHaveBeenCalled();
    });

    it('should create pricing when service exists and pricing is new', async () => {
      mockPrisma.service.findUnique.mockResolvedValueOnce({
        id: 'svc-1',
        slug: 'deep-cleaning',
      });
      mockPrisma.servicePricing.findFirst.mockResolvedValueOnce(null);
      mockPrisma.servicePricing.create.mockResolvedValueOnce({
        id: 'prc-1',
        serviceId: 'svc-1',
      });

      const result = await seedPricing(mockPrisma, testPricing);

      expect(result).toEqual({ seeded: 1, skipped: 0, totalApproved: 1 });
      expect(mockPrisma.servicePricing.create).toHaveBeenCalledTimes(1);
    });

    it('should update pricing idempotently when it already exists', async () => {
      mockPrisma.service.findUnique.mockResolvedValueOnce({
        id: 'svc-1',
        slug: 'deep-cleaning',
      });
      mockPrisma.servicePricing.findFirst.mockResolvedValueOnce({
        id: 'prc-1',
        serviceId: 'svc-1',
      });
      mockPrisma.servicePricing.update.mockResolvedValueOnce({
        id: 'prc-1',
      });

      const result = await seedPricing(mockPrisma, testPricing);

      expect(result).toEqual({ seeded: 0, skipped: 1, totalApproved: 1 });
      expect(mockPrisma.servicePricing.create).not.toHaveBeenCalled();
      expect(mockPrisma.servicePricing.update).toHaveBeenCalledTimes(1);
    });
  });
});
