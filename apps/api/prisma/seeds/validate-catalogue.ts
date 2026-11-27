import { PricingModel } from '@prisma/client';

export interface CatalogueRowInput {
  categoryName: string;
  categorySlug?: string;
  serviceName: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  pricingModel: string;
  basePrice: string | number;
  currency?: string;
  taxRatePercent?: string | number;
  estimatedDurationMinutes: string | number;
  minimumDurationMinutes?: string | number;
  image?: string;
  status: string;
}

export interface ValidationIssue {
  row: number;
  field: string;
  code:
    | 'MISSING_REQUIRED_FIELD'
    | 'DUPLICATE_CATEGORY'
    | 'DUPLICATE_SERVICE_SLUG'
    | 'INVALID_SLUG_FORMAT'
    | 'INVALID_PRICING_MODEL'
    | 'INVALID_PRICE'
    | 'NEGATIVE_PRICE'
    | 'INVALID_DURATION'
    | 'INVALID_IMAGE_REFERENCE'
    | 'INVALID_STATUS';
  message: string;
}

export interface CatalogueValidationResult {
  valid: boolean;
  totalRows: number;
  errors: ValidationIssue[];
}

const VALID_PRICING_MODELS = new Set<string>(Object.values(PricingModel));
const VALID_STATUSES = new Set<string>(['active', 'inactive']);
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTP_URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const ASSET_REF_REGEX = /^(?:assets|images)\/[a-zA-Z0-9_./-]+\.(?:png|jpg|jpeg|webp|svg)$/i;

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || String(value).trim() === '';
}

function isValidImageReference(value: string): boolean {
  const trimmed = value.trim();
  return HTTP_URL_REGEX.test(trimmed) || ASSET_REF_REGEX.test(trimmed);
}

/**
 * Validates a list of service catalogue rows against Prisma schema constraints
 * and House Boy business rules before database seeding.
 */
export function validateCatalogueRows(rows: CatalogueRowInput[]): CatalogueValidationResult {
  const errors: ValidationIssue[] = [];
  const seenSlugs = new Set<string>();
  // Track categoryName -> categorySlug to detect conflicting/duplicate category definitions
  const categoryNameToSlug = new Map<string, string>();
  const categorySlugToName = new Map<string, string>();

  rows.forEach((row, index) => {
    const rowNum = index + 1;

    // 1. Required fields
    const requiredFields: Array<{ key: keyof CatalogueRowInput; label: string }> = [
      { key: 'categoryName', label: 'Category Name' },
      { key: 'serviceName', label: 'Service Name' },
      { key: 'slug', label: 'Slug' },
      { key: 'description', label: 'Description' },
      { key: 'pricingModel', label: 'Pricing Model' },
      { key: 'basePrice', label: 'Base Price' },
      { key: 'estimatedDurationMinutes', label: 'Duration' },
      { key: 'status', label: 'Status' },
    ];

    for (const { key, label } of requiredFields) {
      if (isBlank(row[key])) {
        errors.push({
          row: rowNum,
          field: key,
          code: 'MISSING_REQUIRED_FIELD',
          message: `${label} (${key}) is required.`,
        });
      }
    }

    // 2. Duplicate / conflicting category detection
    if (!isBlank(row.categoryName)) {
      const normalizedCatName = row.categoryName.trim().toLowerCase();
      const normalizedCatSlug = (
        row.categorySlug?.trim() ||
        normalizedCatName.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      ).toLowerCase();

      const existingSlugForName = categoryNameToSlug.get(normalizedCatName);
      if (existingSlugForName && existingSlugForName !== normalizedCatSlug) {
        errors.push({
          row: rowNum,
          field: 'categorySlug',
          code: 'DUPLICATE_CATEGORY',
          message: `Category '${row.categoryName.trim()}' maps to conflicting slugs ('${existingSlugForName}' vs '${normalizedCatSlug}').`,
        });
      } else {
        categoryNameToSlug.set(normalizedCatName, normalizedCatSlug);
      }

      const existingNameForSlug = categorySlugToName.get(normalizedCatSlug);
      if (existingNameForSlug && existingNameForSlug !== normalizedCatName) {
        errors.push({
          row: rowNum,
          field: 'categoryName',
          code: 'DUPLICATE_CATEGORY',
          message: `Category slug '${normalizedCatSlug}' is duplicated across different category names.`,
        });
      } else {
        categorySlugToName.set(normalizedCatSlug, normalizedCatName);
      }
    }

    // 3. Slug format & duplicate service slug
    if (!isBlank(row.slug)) {
      const normalizedSlug = row.slug.trim().toLowerCase();
      if (normalizedSlug.length > 80 || !SLUG_REGEX.test(normalizedSlug)) {
        errors.push({
          row: rowNum,
          field: 'slug',
          code: 'INVALID_SLUG_FORMAT',
          message: `Service slug '${row.slug}' must be lowercase kebab-case and at most 80 characters.`,
        });
      } else if (seenSlugs.has(normalizedSlug)) {
        errors.push({
          row: rowNum,
          field: 'slug',
          code: 'DUPLICATE_SERVICE_SLUG',
          message: `Duplicate service slug '${normalizedSlug}'.`,
        });
      } else {
        seenSlugs.add(normalizedSlug);
      }
    }

    // 4. Pricing model enum validation
    if (!isBlank(row.pricingModel)) {
      const normalizedModel = row.pricingModel.trim().toLowerCase();
      if (!VALID_PRICING_MODELS.has(normalizedModel)) {
        errors.push({
          row: rowNum,
          field: 'pricingModel',
          code: 'INVALID_PRICING_MODEL',
          message: `Invalid pricing model '${row.pricingModel}'. Expected one of: ${Array.from(VALID_PRICING_MODELS).join(', ')}.`,
        });
      }
    }

    // 5. Base price validation (numeric, >= 0)
    if (!isBlank(row.basePrice)) {
      const numericPrice = Number(row.basePrice);
      if (!Number.isFinite(numericPrice)) {
        errors.push({
          row: rowNum,
          field: 'basePrice',
          code: 'INVALID_PRICE',
          message: `Base price '${row.basePrice}' must be a valid finite number.`,
        });
      } else if (numericPrice < 0) {
        errors.push({
          row: rowNum,
          field: 'basePrice',
          code: 'NEGATIVE_PRICE',
          message: `Base price '${row.basePrice}' cannot be negative.`,
        });
      }
    }

    // 6. Duration validation
    if (!isBlank(row.estimatedDurationMinutes)) {
      const est = Number(row.estimatedDurationMinutes);
      if (!Number.isInteger(est) || est <= 0) {
        errors.push({
          row: rowNum,
          field: 'estimatedDurationMinutes',
          code: 'INVALID_DURATION',
          message: `Estimated duration '${row.estimatedDurationMinutes}' must be a positive integer (minutes).`,
        });
      } else if (!isBlank(row.minimumDurationMinutes)) {
        const min = Number(row.minimumDurationMinutes);
        if (!Number.isInteger(min) || min <= 0 || min > est) {
          errors.push({
            row: rowNum,
            field: 'minimumDurationMinutes',
            code: 'INVALID_DURATION',
            message: `Minimum duration '${row.minimumDurationMinutes}' must be a positive integer <= estimated duration (${est}).`,
          });
        }
      }
    }

    // 7. Image reference validation (optional field)
    if (!isBlank(row.image) && !isValidImageReference(String(row.image))) {
      errors.push({
        row: rowNum,
        field: 'image',
        code: 'INVALID_IMAGE_REFERENCE',
        message: `Image reference '${row.image}' must be a valid http(s) URL or asset path (assets/... or images/...).`,
      });
    }

    // 8. Status validation
    if (!isBlank(row.status)) {
      const normalizedStatus = row.status.trim().toLowerCase();
      if (!VALID_STATUSES.has(normalizedStatus)) {
        errors.push({
          row: rowNum,
          field: 'status',
          code: 'INVALID_STATUS',
          message: `Status '${row.status}' must be 'active' or 'inactive'.`,
        });
      }
    }
  });

  return {
    valid: errors.length === 0,
    totalRows: rows.length,
    errors,
  };
}
