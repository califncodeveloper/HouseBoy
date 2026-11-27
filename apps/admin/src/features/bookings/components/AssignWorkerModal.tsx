import React, { useState } from 'react';
import { UserCheck, Star, AlertCircle, X, Loader2 } from 'lucide-react';
import type { BookingSummaryDto } from '@house-boy/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAssignWorkerMutation, useEligibleWorkersQuery } from '../hooks/useBookings';
import { extractAdminApiError } from '../api/bookings.api';

interface AssignWorkerModalProps {
  booking: BookingSummaryDto | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const AssignWorkerModal: React.FC<AssignWorkerModalProps> = ({
  booking,
  onClose,
  onSuccess,
}) => {
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    data: workers,
    isLoading,
    isError,
    error,
    refetch,
  } = useEligibleWorkersQuery(booking?.serviceId ?? null, booking?.id ?? null);

  const assignMutation = useAssignWorkerMutation();

  if (!booking) return null;

  const handleAssign = async () => {
    if (!selectedWorkerId || assignMutation.isPending) return;
    setSubmitError(null);
    try {
      await assignMutation.mutateAsync({
        bookingId: booking.id,
        payload: { workerProfileId: selectedWorkerId, expiresInMinutes: 30 },
      });
      setSelectedWorkerId('');
      onSuccess(`Worker assigned to booking ${booking.bookingReference}.`);
      onClose();
    } catch (err) {
      setSubmitError(extractAdminApiError(err, 'Failed to assign worker to booking.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-worker-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E1E5EA] pb-4">
          <div>
            <h3 id="assign-worker-title" className="text-base font-bold font-heading text-[#182230]">
              Assign Eligible Worker
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              #{booking.bookingReference} • {booking.serviceName} ({booking.scheduledDate})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={assignMutation.isPending}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#182230]"
            aria-label="Close worker assignment modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-80 overflow-y-auto space-y-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-sm text-[#64748B]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading eligible workers...
            </div>
          ) : isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4" />
                Could not load eligible workers
              </div>
              <p>{extractAdminApiError(error, 'Failed to fetch eligible workers.')}</p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          ) : !workers || workers.length === 0 ? (
            <div className="rounded-lg border border-[#E1E5EA] bg-[#F8F9FA] p-6 text-center">
              <UserCheck className="mx-auto h-7 w-7 text-[#64748B]" />
              <p className="mt-2 text-sm font-medium text-[#182230]">No eligible workers found</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Only approved, verified, available workers offering {booking.serviceName} can be
                assigned.
              </p>
            </div>
          ) : (
            workers.map((w) => {
              const isSelected = selectedWorkerId === w.workerProfileId;
              return (
                <button
                  key={w.workerProfileId}
                  type="button"
                  disabled={w.hasScheduleConflict || assignMutation.isPending}
                  onClick={() => setSelectedWorkerId(w.workerProfileId)}
                  className={`w-full rounded-lg border p-3 text-left transition-all ${
                    w.hasScheduleConflict
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                      : isSelected
                        ? 'border-[#1746A2] bg-blue-50/60 ring-1 ring-[#1746A2]'
                        : 'border-[#E1E5EA] bg-white hover:border-[#1746A2]/50 hover:bg-[#F8F9FA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#182230]">{w.fullName}</p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 text-[#FF8A24] fill-[#FF8A24]" />
                          {w.averageRating.toFixed(1)}
                        </span>
                        <span>{w.totalJobsCompleted} jobs completed</span>
                      </div>
                    </div>
                    {w.hasScheduleConflict ? (
                      <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 text-[11px]">
                        Schedule Conflict
                      </Badge>
                    ) : isSelected ? (
                      <Badge className="bg-[#1746A2] text-white text-[11px]">Selected</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px]">
                        Available
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {submitError && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            {submitError}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#E1E5EA] pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={assignMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="bg-[#1746A2] hover:bg-[#123680] text-white"
            disabled={!selectedWorkerId || assignMutation.isPending}
            onClick={() => void handleAssign()}
          >
            {assignMutation.isPending ? 'Assigning...' : 'Assign Worker'}
          </Button>
        </div>
      </div>
    </div>
  );
};
