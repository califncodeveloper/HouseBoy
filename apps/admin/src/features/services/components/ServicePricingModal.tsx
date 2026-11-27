import React, { useState } from 'react';
import {
  X,
  Plus,
  Calendar,
  AlertCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  useAdminServicePricingQuery,
  useCreateAdminPricingMutation,
  useUpdateAdminPricingMutation,
} from '../hooks/useAdminServices';
import { extractAdminApiError } from '../api/services.api';
import { PricingModel, type AdminPricingItemDto } from '@house-boy/shared';

interface ServicePricingModalProps {
  open: boolean;
  serviceId: string | null;
  serviceName: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const ServicePricingModal: React.FC<ServicePricingModalProps> = ({
  open,
  serviceId,
  serviceName,
  onClose,
  onSuccess,
}) => {
  const { data: pricings = [], isLoading } = useAdminServicePricingQuery(serviceId);
  const createMutation = useCreateAdminPricingMutation();
  const updateMutation = useUpdateAdminPricingMutation();

  const [showAddForm, setShowAddForm] = useState(false);
  const [pricingModel, setPricingModel] = useState<PricingModel>(PricingModel.FIXED);
  const [basePrice, setBasePrice] = useState('');
  const [taxRatePercent, setTaxRatePercent] = useState('0');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [effectiveTo, setEffectiveTo] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open || !serviceId) return null;

  const currentActiveRate = pricings.find((p) => p.isActive);

  const handleCreatePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(basePrice);
    if (isNaN(priceNum) || priceNum < 0) {
      setErrorMsg('Please enter a valid non-negative base price.');
      return;
    }

    if (effectiveTo && effectiveTo <= effectiveFrom) {
      setErrorMsg('Effective To date must be strictly after Effective From date.');
      return;
    }

    setErrorMsg(null);
    try {
      await createMutation.mutateAsync({
        serviceId,
        input: {
          pricingModel,
          basePrice: priceNum,
          currency: 'INR',
          taxRatePercent: parseFloat(taxRatePercent) || 0,
          effectiveFrom: new Date(effectiveFrom).toISOString(),
          effectiveTo: effectiveTo ? new Date(effectiveTo).toISOString() : null,
          isActive,
        },
      });
      onSuccess(`New pricing tier added for ${serviceName}.`);
      setShowAddForm(false);
      setBasePrice('');
      setEffectiveTo('');
    } catch (err) {
      setErrorMsg(extractAdminApiError(err, 'Failed to create pricing tier.'));
    }
  };

  const handleTogglePricingActive = async (pricing: AdminPricingItemDto) => {
    try {
      const newStatus = !pricing.isActive;
      await updateMutation.mutateAsync({
        pricingId: pricing.id,
        serviceId,
        input: {
          isActive: newStatus,
        },
      });
      onSuccess(`Pricing tier #${pricing.id.slice(0, 8)} set to ${newStatus ? 'Active' : 'Inactive'}.`);
    } catch (err) {
      setErrorMsg(extractAdminApiError(err, 'Failed to update pricing status.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl my-8">
        <div className="flex items-start justify-between border-b border-[#E1E5EA] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1746A2]">
                <Tag className="h-4 w-4" />
              </div>
              <h2 className="text-lg font-bold font-heading text-[#182230]">
                Rate Cards & Pricing Tiers
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Managing approved rate cards for <span className="font-semibold text-[#182230]">{serviceName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        {/* Current Active Rate Spotlight */}
        <div className="mt-4 rounded-xl border border-[#E1E5EA] bg-[#F8F9FA] p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Current Active Price
            </span>
            <div className="flex items-center gap-2 mt-1">
              {currentActiveRate ? (
                <>
                  <span className="text-2xl font-bold font-heading text-[#1746A2]">
                    ₹{currentActiveRate.basePrice.toFixed(2)}
                  </span>
                  <Badge variant="outline" className="text-xs capitalize">
                    {currentActiveRate.pricingModel.replace('_', ' ')}
                  </Badge>
                  <span className="text-xs text-[#64748B]">
                    (+{currentActiveRate.taxRatePercent}% GST)
                  </span>
                </>
              ) : (
                <span className="text-sm font-semibold text-amber-700">
                  Unpriced / Pending Approval
                </span>
              )}
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => {
              setShowAddForm(!showAddForm);
              setErrorMsg(null);
            }}
            className="gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {showAddForm ? 'Cancel New Tier' : 'Add New Tier'}
          </Button>
        </div>

        {/* Add Pricing Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreatePricing}
            className="mt-4 rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
          >
            <h3 className="text-xs font-bold font-heading text-[#182230]">
              Configure New Rate Card
            </h3>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#182230]">
                  Pricing Model <span className="text-red-500">*</span>
                </label>
                <select
                  value={pricingModel}
                  onChange={(e) => setPricingModel(e.target.value as PricingModel)}
                  className="mt-1 w-full rounded-md border border-[#E1E5EA] bg-white px-2.5 py-1.5 text-xs text-[#182230]"
                >
                  <option value={PricingModel.FIXED}>Fixed Price</option>
                  <option value={PricingModel.HOURLY}>Hourly Rate</option>
                  <option value={PricingModel.UNIT_BASED}>Unit Based</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#182230]">
                  Base Amount (₹) <span className="text-red-500">*</span>
                </label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  placeholder="e.g. 1499.00"
                  className="mt-1 h-8 text-xs bg-white"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#182230]" title="Tax treatment is configurable pending formal CA/tax advisor sign-off">
                  Tax Rate (%) <span className="text-[10px] text-slate-500 font-normal">(Configurable)</span>
                </label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={taxRatePercent}
                  onChange={(e) => setTaxRatePercent(e.target.value)}
                  placeholder="0"
                  className="mt-1 h-8 text-xs bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[#182230]">
                  Effective From <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="mt-1 h-8 text-xs bg-white"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#182230]">
                  Effective To (Optional, open-ended if blank)
                </label>
                <Input
                  type="date"
                  value={effectiveTo}
                  onChange={(e) => setEffectiveTo(e.target.value)}
                  className="mt-1 h-8 text-xs bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pricing-active-toggle"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-[#1746A2]"
                />
                <label htmlFor="pricing-active-toggle" className="text-xs text-[#182230]">
                  Active Immediately
                </label>
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={createMutation.isPending}
                className="gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs"
              >
                {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Rate Card
              </Button>
            </div>
          </form>
        )}

        {/* Pricing History Table */}
        <div className="mt-4">
          <h3 className="text-xs font-bold font-heading text-[#182230] mb-2">
            Pricing History & Tiers ({pricings.length})
          </h3>

          <div className="overflow-hidden rounded-lg border border-[#E1E5EA]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E1E5EA] bg-[#F8F9FA] text-[10px] font-semibold text-[#64748B] uppercase">
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Base Price</th>
                  <th className="py-2.5 px-3">GST</th>
                  <th className="py-2.5 px-3">Effective Range</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E1E5EA]">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Loading pricing records...
                    </td>
                  </tr>
                ) : pricings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No pricing tiers configured. Click &quot;Add New Tier&quot; above to set an approved price.
                    </td>
                  </tr>
                ) : (
                  pricings.map((p) => {
                    const fromStr = p.effectiveFrom.slice(0, 10);
                    const toStr = p.effectiveTo ? p.effectiveTo.slice(0, 10) : 'Present (Open)';
                    return (
                      <tr key={p.id} className="hover:bg-[#F8F9FA]/50">
                        <td className="py-2.5 px-3 font-medium capitalize">
                          {p.pricingModel.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#182230]">
                          ₹{p.basePrice.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{p.taxRatePercent}%</td>
                        <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                          {fromStr} → {toStr}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {p.isActive ? (
                            <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] py-0 px-1.5">
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-slate-400 text-[10px] py-0 px-1.5">
                              Inactive
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={updateMutation.isPending}
                            onClick={() => handleTogglePricingActive(p)}
                            className="h-6 text-[11px] px-2 text-slate-600 hover:text-slate-900"
                          >
                            {p.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
