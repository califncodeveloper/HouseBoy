import React, { useState } from 'react';
import {
  Search,
  Filter,
  Plus,
  Eye,
  Edit2,
  Power,
  PowerOff,
  Wrench,
  CheckCircle2,
  XCircle,
  Tag,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmActionDialog } from '@/features/bookings/components/ConfirmActionDialog';
import { useToggleServiceStatusMutation } from '../hooks/useAdminServices';
import { extractAdminApiError } from '../api/services.api';
import type {
  AdminCategoryItem,
  AdminServiceSummaryDto,
  PaginationMeta,
} from '@house-boy/shared';

interface ServiceTableProps {
  services: AdminServiceSummaryDto[];
  pagination: PaginationMeta;
  categories: AdminCategoryItem[];
  isLoading: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  selectedCategory: string;
  onCategoryChange: (catId: string) => void;
  selectedStatus: 'all' | 'true' | 'false';
  onStatusChange: (status: 'all' | 'true' | 'false') => void;
  page: number;
  onPageChange: (page: number) => void;
  onAddService: () => void;
  onViewService: (service: AdminServiceSummaryDto) => void;
  onEditService: (service: AdminServiceSummaryDto) => void;
  onManagePricing: (service: AdminServiceSummaryDto) => void;
  onActionSuccess: (message: string) => void;
}

export const ServiceTable: React.FC<ServiceTableProps> = ({
  services,
  pagination,
  categories,
  isLoading,
  search,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedStatus,
  onStatusChange,
  page,
  onPageChange,
  onAddService,
  onViewService,
  onEditService,
  onManagePricing,
  onActionSuccess,
}) => {
  const [targetService, setTargetService] = useState<AdminServiceSummaryDto | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const toggleMutation = useToggleServiceStatusMutation();

  const handleToggleClick = (svc: AdminServiceSummaryDto) => {
    setTargetService(svc);
    setDialogError(null);
    setConfirmOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!targetService) return;
    try {
      const newStatus = !targetService.isActive;
      await toggleMutation.mutateAsync({
        id: targetService.id,
        isActive: newStatus,
      });
      onActionSuccess(
        `Service "${targetService.name}" is now ${newStatus ? 'Active' : 'Inactive'}.`
      );
      setConfirmOpen(false);
      setTargetService(null);
    } catch (err) {
      setDialogError(extractAdminApiError(err, 'Failed to update service status.'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
            <Input
              type="text"
              placeholder="Search services by name or description..."
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-9 rounded-md border border-[#E1E5EA] bg-white px-2.5 py-1 text-xs text-[#182230] shadow-sm focus:border-[#1746A2] focus:outline-none focus:ring-1 focus:ring-[#1746A2]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value as 'all' | 'true' | 'false')}
            className="h-9 rounded-md border border-[#E1E5EA] bg-white px-2.5 py-1 text-xs text-[#182230] shadow-sm focus:border-[#1746A2] focus:outline-none focus:ring-1 focus:ring-[#1746A2]"
          >
            <option value="all">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>

          <Button
            size="sm"
            onClick={onAddService}
            className="gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs h-9"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </Button>
        </div>
      </div>

      {/* Services Table */}
      <div className="overflow-hidden rounded-xl border border-[#E1E5EA] bg-white shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E1E5EA] bg-[#F8F9FA] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              <th className="py-3 px-4">Service</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Duration</th>
              <th className="py-3 px-4">Pricing Model</th>
              <th className="py-3 px-4">Current Rate</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E5EA] text-sm text-[#182230]">
            {isLoading ? (
              [1, 2, 3, 4].map((i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={7} className="py-4 px-4 text-center text-xs text-[#64748B]">
                    Loading services...
                  </td>
                </tr>
              ))
            ) : services.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 px-4 text-center">
                  <div className="flex flex-col items-center justify-center">
                    <Wrench className="h-8 w-8 text-[#64748B] mb-2" />
                    <p className="font-semibold text-sm text-[#182230]">No services found</p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Try adjusting filters or click &quot;Add Service&quot; to register a service.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              services.map((svc) => (
                <tr key={svc.id} className="hover:bg-[#F8F9FA]/60 transition-colors">
                  <td className="py-3.5 px-4">
                    <div>
                      <span className="font-semibold text-sm text-[#182230] hover:text-[#1746A2] cursor-pointer" onClick={() => onViewService(svc)}>
                        {svc.name}
                      </span>
                      <p className="font-mono text-[11px] text-[#64748B]">{svc.slug}</p>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge variant="outline" className="text-xs text-slate-700 bg-slate-50 font-normal">
                      {svc.categoryName}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#64748B]">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#1746A2]" />
                      <span>{svc.estimatedDurationMinutes}m (min {svc.minimumDurationMinutes}m)</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs capitalize text-[#182230]">
                    {svc.pricingModel ? (
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[#1746A2] font-medium text-[11px]">
                        {svc.pricingModel.replace('_', ' ')}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-sm font-semibold text-[#182230]">
                    {svc.basePrice !== null ? (
                      <div>
                        <span>₹{svc.basePrice.toFixed(2)}</span>
                        {svc.taxRatePercent !== null && (
                          <span className="text-[10px] text-[#64748B] ml-1 font-normal">
                            (+{svc.taxRatePercent}%)
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-normal text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Rate pending
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {svc.isActive ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1 text-[11px]">
                        <CheckCircle2 className="h-3 w-3" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-slate-500 bg-slate-50 gap-1 text-[11px]">
                        <XCircle className="h-3 w-3" /> Inactive
                      </Badge>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onViewService(svc)}
                        className="h-8 w-8 text-[#64748B] hover:text-[#182230]"
                        title="View Full Details"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onManagePricing(svc)}
                        className="h-8 w-8 text-[#1746A2] hover:bg-blue-50"
                        title="Manage Pricing Tiers"
                      >
                        <Tag className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditService(svc)}
                        className="h-8 w-8 text-[#64748B] hover:text-[#182230]"
                        title="Edit Service"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggleClick(svc)}
                        className={`h-8 w-8 ${
                          svc.isActive
                            ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                            : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title={svc.isActive ? 'Deactivate Service' : 'Activate Service'}
                      >
                        {svc.isActive ? (
                          <PowerOff className="h-3.5 w-3.5" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E1E5EA] bg-[#F8F9FA] px-4 py-3">
            <span className="text-xs text-[#64748B]">
              Showing {services.length} of {pagination.totalItems} services
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasPrevPage}
                onClick={() => onPageChange(page - 1)}
                className="h-7 px-2 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <span className="text-xs text-[#182230] px-2 font-medium">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage}
                onClick={() => onPageChange(page + 1)}
                className="h-7 px-2 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog before service deactivation */}
      {targetService && (
        <ConfirmActionDialog
          open={confirmOpen}
          title={
            targetService.isActive
              ? `Deactivate "${targetService.name}"?`
              : `Activate "${targetService.name}"?`
          }
          description={
            targetService.isActive
              ? `Deactivating this service will immediately hide it from customer search, categories, and booking workflows. Existing bookings remain unaffected.`
              : `Activating this service will make it bookable by customers in the app.`
          }
          confirmLabel={targetService.isActive ? 'Deactivate' : 'Activate'}
          confirmVariant={targetService.isActive ? 'destructive' : 'default'}
          isSubmitting={toggleMutation.isPending}
          errorMessage={dialogError}
          onConfirm={handleConfirmToggle}
          onCancel={() => {
            setConfirmOpen(false);
            setTargetService(null);
          }}
        />
      )}
    </div>
  );
};
