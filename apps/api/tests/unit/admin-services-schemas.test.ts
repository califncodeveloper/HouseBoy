import {
  adminCreateCategorySchema,
  adminUpdateCategorySchema,
  adminCreateServiceSchema,
  adminUpdateServiceSchema,
  adminCreatePricingSchema,
  adminUpdatePricingSchema,
  PricingModel,
} from '@house-boy/shared';

describe('Admin Service Management Schemas (Unit)', () => {
  describe('adminCreateCategorySchema', () => {
    it('validates a correct category payload', () => {
      const valid = {
        name: 'Electrical Repairs',
        description: 'Wiring and switchboard works',
        displayOrder: 1,
        isActive: true,
      };
      const res = adminCreateCategorySchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects category name shorter than 2 characters', () => {
      const invalid = { name: 'E' };
      const res = adminCreateCategorySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects invalid slug format with spaces or uppercase', () => {
      const invalid = { name: 'Electrical', slug: 'Invalid Slug' };
      const res = adminCreateCategorySchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('adminCreateServiceSchema', () => {
    it('validates a correct service payload with initial pricing', () => {
      const valid = {
        categoryId: '11111111-1111-4111-8111-111111111111',
        name: 'Ceiling Fan Installation',
        estimatedDurationMinutes: 45,
        minimumDurationMinutes: 30,
        initialPricing: {
          pricingModel: PricingModel.FIXED,
          basePrice: 249,
          currency: 'INR',
          taxRatePercent: 18,
        },
      };
      const res = adminCreateServiceSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects invalid categoryId that is not a UUID', () => {
      const invalid = {
        categoryId: 'not-a-uuid',
        name: 'Ceiling Fan Installation',
      };
      const res = adminCreateServiceSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects negative base price in initial pricing', () => {
      const invalid = {
        categoryId: '11111111-1111-4111-8111-111111111111',
        name: 'Ceiling Fan Installation',
        initialPricing: {
          pricingModel: PricingModel.FIXED,
          basePrice: -50,
        },
      };
      const res = adminCreateServiceSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('adminCreatePricingSchema', () => {
    it('validates correct pricing input', () => {
      const valid = {
        pricingModel: PricingModel.HOURLY,
        basePrice: 350,
        currency: 'INR',
        taxRatePercent: 18,
      };
      const res = adminCreatePricingSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects negative basePrice', () => {
      const invalid = {
        pricingModel: PricingModel.FIXED,
        basePrice: -100,
      };
      const res = adminCreatePricingSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });
});
