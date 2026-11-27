import React, { useState } from 'react';
import {
  Edit2,
  Power,
  PowerOff,
  Layers,
  CheckCircle2,
  XCircle,
  Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/features/bookings/components/ConfirmActionDialog';
import { useToggleCategoryStatusMutation } from '../hooks/useAdminServices';
import { extractAdminApiError } from '../api/services.api';
import type { AdminCategoryItem } from '@house-boy/shared';

interface CategoryTableProps {
  categories: AdminCategoryItem[];
  isLoading: boolean;
  onAddCategory: () => void;
  onEditCategory: (category: AdminCategoryItem) => void;
  onActionSuccess: (message: string) => void;
}

export const CategoryTable: React.FC<CategoryTableProps> = ({
  categories,
  isLoading,
  onAddCategory,
  onEditCategory,
  onActionSuccess,
}) => {
  const [targetCategory, setTargetCategory] = useState<AdminCategoryItem | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const toggleMutation = useToggleCategoryStatusMutation();

  const handleToggleClick = (category: AdminCategoryItem) => {
    setTargetCategory(category);
    setDialogError(null);
    setConfirmOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!targetCategory) return;
    try {
      const newStatus = !targetCategory.isActive;
      await toggleMutation.mutateAsync({
        id: targetCategory.id,
        isActive: newStatus,
      });
      onActionSuccess(
        `Category "${targetCategory.name}" is now ${newStatus ? 'Active' : 'Inactive'}.`
      );
      setConfirmOpen(false);
      setTargetCategory(null);
    } catch (err) {
      setDialogError(extractAdminApiError(err, 'Failed to update category status.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold font-heading text-[#182230]">
            Service Categories ({categories.length})
          </h2>
          <p className="text-xs text-[#64748B]">
            Categories organize customer catalog discovery and worker skill specialization.
          </p>
        </div>
        <Button
          size="sm"
          onClick={onAddCategory}
          className="gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Category
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E1E5EA] bg-white shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E1E5EA] bg-[#F8F9FA] text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              <th className="py-3 px-4">Order</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4 text-center">Services (Active / Total)</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E1E5EA] text-sm text-[#182230]">
            {isLoading ? (
              [1, 2, 3].map((i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={7} className="py-4 px-4 text-center text-xs text-[#64748B]">
                    Loading categories...
                  </td>
                </tr>
              ))
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 px-4 text-center">
                  <div className="flex flex-col items-center justify-center">
                    <Layers className="h-8 w-8 text-[#64748B] mb-2" />
                    <p className="font-semibold text-sm text-[#182230]">No categories defined yet</p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Click &quot;Add Category&quot; to configure your first service category.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-[#F8F9FA]/60 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs text-[#64748B]">
                    #{cat.displayOrder}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      {cat.iconUrl ? (
                        <img
                          src={cat.iconUrl}
                          alt=""
                          className="h-7 w-7 rounded-md object-contain bg-slate-50 p-1 border border-[#E1E5EA]"
                        />
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-[#1746A2]">
                          <Layers className="h-4 w-4" />
                        </div>
                      )}
                      <span className="font-semibold text-sm text-[#182230]">{cat.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-[#64748B]">
                    {cat.slug}
                  </td>
                  <td className="py-3.5 px-4 max-w-xs truncate text-xs text-[#64748B]" title={cat.description ?? ''}>
                    {cat.description || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-center font-medium">
                    <span className="text-[#1746A2] font-semibold">{cat.activeServicesCount}</span>
                    <span className="text-[#64748B]"> / {cat.servicesCount}</span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {cat.isActive ? (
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
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditCategory(cat)}
                        className="h-8 w-8 text-[#64748B] hover:text-[#182230]"
                        title="Edit Category"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggleClick(cat)}
                        className={`h-8 w-8 ${
                          cat.isActive
                            ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                            : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50'
                        }`}
                        title={cat.isActive ? 'Deactivate Category' : 'Activate Category'}
                      >
                        {cat.isActive ? (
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
      </div>

      {/* Confirmation Dialog before deactivation */}
      {targetCategory && (
        <ConfirmActionDialog
          open={confirmOpen}
          title={
            targetCategory.isActive
              ? `Deactivate "${targetCategory.name}"?`
              : `Activate "${targetCategory.name}"?`
          }
          description={
            targetCategory.isActive
              ? `Deactivating this category will hide it from the mobile customer catalogue. It currently contains ${targetCategory.activeServicesCount} active service(s). Are you sure?`
              : `Activating this category will make it visible to customers on the home screen.`
          }
          confirmLabel={targetCategory.isActive ? 'Deactivate' : 'Activate'}
          confirmVariant={targetCategory.isActive ? 'destructive' : 'default'}
          isSubmitting={toggleMutation.isPending}
          errorMessage={dialogError}
          onConfirm={handleConfirmToggle}
          onCancel={() => {
            setConfirmOpen(false);
            setTargetCategory(null);
          }}
        />
      )}
    </div>
  );
};
