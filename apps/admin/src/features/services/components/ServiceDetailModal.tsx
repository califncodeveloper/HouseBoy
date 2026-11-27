import React from 'react';
import {
  X,
  Wrench,
  Clock,
  Tag,
  DollarSign,
  Users,
  CheckCircle2,
  XCircle,
  Calendar,
  Layers,
  Edit2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAdminServiceDetailQuery } from '../hooks/useAdminServices';

interface ServiceDetailModalProps {
  serviceId: string | null;
  onClose: () => void;
  onEdit: () => void;
  onOpenPricing: () => void;
}

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  serviceId,
  onClose,
  onEdit,
  onOpenPricing,
}) => {
  const { data: service, isLoading } = useAdminServiceDetailQuery(serviceId);

  if (!serviceId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl my-8">
        <div className="flex items-start justify-between border-b border-[#E1E5EA] pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1746A2]">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-heading text-[#182230]">
                {isLoading ? 'Loading service...' : service?.name}
              </h2>
              <span className="font-mono text-xs text-[#64748B]">
                {service?.slug}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#182230]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isLoading || !service ? (
          <div className="py-12 text-center text-sm text-[#64748B]">
            Loading complete service details...
          </div>
        ) : (
          <div className="mt-4 space-y-4 max-h-[75vh] overflow-y-auto px-1">
            {/* Top Stat Badges */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E1E5EA] bg-[#F8F9FA] p-3 text-center">
                <span className="text-[10px] font-semibold text-[#64748B] uppercase">Status</span>
                <div className="mt-1 flex justify-center">
                  {service.isActive ? (
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs">
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-slate-500 text-xs">
                      Inactive
                    </Badge>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-[#E1E5EA] bg-[#F8F9FA] p-3 text-center">
                <span className="text-[10px] font-semibold text-[#64748B] uppercase">Category</span>
                <p className="mt-1 text-xs font-semibold text-[#182230] truncate">
                  {service.category.name}
                </p>
              </div>

              <div className="rounded-lg border border-[#E1E5EA] bg-[#F8F9FA] p-3 text-center">
                <span className="text-[10px] font-semibold text-[#64748B] uppercase">Completed Jobs</span>
                <p className="mt-1 text-xs font-bold text-[#1746A2]">
                  {service.completedBookingsCount} bookings
                </p>
              </div>
            </div>

            {/* Durations */}
            <div className="rounded-lg border border-[#E1E5EA] p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <Clock className="h-4 w-4 text-[#1746A2]" />
                <span>Estimated: <strong>{service.estimatedDurationMinutes} mins</strong></span>
              </div>
              <div className="text-slate-500">
                Minimum billing: <strong>{service.minimumDurationMinutes} mins</strong>
              </div>
            </div>

            {/* Descriptions */}
            <div>
              <span className="text-xs font-semibold text-[#182230]">Short Summary</span>
              <p className="mt-1 text-xs text-[#64748B] bg-slate-50 p-2.5 rounded-lg border border-[#E1E5EA]">
                {service.shortDescription || 'No short summary provided.'}
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold text-[#182230]">Detailed Inclusions & Scope</span>
              <p className="mt-1 text-xs text-[#64748B] bg-slate-50 p-2.5 rounded-lg border border-[#E1E5EA] whitespace-pre-wrap">
                {service.description || 'No detailed description provided.'}
              </p>
            </div>

            {/* Current Pricing Card */}
            <div className="rounded-xl border border-[#E1E5EA] bg-blue-50/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-[#64748B] uppercase">Current Applicable Price</span>
                  {service.currentPricing ? (
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-xl font-bold font-heading text-[#1746A2]">
                        ₹{service.currentPricing.basePrice.toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-600 capitalize">
                        ({service.currentPricing.pricingModel.replace('_', ' ')})
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        + {service.currentPricing.taxRatePercent}% GST
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-amber-700 font-medium mt-1">
                      Unpriced rate card. No active price tier configured.
                    </p>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={onOpenPricing}
                  className="gap-1 text-xs border-[#1746A2] text-[#1746A2] hover:bg-blue-50"
                >
                  <Tag className="h-3.5 w-3.5" />
                  Manage Pricing ({service.pricingHistory.length})
                </Button>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between border-t border-[#E1E5EA] pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={onEdit}
                className="gap-1.5 text-xs text-slate-700"
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit Service Details
              </Button>

              <Button
                size="sm"
                onClick={onClose}
                className="bg-[#1746A2] hover:bg-[#123680] text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
