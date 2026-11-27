import { validateCatalogueRows, type CatalogueRowInput } from '../../prisma/seeds/validate-catalogue.js';

describe('validateCatalogueRows', () => {
  const validRow: CatalogueRowInput = {
    categoryName: 'Cleaning & Housekeeping',
    categorySlug: 'cleaning',
    serviceName: 'Bathroom Deep Clean',
    slug: 'bathroom-deep-clean',
    description: 'Tile descaling and WC sanitization.',
    pricingModel: 'fixed',
    basePrice: 499,
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 60,
    image: 'https://assets.houseboy.in/services/bathroom.png',
    status: 'active',
  };

  it('passes for a valid catalogue row', () => {
    const result = validateCatalogueRows([validRow]);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('flags missing required fields', () => {
    const result = validateCatalogueRows([
      {
        ...validRow,
        serviceName: '',
        basePrice: '',
      },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.code)).toEqual(
      expect.arrayContaining(['MISSING_REQUIRED_FIELD'])
    );
  });

  it('flags duplicate service slugs', () => {
    const result = validateCatalogueRows([validRow, { ...validRow, serviceName: 'Duplicate' }]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'DUPLICATE_SERVICE_SLUG')).toBe(true);
  });

  it('flags conflicting duplicate categories', () => {
    const result = validateCatalogueRows([
      validRow,
      {
        ...validRow,
        slug: 'kitchen-degreasing',
        serviceName: 'Kitchen Degreasing',
        categorySlug: 'cleaning-2',
      },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'DUPLICATE_CATEGORY')).toBe(true);
  });

  it('flags invalid pricing models', () => {
    const result = validateCatalogueRows([{ ...validRow, pricingModel: 'subscription' }]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_PRICING_MODEL')).toBe(true);
  });

  it('flags negative prices', () => {
    const result = validateCatalogueRows([{ ...validRow, basePrice: -100 }]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'NEGATIVE_PRICE')).toBe(true);
  });

  it('flags invalid image references', () => {
    const result = validateCatalogueRows([{ ...validRow, image: 'not-a-valid-image-ref' }]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_IMAGE_REFERENCE')).toBe(true);
  });
});
