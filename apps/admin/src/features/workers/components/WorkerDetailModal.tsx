import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { WorkerVerificationStatus } from '@house-boy/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  useAdminWorkerAvailabilityOverviewQuery,
  useAdminWorkerDetailQuery,
  useApproveWorkerMutation,
  useRejectWorkerMutation,
  useSuspendWorkerMutation,
} from '../hooks/useAdminWorkers';
import { extractAdminWorkerError } from '../api/workers.api';

interface WorkerDetailModalProps {
  workerId: string | null;
  onClose: () => void;
}

export const WorkerDetailModal: React.FC<WorkerDetailModalProps> = ({ workerId, onClose }) => {
  const { data: worker, isLoading, isError, error } = useAdminWorkerDetailQuery(workerId);
  const { data: availabilityOverview, isLoading: isLoadingAvail } =
    useAdminWorkerAvailabilityOverviewQuery(workerId);
  const approveMutation = useApproveWorkerMutation();
  const rejectMutation = useRejectWorkerMutation();
  const suspendMutation = useSuspendWorkerMutation();

  const [actionMode, setActionMode] = useState<'none' | 'reject' | 'suspend'>('none');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  if (!workerId) return null;

  const isBusy =
    approveMutation.isPending || rejectMutation.isPending || suspendMutation.isPending;

  const handleApprove = async () => {
    setActionError(null);
    try {
      await approveMutation.mutateAsync({ workerId });
      setActionMode('none');
      setReason('');
    } catch (err) {
      setActionError(extractAdminWorkerError(err, 'Failed to approve worker.'));
    }
  };

  const handleConfirmReasonAction = async () => {
    setActionError(null);
    if (reason.trim().length < 5) {
      setActionError('Please enter a mandatory reason (at least 5 characters).');
      return;
    }

    try {
      if (actionMode === 'reject') {
        await rejectMutation.mutateAsync({ workerId, reason: reason.trim() });
      } else if (actionMode === 'suspend') {
        await suspendMutation.mutateAsync({ workerId, reason: reason.trim() });
      }
      setActionMode('none');
      setReason('');
    } catch (err) {
      setActionError(extractAdminWorkerError(err, 'Action failed.'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl border border-[#E1E5EA]">
        <div className="flex items-center justify-between border-b border-[#E1E5EA] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#182230]">Worker Profile & Verification</h2>
            <p className="text-xs text-[#64748B]">Review credentials, services, and documents</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-6 p-6">
          {isLoading ? (
            <p className="text-sm text-[#64748B]">Loading worker details...</p>
          ) : isError || !worker ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {extractAdminWorkerError(error, 'Failed to load worker details.')}
            </div>
          ) : (
            <>
              {actionError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              {/* Header Summary */}
              <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-[#E1E5EA] bg-[#F8FAFC] p-4">
                <div>
                  <h3 className="text-base font-semibold text-[#182230]">{worker.fullName}</h3>
                  <p className="text-sm text-[#64748B]">{worker.email}</p>
                  <p className="text-sm text-[#64748B]">{worker.phone || 'No phone provided'}</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Registered: {new Date(worker.createdAt).toLocaleDateString()} • Experience:{' '}
                    {worker.experienceYears ?? 0} yrs
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge variant="secondary" className="capitalize">
                    {worker.verificationStatus}
                  </Badge>
                  <span className="text-xs text-[#64748B]">
                    {worker.isAvailable ? 'Available' : 'Unavailable'} •{' '}
                    {worker.totalCompletedJobs} jobs completed
                  </span>
                  <span className="text-xs font-medium text-amber-700">
                    {worker.totalReviews > 0
                      ? `★ ${worker.averageRating.toFixed(1)} (${worker.totalReviews} ${worker.totalReviews === 1 ? 'review' : 'reviews'})`
                      : 'No reviews yet'}
                  </span>
                </div>
              </div>

              {/* Professional Bio */}
              <div>
                <h4 className="text-sm font-semibold text-[#182230]">Professional Summary</h4>
                <p className="mt-1 text-sm text-[#475569] whitespace-pre-wrap">
                  {worker.bio || 'No professional bio provided.'}
                </p>
              </div>

              {/* Selected Services */}
              <div>
                <h4 className="text-sm font-semibold text-[#182230]">Selected Services</h4>
                <div className="mt-2 flex flex-wrap gap-2">
                  {worker.services.length === 0 ? (
                    <span className="text-sm text-[#64748B]">No services selected.</span>
                  ) : (
                    worker.services.map((s) => (
                      <Badge key={s.id} variant="outline" className="text-xs">
                        {s.serviceName} ({s.categoryName})
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              {/* Latest Verification Decision */}
              {worker.latestDecision.decidedAt && (
                <div className="rounded-lg border border-[#E1E5EA] p-4">
                  <h4 className="text-sm font-semibold text-[#182230]">
                    Latest Verification Decision
                  </h4>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Status: <strong className="capitalize">{worker.latestDecision.status}</strong> •
                    Decided on {new Date(worker.latestDecision.decidedAt).toLocaleString()}
                    {worker.latestDecision.decidedByName
                      ? ` by ${worker.latestDecision.decidedByName}`
                      : ''}
                  </p>
                  {worker.latestDecision.reason && (
                    <p className="mt-1 text-sm text-[#334155]">
                      Reason: {worker.latestDecision.reason}
                    </p>
                  )}
                </div>
              )}

              {/* Verification Documents */}
              <div>
                <h4 className="text-sm font-semibold text-[#182230]">
                  Verification Documents ({worker.documents.length})
                </h4>
                <div className="mt-2 space-y-2">
                  {worker.documents.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No documents uploaded yet.</p>
                  ) : (
                    worker.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E1E5EA] p-3"
                      >
                        <div className="flex items-center gap-3">
                          <FileText className="h-4 w-4 text-[#64748B]" />
                          <div>
                            <p className="text-sm font-medium capitalize text-[#182230]">
                              {doc.documentType.replace(/_/g, ' ')}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {doc.maskedDocumentNumber
                                ? `Doc No: ${doc.maskedDocumentNumber} • `
                                : ''}
                              Status: <span className="capitalize">{doc.status}</span>
                            </p>
                          </div>
                        </div>
                        {doc.signedUrl ? (
                          <a
                            href={doc.signedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#E1E5EA] px-2.5 py-1 text-xs font-medium text-[#182230] hover:bg-[#F8FAFC]"
                          >
                            View (5m signed link)
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-[#64748B]">
                            {doc.storageConfigured
                              ? 'Signed URL unavailable'
                              : 'Storage unconfigured'}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Working Hours & Availability (Stage 8.6.2 - Read-Only for Admin) */}
              <div className="rounded-lg border border-[#E1E5EA] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-[#182230]">
                    Weekly Working Schedule & Time Off (Asia/Kolkata)
                  </h4>
                  <span className="text-xs text-[#64748B] italic">Read-only view</span>
                </div>

                {isLoadingAvail ? (
                  <p className="text-xs text-[#64748B]">Loading schedule details...</p>
                ) : availabilityOverview ? (
                  <div className="space-y-4">
                    {/* Weekly table */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                      {availabilityOverview.weeklySchedule.map((day) => (
                        <div
                          key={day.dayOfWeek}
                          className="rounded-md border border-[#E1E5EA] bg-white p-2 text-xs"
                        >
                          <div className="flex justify-between font-bold text-[#182230]">
                            <span>{day.dayName}</span>
                            <span
                              className={
                                day.isEnabled ? 'text-emerald-600' : 'text-slate-400 font-normal'
                              }
                            >
                              {day.isEnabled ? 'Active' : 'Off'}
                            </span>
                          </div>
                          {day.isEnabled && day.periods.length > 0 ? (
                            <div className="mt-1 space-y-0.5 text-[#475569]">
                              {day.periods.map((p, pIdx) => (
                                <div key={pIdx}>
                                  {p.startTime} – {p.endTime}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1 text-slate-400">Unavailable</div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Exceptions list */}
                    <div>
                      <h5 className="text-xs font-semibold text-[#182230] mb-1">
                        Upcoming Leave & One-Time Exceptions
                      </h5>
                      {availabilityOverview.exceptions.length === 0 ? (
                        <p className="text-xs text-[#64748B]">
                          No leave or special exceptions recorded.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {availabilityOverview.exceptions.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex items-center justify-between rounded border border-[#E1E5EA] bg-white px-2.5 py-1.5 text-xs text-[#182230]"
                            >
                              <div>
                                <span className="font-semibold">{ex.exceptionDate}</span>
                                <span className="ml-2 text-[#475569]">
                                  {ex.startTime && ex.endTime
                                    ? `Partial (${ex.startTime} - ${ex.endTime})`
                                    : 'Full Day Unavailable'}
                                </span>
                                {ex.reason && (
                                  <span className="ml-2 italic text-[#64748B]">
                                    ({ex.reason})
                                  </span>
                                )}
                              </div>
                              <span className="capitalize text-slate-500 font-medium">
                                {ex.exceptionType}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">Availability information not configured yet.</p>
                )}
              </div>

              {/* Reason Input Box for Reject / Suspend */}
              {actionMode !== 'none' && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <label className="block text-sm font-medium text-[#182230]">
                    {actionMode === 'reject'
                      ? 'Mandatory Rejection Reason'
                      : 'Mandatory Suspension Reason'}
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide clear feedback for the worker and audit log..."
                    className="w-full rounded-md border border-[#CBD5E1] bg-white p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF8A24]"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => {
                        setActionMode('none');
                        setReason('');
                        setActionError(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={isBusy}
                      className="bg-red-600 hover:bg-red-700 text-white"
                      onClick={() => void handleConfirmReasonAction()}
                    >
                      Confirm {actionMode === 'reject' ? 'Rejection' : 'Suspension'}
                    </Button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E1E5EA] pt-4">
                {worker.verificationStatus !== WorkerVerificationStatus.APPROVED && (
                  <Button
                    size="sm"
                    disabled={isBusy}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => void handleApprove()}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Worker
                  </Button>
                )}

                {worker.verificationStatus !== WorkerVerificationStatus.REJECTED && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    className="gap-1.5 border-red-200 text-red-700 hover:bg-red-50"
                    onClick={() => {
                      setActionMode('reject');
                      setActionError(null);
                    }}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                )}

                {worker.verificationStatus === WorkerVerificationStatus.APPROVED && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    className="gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50"
                    onClick={() => {
                      setActionMode('suspend');
                      setActionError(null);
                    }}
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Suspend Worker
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
