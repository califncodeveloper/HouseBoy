import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  CreditCard,
  FileText,
  History,
  Loader2,
  MapPin,
  User,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { BookingStatus, type BookingDetailDto, type BookingSummaryDto } from '@house-boy/shared';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  useAdminBookingDetailQuery,
  useUpdateBookingStatusMutation,
} from '../hooks/useBookings';
import { extractAdminApiError } from '../api/bookings.api';
import { BookingStatusBadge } from './BookingStatusBadge';
import { ConfirmActionDialog } from './ConfirmActionDialog';

interface BookingDetailModalProps {
  bookingId: string | null;
  onClose: () => void;
  onOpenAssign: (booking: BookingSummaryDto) => void;
  onActionSuccess: (message: string) => void;
}

function formatUtcTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.getUTCHours().toString().padStart(2, '0')}:${dt
    .getUTCMinutes()
    .toString()
    .padStart(2, '0')}`;
}

function formatCurrency(amount: number, currency: string): string {
  return currency === 'INR' ? `₹${amount.toFixed(2)}` : `${currency} ${amount.toFixed(2)}`;
}

const CANCELLABLE_BY_ADMIN = new Set<BookingStatus>([
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
  BookingStatus.ASSIGNED,
  BookingStatus.ACCEPTED,
  BookingStatus.IN_PROGRESS,
]);

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({
  bookingId,
  onClose,
  onOpenAssign,
  onActionSuccess,
}) => {
  const { data: booking, isLoading, isError, error, refetch } =
    useAdminBookingDetailQuery(bookingId);
  const statusMutation = useUpdateBookingStatusMutation();

  const [pendingAction, setPendingAction] = useState<{
    status: BookingStatus;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    requireReason?: boolean;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!bookingId) return null;

  const handleStatusConfirm = async (reason?: string) => {
    if (!booking || !pendingAction || statusMutation.isPending) return;
    setActionError(null);
    try {
      await statusMutation.mutateAsync({
        bookingId: booking.id,
        payload: {
          status: pendingAction.status,
          ...(reason ? { reason } : {}),
        },
      });
      const label = pendingAction.status.replace('_', ' ');
      setPendingAction(null);
      onActionSuccess(`Booking #${booking.bookingReference} updated to ${label}.`);
    } catch (err) {
      setActionError(extractAdminApiError(err, 'Failed to update booking status.'));
    }
  };

  const renderActions = (detail: BookingDetailDto) => {
    const canConfirm = detail.status === BookingStatus.PENDING;
    const canAssign =
      detail.status === BookingStatus.PENDING ||
      detail.status === BookingStatus.CONFIRMED ||
      detail.status === BookingStatus.ASSIGNED;
    const canUnassign = detail.status === BookingStatus.ASSIGNED;
    const canStart = detail.status === BookingStatus.ACCEPTED;
    const canComplete = detail.status === BookingStatus.IN_PROGRESS;
    const canCancel = CANCELLABLE_BY_ADMIN.has(detail.status);

    return (
      <div className="flex flex-wrap items-center gap-2">
        {canConfirm && (
          <Button
            size="sm"
            className="bg-[#1746A2] hover:bg-[#123680] text-white"
            onClick={() =>
              setPendingAction({
                status: BookingStatus.CONFIRMED,
                title: 'Confirm Booking',
                description: `Confirm booking #${detail.bookingReference} for ${detail.serviceName}?`,
                confirmLabel: 'Confirm Booking',
              })
            }
          >
            Confirm Booking
          </Button>
        )}

        {canAssign && (
          <Button
            size="sm"
            variant="outline"
            className="border-[#1746A2] text-[#1746A2] hover:bg-blue-50"
            onClick={() => onOpenAssign(detail)}
          >
            {detail.assignedWorker ? 'Reassign Worker' : 'Assign Worker'}
          </Button>
        )}

        {canUnassign && (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setPendingAction({
                status: BookingStatus.CONFIRMED,
                title: 'Revert to Confirmed',
                description: `Revert #${detail.bookingReference} back to Confirmed status?`,
                confirmLabel: 'Revert Status',
              })
            }
          >
            Revert to Confirmed
          </Button>
        )}

        {canStart && (
          <Button
            size="sm"
            className="bg-[#FF8A24] hover:bg-[#E6781B] text-white"
            onClick={() =>
              setPendingAction({
                status: BookingStatus.IN_PROGRESS,
                title: 'Mark In Progress',
                description: `Transition booking #${detail.bookingReference} to In Progress?`,
                confirmLabel: 'Start Job',
              })
            }
          >
            Mark In Progress
          </Button>
        )}

        {canComplete && (
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() =>
              setPendingAction({
                status: BookingStatus.COMPLETED,
                title: 'Complete Booking',
                description: `Mark booking #${detail.bookingReference} as Completed?`,
                confirmLabel: 'Mark Completed',
              })
            }
          >
            Mark Completed
          </Button>
        )}

        {canCancel && (
          <Button
            size="sm"
            variant="outline"
            className="border-red-200 text-red-600 hover:bg-red-50"
            onClick={() =>
              setPendingAction({
                status: BookingStatus.CANCELLED,
                title: 'Cancel Booking',
                description: `Cancel booking #${detail.bookingReference}? This will notify the customer and any assigned worker.`,
                confirmLabel: 'Cancel Booking',
                destructive: true,
                requireReason: true,
              })
            }
          >
            Cancel Booking
          </Button>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-black/40"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-detail-title"
      >
        <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E1E5EA] px-6 py-4">
            <div>
              <h2 id="booking-detail-title" className="text-lg font-bold font-heading text-[#182230]">
                {booking ? `Booking #${booking.bookingReference}` : 'Booking Details'}
              </h2>
              <p className="text-xs text-[#64748B]">
                {booking ? `Created ${new Date(booking.createdAt).toLocaleString()}` : 'Loading order record...'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#182230]"
              aria-label="Close booking details"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {isLoading ? (
              <div className="flex items-center justify-center py-16 text-sm text-[#64748B]">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading booking details...
              </div>
            ) : isError || !booking ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 space-y-2">
                <p className="font-semibold">Unable to load booking details</p>
                <p className="text-xs">{extractAdminApiError(error, 'Request failed.')}</p>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <>
                {/* Top Status & Actions */}
                <div className="rounded-xl border border-[#E1E5EA] bg-[#F8F9FA] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookingStatusBadge status={booking.status} />
                      <Badge variant="outline" className="text-xs bg-white">
                        {booking.paymentIntegrationPending ? 'Payment: Pending Integration' : 'Payment Recorded'}
                      </Badge>
                    </div>
                    <span className="text-sm font-bold text-[#182230]">
                      {formatCurrency(booking.pricing.totalAmount, booking.pricing.currency)}
                    </span>
                  </div>
                  {renderActions(booking)}
                </div>

                {/* Customer & Service Info */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <User className="h-3.5 w-3.5" />
                      Customer Information
                    </div>
                    <p className="text-sm font-semibold text-[#182230]">
                      {booking.customer?.fullName || booking.customerName || booking.address.recipientName}
                    </p>
                    {booking.customer?.email && (
                      <p className="text-xs text-[#64748B]">{booking.customer.email}</p>
                    )}
                    {(booking.customer?.phone || booking.address.recipientPhone) && (
                      <p className="text-xs text-[#64748B]">
                        Phone: {booking.customer?.phone || booking.address.recipientPhone}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <Wrench className="h-3.5 w-3.5" />
                      Service & Schedule
                    </div>
                    <p className="text-sm font-semibold text-[#182230]">{booking.serviceName}</p>
                    <p className="flex items-center gap-1.5 text-xs text-[#64748B]">
                      <Calendar className="h-3.5 w-3.5" />
                      {booking.scheduledDate}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" />
                      {formatUtcTime(booking.scheduledStartTime)} – {formatUtcTime(booking.scheduledEndTime)} ({booking.estimatedDurationMinutes} mins)
                    </p>
                    <Separator className="my-1.5" />
                    <div className="space-y-1 text-[11px] text-[#64748B]">
                      <p>
                        <span className="font-medium text-[#182230]">Service Start:</span>{' '}
                        {booking.actualStartTime
                          ? new Date(booking.actualStartTime).toLocaleString()
                          : 'Not started'}
                      </p>
                      <p>
                        <span className="font-medium text-[#182230]">Service Completion:</span>{' '}
                        {booking.actualEndTime
                          ? new Date(booking.actualEndTime).toLocaleString()
                          : 'Not completed'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Address Snapshot */}
                <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <MapPin className="h-3.5 w-3.5" />
                    Address Snapshot ({booking.address.label})
                  </div>
                  <p className="text-sm font-medium text-[#182230]">
                    {booking.address.recipientName} • {booking.address.recipientPhone}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {booking.address.addressLine1}
                    {booking.address.addressLine2 ? `, ${booking.address.addressLine2}` : ''}
                    {booking.address.landmark ? ` (Near ${booking.address.landmark})` : ''}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {booking.address.city}, {booking.address.state} - {booking.address.postalCode}
                  </p>
                </div>

                {/* Worker Assignment */}
                <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <UserCheck className="h-3.5 w-3.5" />
                    Worker Assignment
                  </div>
                  {booking.assignedWorker ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-[#182230]">
                          {booking.assignedWorker.fullName}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Assignment Status: {booking.assignedWorker.assignmentStatus} • Rating:{' '}
                          {booking.assignedWorker.averageRating.toFixed(1)} ★
                        </p>
                        {booking.assignedWorker.expiresAt &&
                          booking.assignedWorker.assignmentStatus === 'offered' && (
                            <p className="text-[11px] text-amber-700 mt-0.5">
                              Offer expires: {new Date(booking.assignedWorker.expiresAt).toLocaleString()}
                            </p>
                          )}
                      </div>
                      <Badge variant="secondary" className="capitalize">
                        {booking.assignedWorker.assignmentStatus}
                      </Badge>
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">No worker currently assigned.</p>
                  )}
                </div>

                {/* Assignment History */}
                <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <History className="h-3.5 w-3.5" />
                    Assignment History
                  </div>
                  {!booking.assignmentHistory || booking.assignmentHistory.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No worker assignments recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {booking.assignmentHistory.map((asg) => (
                        <div
                          key={asg.id}
                          className="flex items-start justify-between gap-3 border-l-2 border-[#FF8A24]/50 pl-3"
                        >
                          <div>
                            <p className="text-xs font-semibold text-[#182230]">
                              {asg.workerName}{' '}
                              <span className="ml-1 capitalize text-[11px] font-normal text-[#64748B]">
                                ({asg.status.replace('_', ' ')})
                              </span>
                            </p>
                            {asg.rejectionReason && (
                              <p className="text-[11px] text-red-600">
                                Reason: {asg.rejectionReason}
                              </p>
                            )}
                            <p className="text-[11px] text-[#64748B]">
                              Offered: {new Date(asg.offeredAt).toLocaleString()}
                              {asg.respondedAt
                                ? ` • Responded: ${new Date(asg.respondedAt).toLocaleString()}`
                                : ''}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pricing Snapshot */}
                <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <CreditCard className="h-3.5 w-3.5" />
                    Pricing Snapshot ({booking.pricing.pricingModel})
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-[#64748B]">
                      <span>Base Price</span>
                      <span>{formatCurrency(booking.pricing.basePrice, booking.pricing.currency)}</span>
                    </div>
                    <div className="flex justify-between text-[#64748B]">
                      <span>Tax</span>
                      <span>{formatCurrency(booking.pricing.taxAmount, booking.pricing.currency)}</span>
                    </div>
                    {booking.pricing.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount</span>
                        <span>-{formatCurrency(booking.pricing.discountAmount, booking.pricing.currency)}</span>
                      </div>
                    )}
                    <Separator className="my-1.5" />
                    <div className="flex justify-between text-sm font-bold text-[#182230]">
                      <span>Total Amount</span>
                      <span>{formatCurrency(booking.pricing.totalAmount, booking.pricing.currency)}</span>
                    </div>
                  </div>
                </div>

                {/* Instructions & Cancellation */}
                {booking.customerInstructions && (
                  <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <FileText className="h-3.5 w-3.5" />
                      Customer Instructions
                    </div>
                    <p className="text-xs text-[#182230] whitespace-pre-wrap">
                      {booking.customerInstructions}
                    </p>
                  </div>
                )}

                {booking.cancellationReason && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-1">
                    <p className="text-xs font-semibold uppercase text-red-700">Cancellation Reason</p>
                    <p className="text-xs text-red-800">{booking.cancellationReason}</p>
                  </div>
                )}

                {/* Status History */}
                <div className="rounded-xl border border-[#E1E5EA] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <History className="h-3.5 w-3.5" />
                    Status History
                  </div>
                  {booking.statusHistory.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No status transitions recorded.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {booking.statusHistory.map((item) => (
                        <div key={item.id} className="flex items-start justify-between gap-3 border-l-2 border-[#1746A2]/30 pl-3">
                          <div>
                            <p className="text-xs font-semibold text-[#182230] capitalize">
                              {item.fromStatus ? `${item.fromStatus.replace('_', ' ')} → ` : ''}
                              {item.toStatus.replace('_', ' ')}
                            </p>
                            {item.reason && (
                              <p className="text-[11px] text-[#64748B]">{item.reason}</p>
                            )}
                          </div>
                          <span className="shrink-0 text-[11px] text-[#64748B]">
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.title ?? ''}
        description={pendingAction?.description ?? ''}
        confirmLabel={pendingAction?.confirmLabel ?? 'Confirm'}
        confirmVariant={pendingAction?.destructive ? 'destructive' : 'default'}
        showReasonInput
        requireReason={pendingAction?.requireReason}
        isSubmitting={statusMutation.isPending}
        errorMessage={actionError}
        onConfirm={handleStatusConfirm}
        onCancel={() => {
          setPendingAction(null);
          setActionError(null);
        }}
      />
    </>
  );
};
