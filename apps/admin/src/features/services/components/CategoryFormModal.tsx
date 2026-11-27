import React, { useState, useEffect } from 'react';
import { X, Layers, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useCreateAdminCategoryMutation,
  useUpdateAdminCategoryMutation,
} from '../hooks/useAdminServices';
import { extractAdminApiError } from '../api/services.api';
import type { AdminCategoryItem } from '@house-boy/shared';

interface CategoryFormModalProps {
  open: boolean;
  category?: AdminCategoryItem | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  open,
  category,
  onClose,
  onSuccess,
}) => {
  const isEditing = Boolean(category);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(0);
  const [isActive, setIsActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useCreateAdminCategoryMutation();
  const updateMutation = useUpdateAdminCategoryMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (category) {
      setName(category.name);
      setSlug(category.slug);
      setDescription(category.description || '');
      setIconUrl(category.iconUrl || '');
      setDisplayOrder(category.displayOrder ?? 0);
      setIsActive(category.isActive);
    } else {
      setName('');
      setSlug('');
      setDescription('');
      setIconUrl('');
      setDisplayOrder(0);
      setIsActive(true);
    }
    setErrorMsg(null);
  }, [category, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Category name is required.');
      return;
    }

    setErrorMsg(null);
    try {
      if (isEditing && category) {
        await updateMutation.mutateAsync({
          id: category.id,
          input: {
            name: name.trim(),
            slug: slug.trim() || undefined,
            description: description.trim() || null,
            iconUrl: iconUrl.trim() || null,
            displayOrder: Number(displayOrder) || 0,
            isActive,
          },
        });
        onSuccess(`Category "${name.trim()}" updated successfully.`);
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          slug: slug.trim() || undefined,
          description: description.trim() || null,
          iconUrl: iconUrl.trim() || null,
          displayOrder: Number(displayOrder) || 0,
          isActive,
        });
        onSuccess(`Category "${name.trim()}" created successfully.`);
      }
      onClose();
    } catch (err) {
      setErrorMsg(extractAdminApiError(err, 'Failed to save category.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E1E5EA] pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1746A2]">
              <Layers className="h-4 w-4" />
            </div>
            <h2 className="text-lg font-bold font-heading text-[#182230]">
              {isEditing ? 'Edit Category' : 'Add New Category'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#182230]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#182230]">
              Category Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Deep Cleaning & Housekeeping"
              className="mt-1"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">
              URL Slug (Optional, auto-generated if left blank)
            </label>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. deep-cleaning"
              className="mt-1"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Only lowercase alphanumeric characters and hyphens allowed.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what services belong in this category..."
              rows={3}
              className="mt-1 w-full rounded-md border border-[#E1E5EA] bg-white px-3 py-2 text-sm text-[#182230] shadow-sm focus:border-[#1746A2] focus:outline-none focus:ring-1 focus:ring-[#1746A2]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#182230]">Display Order</label>
              <Input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(parseInt(e.target.value, 10) || 0)}
                className="mt-1"
              />
              <p className="mt-1 text-[11px] text-[#64748B]">Lower numbers appear first.</p>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#182230]">Status</label>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="category-active-toggle"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[#1746A2] focus:ring-[#1746A2]"
                />
                <label htmlFor="category-active-toggle" className="text-sm text-[#182230]">
                  {isActive ? 'Active (Visible)' : 'Inactive (Hidden)'}
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">
              Icon URL (Supported in schema)
            </label>
            <Input
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              placeholder="https://assets.houseboy.in/icons/cleaning.svg"
              className="mt-1"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E1E5EA] pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5 bg-[#1746A2] hover:bg-[#123680]"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEditing ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
