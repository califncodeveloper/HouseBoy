import React, { useState } from 'react';
import {
  Wrench,
  Layers,
  Plus,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Tag,
  DollarSign,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useAdminCategoriesQuery,
  useAdminServicesQuery,
  useAdminServiceDetailQuery,
} from '../hooks/useAdminServices';
import { CategoryTable } from '../components/CategoryTable';
import { ServiceTable } from '../components/ServiceTable';
import { CategoryFormModal } from '../components/CategoryFormModal';
import { ServiceFormModal } from '../components/ServiceFormModal';
import { ServiceDetailModal } from '../components/ServiceDetailModal';
import { ServicePricingModal } from '../components/ServicePricingModal';
import type {
  AdminCategoryItem,
  AdminServiceSummaryDto,
  AdminServiceDetailDto,
} from '@house-boy/shared';

type ActiveTab = 'services' | 'categories';

export const ServicesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('services');

  // Search & Filters for Services
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = useState(1);

  // Success Notification Banner
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Modals state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategoryItem | null>(null);

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<AdminServiceDetailDto | null>(null);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [viewingServiceId, setViewingServiceId] = useState<string | null>(null);

  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [pricingService, setPricingService] = useState<{ id: string; name: string } | null>(null);

  // Queries
  const {
    data: categories = [],
    isLoading: isCategoriesLoading,
  } = useAdminCategoriesQuery('all');

  const {
    data: servicesResult,
    isLoading: isServicesLoading,
  } = useAdminServicesQuery({
    page,
    limit: 15,
    search: search.trim() || undefined,
    categoryId: selectedCategory || undefined,
    isActive: selectedStatus,
  });

  const services = servicesResult?.items ?? [];
  const pagination = servicesResult?.pagination ?? {
    page: 1,
    limit: 15,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const { data: fullDetailForEdit } = useAdminServiceDetailQuery(
    editingService?.id ?? null
  );

  const showSuccess = (msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => {
      setSuccessBanner((current) => (current === msg ? null : current));
    }, 5000);
  };

  // Quick stats
  const totalCategories = categories.length;
  const activeCategories = categories.filter((c) => c.isActive).length;
  const totalServices = pagination.totalItems;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-[#182230]">
            Service Catalogue & Rate Cards
          </h1>
          <p className="text-sm text-[#64748B]">
            Configure bookable home services, categories, duration standards, and approved pricing tiers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingCategory(null);
              setCategoryModalOpen(true);
            }}
            className="gap-1.5 text-xs text-[#182230] border-[#E1E5EA] hover:bg-[#F8F9FA]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setEditingService(null);
              setServiceModalOpen(true);
            }}
            className="gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </Button>
        </div>
      </div>

      {/* Success Banner */}
      {successBanner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-600 hover:text-emerald-800"
          >
            ×
          </button>
        </div>
      )}

      {/* Metric Stat Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="border-[#E1E5EA] shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Total Categories
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold font-heading text-[#182230]">
                {totalCategories}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                {activeCategories} active
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E1E5EA] shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Total Services
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold font-heading text-[#1746A2]">
                {totalServices}
              </span>
              <span className="text-xs text-[#64748B]">catalogue items</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E1E5EA] shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Pilot City
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-sm font-bold font-heading text-[#182230]">Chennai, TN</span>
              <Badge variant="outline" className="text-[10px] text-blue-700 bg-blue-50 border-blue-200">
                12 PINs
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E1E5EA] shadow-sm">
          <CardContent className="p-4">
            <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
              Pricing Integrity
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xs font-bold text-emerald-700">Strict Rate Cards</span>
              <span className="text-[10px] text-slate-500">Zero Fake Prices</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="border-b border-[#E1E5EA]">
        <nav className="flex space-x-6" aria-label="Tabs">
          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'services'
                ? 'border-[#1746A2] text-[#1746A2]'
                : 'border-transparent text-[#64748B] hover:border-slate-300 hover:text-[#182230]'
            }`}
          >
            <Wrench className="h-4 w-4" />
            Bookable Services ({totalServices})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'categories'
                ? 'border-[#1746A2] text-[#1746A2]'
                : 'border-transparent text-[#64748B] hover:border-slate-300 hover:text-[#182230]'
            }`}
          >
            <Layers className="h-4 w-4" />
            Service Categories ({totalCategories})
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'services' ? (
        <ServiceTable
          services={services}
          pagination={pagination}
          categories={categories}
          isLoading={isServicesLoading}
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          selectedCategory={selectedCategory}
          onCategoryChange={(catId) => {
            setSelectedCategory(catId);
            setPage(1);
          }}
          selectedStatus={selectedStatus}
          onStatusChange={(st) => {
            setSelectedStatus(st);
            setPage(1);
          }}
          page={page}
          onPageChange={setPage}
          onAddService={() => {
            setEditingService(null);
            setServiceModalOpen(true);
          }}
          onViewService={(svc) => {
            setViewingServiceId(svc.id);
            setDetailModalOpen(true);
          }}
          onEditService={(svc) => {
            setEditingService({
              id: svc.id,
              categoryId: svc.categoryId,
              slug: svc.slug,
              name: svc.name,
              shortDescription: svc.shortDescription,
              description: svc.description,
              estimatedDurationMinutes: svc.estimatedDurationMinutes,
              minimumDurationMinutes: svc.minimumDurationMinutes,
              isActive: svc.isActive,
              createdAt: svc.createdAt,
              updatedAt: svc.updatedAt,
              category: {
                id: svc.categoryId,
                slug: svc.categorySlug,
                name: svc.categoryName,
                iconUrl: null,
              },
              currentPricing: null,
              pricingHistory: [],
              workerCount: 0,
              completedBookingsCount: 0,
            });
            setServiceModalOpen(true);
          }}
          onManagePricing={(svc) => {
            setPricingService({ id: svc.id, name: svc.name });
            setPricingModalOpen(true);
          }}
          onActionSuccess={showSuccess}
        />
      ) : (
        <CategoryTable
          categories={categories}
          isLoading={isCategoriesLoading}
          onAddCategory={() => {
            setEditingCategory(null);
            setCategoryModalOpen(true);
          }}
          onEditCategory={(cat) => {
            setEditingCategory(cat);
            setCategoryModalOpen(true);
          }}
          onActionSuccess={showSuccess}
        />
      )}

      {/* Category Modal (Create / Edit) */}
      <CategoryFormModal
        open={categoryModalOpen}
        category={editingCategory}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSuccess={showSuccess}
      />

      {/* Service Modal (Create / Edit) */}
      <ServiceFormModal
        open={serviceModalOpen}
        service={fullDetailForEdit || editingService}
        categories={categories}
        onClose={() => {
          setServiceModalOpen(false);
          setEditingService(null);
        }}
        onSuccess={showSuccess}
      />

      {/* Service Detail Modal */}
      <ServiceDetailModal
        serviceId={viewingServiceId}
        onClose={() => {
          setDetailModalOpen(false);
          setViewingServiceId(null);
        }}
        onEdit={() => {
          setDetailModalOpen(false);
          setServiceModalOpen(true);
        }}
        onOpenPricing={() => {
          if (viewingServiceId) {
            const current = services.find((s) => s.id === viewingServiceId);
            setPricingService({
              id: viewingServiceId,
              name: current?.name || 'Selected Service',
            });
            setPricingModalOpen(true);
          }
        }}
      />

      {/* Service Pricing Modal */}
      <ServicePricingModal
        open={pricingModalOpen}
        serviceId={pricingService?.id ?? null}
        serviceName={pricingService?.name ?? ''}
        onClose={() => {
          setPricingModalOpen(false);
          setPricingService(null);
        }}
        onSuccess={showSuccess}
      />
    </div>
  );
};
