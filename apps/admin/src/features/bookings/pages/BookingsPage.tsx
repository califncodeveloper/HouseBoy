import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { BookingStatus, type BookingSummaryDto } from '@house-boy/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  useAdminBookingOverviewQuery,
  useAdminBookingsQuery,
  useServicesFilterQuery,
  useUpdateBookingStatusMutation,
} from '../hooks/useBookings';
import { extractAdminApiError } from '../api/bookings.api';
import { BookingStatusBadge } from '../components/BookingStatusBadge';
import { BookingDetailModal } from '../components/BookingDetailModal';
import { AssignWorkerModal } from '../components/AssignWorkerModal';
import { ConfirmActionDialog } from '../components/ConfirmActionDialog';

function formatUtcTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.getUTCHours().toString().padStart(2, '0')}:${dt
    .getUTCMinutes()
    .toString()
    .padStart(2, '0')}`;
}

function formatAmount(amount: number, currency: string): string {
  return currency === 'INR' ? `₹${amount.toFixed(2)}` : `${currency} ${amount.toFixed(2)}`;
}

const OVERVIEW_CARDS: Array<{
  key: 'total' | BookingStatus;
  label: string;
  accentClass: string;
}> = [
  { key: 'total', label: 'Total Bookings', accentClass: 'text-[#182230]' },
  { key: BookingStatus.PENDING, label: 'Pending', accentClass: 'text-amber-700' },
  { key: BookingStatus.CONFIRMED, label: 'Confirmed', accentClass: 'text-[#1746A2]' },
  { key: BookingStatus.ASSIGNED, label: 'Assigned', accentClass: 'text-indigo-700' },
  { key: BookingStatus.IN_PROGRESS, label: 'In Progress', accentClass: 'text-[#C25E00]' },
  { key: BookingStatus.COMPLETED, label: 'Completed', accentClass: 'text-emerald-700' },
  { key: BookingStatus.CANCELLED, label: 'Cancelled', accentClass: 'text-red-600' },
];

export const BookingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    searchParams.get('bookingId')
  );
  const [assignTarget, setAssignTarget] = useState<BookingSummaryDto | null>(null);
  const [quickAction, setQuickAction] = useState<{
    booking: BookingSummaryDto;
    status: BookingStatus;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    requireReason?: boolean;
  } | null>(null);
  const [quickActionError, setQuickActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const paramId = searchParams.get('bookingId');
    if (paramId) {
      setSelectedBookingId(paramId);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const overviewQuery = useAdminBookingOverviewQuery();
  const servicesQuery = useServicesFilterQuery();
  const bookingsQuery = useAdminBookingsQuery({
    page,
    limit: 15,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(searchTerm ? { search: searchTerm } : {}),
    ...(serviceFilter ? { serviceId: serviceFilter } : {}),
    ...(dateFilter ? { date: dateFilter } : {}),
  });

  const statusMutation = useUpdateBookingStatusMutation();

  const handleCloseDetail = () => {
    setSelectedBookingId(null);
    if (searchParams.has('bookingId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('bookingId');
      setSearchParams(next, { replace: true });
    }
  };

  const handleQuickActionConfirm = async (reason?: string) => {
    if (!quickAction || statusMutation.isPending) return;
    setQuickActionError(null);
    try {
      await statusMutation.mutateAsync({
        bookingId: quickAction.booking.id,
        payload: {
          status: quickAction.status,
          ...(reason ? { reason } : {}),
        },
      });
      setToastMessage(
        `Booking #${quickAction.booking.bookingReference} updated to ${quickAction.status.replace('_', ' ')}.`
      );
      setQuickAction(null);
    } catch (err) {
      setQuickActionError(extractAdminApiError(err, 'Failed to update booking status.'));
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setStatusFilter('');
    setServiceFilter('');
    setDateFilter('');
    setPage(1);
  };

  const bookings = bookingsQuery.data?.items ?? [];
  const pagination = bookingsQuery.data?.pagination;
  const overview = overviewQuery.data;
  const hasFilters = Boolean(searchTerm || statusFilter || serviceFilter || dateFilter);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-[#182230]">Bookings</h1>
          <p className="text-sm text-[#64748B]">
            Dispatch management, schedule tracking, worker assignment, and order fulfillment.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs self-start sm:self-auto"
          onClick={() => {
            void overviewQuery.refetch();
            void bookingsQuery.refetch();
          }}
          disabled={bookingsQuery.isFetching}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${bookingsQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Feedback Banner */}
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {OVERVIEW_CARDS.map((card) => {
          const isSelected =
            (card.key === 'total' && statusFilter === '') || statusFilter === card.key;
          const count =
            card.key === 'total'
              ? overview?.total ?? 0
              : overview?.[card.key] ?? 0;

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusFilter(card.key === 'total' ? '' : card.key);
                setPage(1);
              }}
              className={`rounded-xl border bg-white p-3.5 text-left transition-all shadow-sm hover:border-[#1746A2]/50 ${
                isSelected ? 'border-[#1746A2] ring-1 ring-[#1746A2]/30' : 'border-[#E1E5EA]'
              }`}
            >
              <p className="text-[11px] font-medium text-[#64748B] truncate">{card.label}</p>
              <p className={`mt-1 text-xl font-bold font-heading ${card.accentClass}`}>
                {overviewQuery.isLoading ? '—' : count}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search reference or customer..."
                className="pl-9 text-xs"
                aria-label="Search bookings"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as BookingStatus | '');
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-9 w-full rounded-md border border-[#E1E5EA] bg-white px-3 text-xs text-[#182230] focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
              >
                <option value="">All Statuses</option>
                {Object.values(BookingStatus).map((st) => (
                  <option key={st} value={st}>
                    {st.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={serviceFilter}
                onChange={(e) => {
                  setServiceFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by service"
                className="h-9 w-full rounded-md border border-[#E1E5EA] bg-white px-3 text-xs text-[#182230] focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
              >
                <option value="">All Services</option>
                {(servicesQuery.data ?? []).map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by booking date"
                className="text-xs"
              />
            </div>

            <div className="md:col-span-1 flex items-center justify-end">
              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs">
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bookings Table */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardHeader className="border-b border-[#E1E5EA] py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Booking Orders {pagination ? `(${pagination.totalItems})` : ''}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {bookingsQuery.isLoading ? (
            <div className="p-6 space-y-3" data-testid="admin-bookings-loading">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 w-full animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : bookingsQuery.isError ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <AlertCircle className="h-8 w-8 text-red-500 mb-2" />
              <h3 className="text-sm font-semibold text-[#182230]">Failed to load bookings</h3>
              <p className="mt-1 max-w-md text-xs text-[#64748B]">
                {extractAdminApiError(
                  bookingsQuery.error,
                  'Could not retrieve booking records from the server.'
                )}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => void bookingsQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1746A2] mb-3">
                <CalendarCheck className="h-6 w-6" />
              </div>
              <h3 className="font-heading font-semibold text-[#182230]">No bookings found</h3>
              <p className="text-xs text-[#64748B] max-w-md mt-1">
                {hasFilters
                  ? 'No bookings match your current search or filter criteria.'
                  : 'Customer bookings will appear here once placed.'}
              </p>
              {hasFilters && (
                <Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>
                  Reset Filters
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E1E5EA] bg-[#F8F9FA] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Assigned Worker</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5EA]">
                  {bookings.map((booking) => {
                    const canConfirm = booking.status === BookingStatus.PENDING;
                    const canAssign =
                      booking.status === BookingStatus.PENDING ||
                      booking.status === BookingStatus.CONFIRMED ||
                      booking.status === BookingStatus.ASSIGNED;
                    const canCancel =
                      booking.status !== BookingStatus.COMPLETED &&
                      booking.status !== BookingStatus.CANCELLED;

                    return (
                      <tr
                        key={booking.id}
                        className="hover:bg-[#F8F9FA]/70 transition-colors"
                      >
                        <td className="px-4 py-3 font-semibold text-[#1746A2] whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(booking.id)}
                            className="hover:underline"
                          >
                            #{booking.bookingReference}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-[#182230] font-medium">
                          {booking.customerName || 'Customer'}
                        </td>
                        <td className="px-4 py-3 text-[#182230]">{booking.serviceName}</td>
                        <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">
                          <div>{booking.scheduledDate}</div>
                          <div className="text-[11px]">
                            {formatUtcTime(booking.scheduledStartTime)} –{' '}
                            {formatUtcTime(booking.scheduledEndTime)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#182230] whitespace-nowrap">
                          {formatAmount(booking.totalAmount, booking.currency)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge variant="outline" className="text-[11px] bg-slate-50 text-[#64748B]">
                            {booking.paymentIntegrationPending !== false ? 'Pending' : 'Recorded'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-[#182230]">
                          {booking.assignedWorker ? (
                            <div>
                              <span className="font-medium">{booking.assignedWorker.fullName}</span>
                              <span className="block text-[11px] text-[#64748B] capitalize">
                                {booking.assignedWorker.assignmentStatus}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#64748B]">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <BookingStatusBadge status={booking.status} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedBookingId(booking.id)}
                              title="View booking details"
                              className="h-7 px-2 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>

                            {canConfirm && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setQuickAction({
                                    booking,
                                    status: BookingStatus.CONFIRMED,
                                    title: 'Confirm Booking',
                                    description: `Confirm booking #${booking.bookingReference}?`,
                                    confirmLabel: 'Confirm',
                                  })
                                }
                                title="Confirm booking"
                                className="h-7 px-2 text-xs text-[#1746A2]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {canAssign && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setAssignTarget(booking)}
                                title="Assign worker"
                                className="h-7 px-2 text-xs text-indigo-700"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {canCancel && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setQuickAction({
                                    booking,
                                    status: BookingStatus.CANCELLED,
                                    title: 'Cancel Booking',
                                    description: `Cancel booking #${booking.bookingReference}?`,
                                    confirmLabel: 'Cancel Booking',
                                    destructive: true,
                                    requireReason: true,
                                  })
                                }
                                title="Cancel booking"
                                className="h-7 px-2 text-xs text-red-600"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E1E5EA] px-4 py-3 text-xs text-[#64748B]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 text-xs"
                >
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-8 text-xs"
                >
                  Next
                  <ChevronRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <BookingDetailModal
        bookingId={selectedBookingId}
        onClose={handleCloseDetail}
        onOpenAssign={(b) => setAssignTarget(b)}
        onActionSuccess={(msg) => setToastMessage(msg)}
      />

      <AssignWorkerModal
        booking={assignTarget}
        onClose={() => setAssignTarget(null)}
        onSuccess={(msg) => setToastMessage(msg)}
      />

      <ConfirmActionDialog
        open={Boolean(quickAction)}
        title={quickAction?.title ?? ''}
        description={quickAction?.description ?? ''}
        confirmLabel={quickAction?.confirmLabel ?? 'Confirm'}
        confirmVariant={quickAction?.destructive ? 'destructive' : 'default'}
        showReasonInput
        requireReason={quickAction?.requireReason}
        isSubmitting={statusMutation.isPending}
        errorMessage={quickActionError}
        onConfirm={handleQuickActionConfirm}
        onCancel={() => {
          setQuickAction(null);
          setQuickActionError(null);
        }}
      />
    </div>
  );
};
