import React from 'react';
import { X, Calendar, MapPin, Briefcase, Phone, Mail, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAdminCustomerDetailQuery } from '../hooks/useAdminCustomers';

interface CustomerDetailModalProps {
  customerId: string | null;
  onClose: () => void;
}

const STATUS_BADGES: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  inactive: 'bg-slate-100 text-slate-800',
  suspended: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-800',
};

const BOOKING_STATUS_BADGES: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  accepted: 'bg-purple-50 text-purple-700 border-purple-200',
  in_progress: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  customerId,
  onClose,
}) => {
  const { data: customer, isLoading, isError, error } = useAdminCustomerDetailQuery(customerId);

  if (!customerId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b pb-4">
          <h2 className="text-lg font-bold font-heading text-[#182230]">Customer Details</h2>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-[#64748B]">
            Loading customer details...
          </div>
        ) : isError || !customer ? (
          <div className="py-12 text-center text-sm text-red-600">
            {(error as any)?.message || 'Failed to load customer profile.'}
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Header info */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-[#F8F9FA] p-4 border border-[#E1E5EA]">
              <div className="flex items-center gap-3">
                {customer.avatarUrl ? (
                  <img
                    src={customer.avatarUrl}
                    alt={customer.fullName}
                    className="h-14 w-14 rounded-full object-cover border border-[#E1E5EA]"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1746A2]/10 text-xl font-bold text-[#1746A2]">
                    {customer.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#182230]">{customer.fullName}</h3>
                    <Badge className={STATUS_BADGES[customer.status] || 'bg-slate-100 text-slate-800'}>
                      {customer.status.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
                    <span className="flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />
                      {customer.email}
                    </span>
                    {customer.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {customer.phone}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Joined {new Date(customer.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E1E5EA] bg-white p-3 text-center">
                <div className="text-xl font-bold text-[#182230]">
                  {customer.stats.totalBookings}
                </div>
                <div className="text-xs text-[#64748B]">Total Bookings</div>
              </div>
              <div className="rounded-lg border border-[#E1E5EA] bg-white p-3 text-center">
                <div className="text-xl font-bold text-emerald-600">
                  {customer.stats.completedBookings}
                </div>
                <div className="text-xs text-[#64748B]">Completed</div>
              </div>
              <div className="rounded-lg border border-[#E1E5EA] bg-white p-3 text-center">
                <div className="text-xl font-bold text-red-600">
                  {customer.stats.cancelledBookings}
                </div>
                <div className="text-xs text-[#64748B]">Cancelled</div>
              </div>
            </div>

            {/* Saved Addresses Section */}
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#182230] mb-2">
                <MapPin className="h-4 w-4 text-[#1746A2]" />
                Saved Delivery Addresses ({customer.addresses.length})
              </div>
              {customer.addresses.length === 0 ? (
                <p className="text-xs text-[#64748B] italic">No addresses saved by customer.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {customer.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded-md border border-[#E1E5EA] p-3 text-xs bg-white space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#182230]">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-[#64748B]">
                        {addr.recipientName} ({addr.recipientPhone})
                      </p>
                      <p className="text-[#182230]">
                        {addr.addressLine1}
                        {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}
                      </p>
                      <p className="text-[#64748B]">
                        {addr.city}, {addr.state} - {addr.postalCode}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Bookings Section */}
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#182230] mb-2">
                <Briefcase className="h-4 w-4 text-[#1746A2]" />
                Recent Bookings
              </div>
              {customer.recentBookings.length === 0 ? (
                <p className="text-xs text-[#64748B] italic">No past bookings for this customer.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#E1E5EA]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F8F9FA] text-[#64748B]">
                      <tr>
                        <th className="p-2.5">Reference</th>
                        <th className="p-2.5">Service</th>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Amount</th>
                        <th className="p-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E5EA]">
                      {customer.recentBookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-medium text-[#182230]">{b.bookingReference}</td>
                          <td className="p-2.5 text-[#182230]">{b.serviceName}</td>
                          <td className="p-2.5 text-[#64748B]">
                            {new Date(b.scheduledDate).toLocaleDateString()}
                          </td>
                          <td className="p-2.5 font-medium text-[#182230]">₹{b.totalAmount}</td>
                          <td className="p-2.5">
                            <span
                              className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize ${
                                BOOKING_STATUS_BADGES[b.status] || 'bg-slate-100 text-slate-800'
                              }`}
                            >
                              {b.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t">
              <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
