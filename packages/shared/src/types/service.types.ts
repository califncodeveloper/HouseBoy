import { PricingModel } from '../enums/pricing-model.enum';
import { PaginationMeta } from './api.types';

export interface ServiceCategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  servicesCount?: number;
}

export interface ServicePricingSummary {
  id: string;
  pricingModel: PricingModel;
  basePrice: number;
  currency: string;
  taxRatePercent: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface ServiceSummary {
  id: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  pricingModel: PricingModel | null;
  basePrice: number | null;
  currency: string;
  taxRatePercent: number | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface ServiceDetail {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    slug: string;
    name: string;
    iconUrl: string | null;
  };
  currentPricing: ServicePricingSummary | null;
}

export interface PopularServiceItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  estimatedDurationMinutes: number;
  pricingModel: PricingModel | null;
  basePrice: number | null;
  currency: string;
  imageUrl: string | null;
}

// ============================================================================
// Stage 8.4.4: Admin Service Management DTOs
// ============================================================================

export interface AdminCategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  servicesCount: number;
  activeServicesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCreateCategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  iconUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface AdminUpdateCategoryInput {
  name?: string;
  slug?: string;
  description?: string | null;
  iconUrl?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface AdminServiceSummaryDto {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  pricingModel: PricingModel | null;
  basePrice: number | null;
  currency: string;
  taxRatePercent: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPricingItemDto {
  id: string;
  serviceId: string;
  pricingModel: PricingModel;
  basePrice: number;
  currency: string;
  taxRatePercent: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminServiceDetailDto {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  estimatedDurationMinutes: number;
  minimumDurationMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    slug: string;
    name: string;
    iconUrl: string | null;
  };
  currentPricing: AdminPricingItemDto | null;
  pricingHistory: AdminPricingItemDto[];
  workerCount: number;
  completedBookingsCount: number;
}

export interface AdminCreateServiceInput {
  categoryId: string;
  name: string;
  slug?: string;
  shortDescription?: string | null;
  description?: string | null;
  estimatedDurationMinutes?: number;
  minimumDurationMinutes?: number;
  isActive?: boolean;
  initialPricing?: {
    pricingModel: PricingModel;
    basePrice: number;
    currency?: string;
    taxRatePercent?: number;
    effectiveFrom?: string;
    effectiveTo?: string | null;
  };
}

export interface AdminUpdateServiceInput {
  categoryId?: string;
  name?: string;
  slug?: string;
  shortDescription?: string | null;
  description?: string | null;
  estimatedDurationMinutes?: number;
  minimumDurationMinutes?: number;
  isActive?: boolean;
}

export interface AdminCreatePricingInput {
  pricingModel: PricingModel;
  basePrice: number;
  currency?: string;
  taxRatePercent?: number;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  isActive?: boolean;
}

export interface AdminUpdatePricingInput {
  basePrice?: number;
  currency?: string;
  taxRatePercent?: number;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  isActive?: boolean;
}

export interface AdminServicesListResult {
  items: AdminServiceSummaryDto[];
  pagination: PaginationMeta;
}

