import React, { useState, useEffect } from 'react';
import { X, Wrench, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useCreateAdminServiceMutation,
  useUpdateAdminServiceMutation,
} from '../hooks/useAdminServices';
import { extractAdminApiError } from '../api/services.api';
import { PricingModel, type AdminCategoryItem, type AdminServiceDetailDto } from '@house-boy/shared';

interface ServiceFormModalProps {
  open: boolean;
  service?: AdminServiceDetailDto | null;
  categories: AdminCategoryItem[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const ServiceFormModal: React.FC<ServiceFormModalProps> = ({
  open,
  service,
  categories,
  onClose,
  onSuccess,
}) => {
  const isEditing = Boolean(service);

  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] = useState<number>(60);
  const [minimumDurationMinutes, setMinimumDurationMinutes] = useState<number>(60);
  const [isActive, setIsActive] = useState(true);

  // Initial pricing (only when creating)
  const [addInitialPricing, setAddInitialPricing] = useState(false);
  const [pricingModel, setPricingModel] = useState<PricingModel>(PricingModel.FIXED);
  const [basePrice, setBasePrice] = useState<string>('');
  const [taxRatePercent, setTaxRatePercent] = useState<string>('0');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useCreateAdminServiceMutation();
  const updateMutation = useUpdateAdminServiceMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (service) {
      setCategoryId(service.categoryId);
      setName(service.name);
      setSlug(service.slug);
      setShortDescription(service.shortDescription || '');
      setDescription(service.description || '');
      setEstimatedDurationMinutes(service.estimatedDurationMinutes);
      setMinimumDurationMinutes(service.minimumDurationMinutes);
      setIsActive(service.isActive);
      setAddInitialPricing(false);
    } else {
      setCategoryId(categories[0]?.id || '');
      setName('');
      setSlug('');
      setShortDescription('');
      setDescription('');
      setEstimatedDurationMinutes(60);
      setMinimumDurationMinutes(60);
      setIsActive(true);
      setAddInitialPricing(false);
      setPricingModel(PricingModel.FIXED);
      setBasePrice('');
      setTaxRatePercent('0');
    }
    setErrorMsg(null);
  }, [service, categories, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Service name is required.');
      return;
    }
    if (!categoryId) {
      setErrorMsg('Please select a service category.');
      return;
    }
    if (minimumDurationMinutes > estimatedDurationMinutes) {
      setErrorMsg('Minimum duration cannot be greater than estimated duration.');
      return;
    }

    setErrorMsg(null);

    try {
      if (isEditing && service) {
        await updateMutation.mutateAsync({
          id: service.id,
          input: {
            categoryId,
            name: name.trim(),
            slug: slug.trim() || undefined,
            shortDescription: shortDescription.trim() || null,
            description: description.trim() || null,
            estimatedDurationMinutes: Number(estimatedDurationMinutes),
            minimumDurationMinutes: Number(minimumDurationMinutes),
            isActive,
          },
        });
        onSuccess(`Service "${name.trim()}" updated successfully.`);
      } else {
        const initialPricing =
          addInitialPricing && Number(basePrice) >= 0
            ? {
                pricingModel,
                basePrice: Number(basePrice),
                currency: 'INR',
                taxRatePercent: Number(taxRatePercent) || 18,
              }
            : undefined;

        await createMutation.mutateAsync({
          categoryId,
          name: name.trim(),
          slug: slug.trim() || undefined,
          shortDescription: shortDescription.trim() || null,
          description: description.trim() || null,
          estimatedDurationMinutes: Number(estimatedDurationMinutes),
          minimumDurationMinutes: Number(minimumDurationMinutes),
          isActive,
          initialPricing,
        });
        onSuccess(`Service "${name.trim()}" created successfully.`);
      }
      onClose();
    } catch (err) {
      setErrorMsg(extractAdminApiError(err, 'Failed to save service.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-[#E1E5EA] pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1746A2]">
              <Wrench className="h-4 w-4" />
            </div>
            <h2 className="text-lg font-bold font-heading text-[#182230]">
              {isEditing ? 'Edit Service' : 'Add New Service'}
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto px-1">
          <div>
            <label className="text-xs font-semibold text-[#182230]">
              Parent Category <span className="text-red-500">*</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E1E5EA] bg-white px-3 py-2 text-sm text-[#182230] shadow-sm focus:border-[#1746A2] focus:outline-none focus:ring-1 focus:ring-[#1746A2]"
              required
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.isActive ? 'Active' : 'Inactive'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">
              Service Name <span className="text-red-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sofa Deep Shampoo Cleaning"
              className="mt-1"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">
              URL Slug (Optional, auto-generated if blank)
            </label>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. sofa-deep-shampoo-cleaning"
              className="mt-1"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">Short Summary</label>
            <Input
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Brief 1-sentence highlight for customer cards"
              className="mt-1"
              maxLength={300}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#182230]">Full Detailed Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed inclusions, tools used, and customer preparation notes..."
              rows={3}
              className="mt-1 w-full rounded-md border border-[#E1E5EA] bg-white px-3 py-2 text-sm text-[#182230] shadow-sm focus:border-[#1746A2] focus:outline-none focus:ring-1 focus:ring-[#1746A2]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#182230]">
                Estimated Duration (Minutes)
              </label>
              <Input
                type="number"
                min={15}
                max={1440}
                value={estimatedDurationMinutes}
                onChange={(e) => setEstimatedDurationMinutes(parseInt(e.target.value, 10) || 60)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#182230]">
                Minimum Duration (Minutes)
              </label>
              <Input
                type="number"
                min={15}
                max={1440}
                value={minimumDurationMinutes}
                onChange={(e) => setMinimumDurationMinutes(parseInt(e.target.value, 10) || 60)}
                className="mt-1"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="service-active-toggle"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#1746A2] focus:ring-[#1746A2]"
            />
            <label htmlFor="service-active-toggle" className="text-sm font-medium text-[#182230]">
              Active (Visible in customer catalogue)
            </label>
          </div>

          {/* Initial Pricing Option for New Services */}
          {!isEditing && (
            <div className="rounded-xl border border-[#E1E5EA] bg-[#F8F9FA] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold font-heading text-[#182230]">Initial Pricing Tier</h4>
                  <p className="text-[11px] text-[#64748B]">
                    Optionally configure an initial active price rate card for this service.
                  </p>
                </div>
                <input
                  type="checkbox"
                  id="add-pricing-checkbox"
                  checked={addInitialPricing}
                  onChange={(e) => setAddInitialPricing(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[#1746A2] focus:ring-[#1746A2]"
                />
              </div>

              {addInitialPricing && (
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="text-[11px] font-semibold text-[#182230]">Pricing Model</label>
                    <select
                      value={pricingModel}
                      onChange={(e) => setPricingModel(e.target.value as PricingModel)}
                      className="mt-1 w-full rounded-md border border-[#E1E5EA] bg-white px-2 py-1.5 text-xs text-[#182230]"
                    >
                      <option value={PricingModel.FIXED}>Fixed Price</option>
                      <option value={PricingModel.HOURLY}>Hourly Rate</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#182230]">Base Price (₹)</label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#182230]" title="Tax treatment is configurable pending formal CA/tax advisor approval">
                      Tax Rate (%) <span className="text-[10px] text-slate-500 font-normal">(Configurable)</span>
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={taxRatePercent}
                      onChange={(e) => setTaxRatePercent(e.target.value)}
                      placeholder="0"
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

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
              {isEditing ? 'Save Service' : 'Create Service'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
