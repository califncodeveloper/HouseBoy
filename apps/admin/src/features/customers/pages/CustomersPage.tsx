import React, { useState } from 'react';
import { Search, Users, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAdminCustomersQuery } from '../hooks/useAdminCustomers';
import { CustomerDetailModal } from '../components/CustomerDetailModal';

const STATUS_BADGE_CLASS: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  inactive: 'bg-slate-100 text-slate-800 border-slate-200',
  suspended: 'bg-red-100 text-red-800 border-red-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
};

export const CustomersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'suspended' | 'pending' | ''>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const { data: result, isLoading, isError, error } = useAdminCustomersQuery({
    page,
    limit: 15,
    search: search.trim() || undefined,
    status: statusFilter || undefined,
  });

  const customers = result?.items ?? [];
  const pagination = result?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-[#182230]">Customers</h1>
          <p className="text-sm text-[#64748B]">
            Operational view of customer accounts, delivery addresses, and booking summaries.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <Input
                placeholder="Search by customer name, email, or phone..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as any);
                setPage(1);
              }}
              className="h-9 rounded-md border border-[#E1E5EA] bg-white px-3 text-sm text-[#182230]"
            >
              <option value="">All Account Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Customers Table */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <div>
            <CardTitle className="text-base font-semibold text-[#182230]">Customer Directory</CardTitle>
            <CardDescription className="text-xs text-[#64748B]">
              Showing {customers.length} registered customers
              {pagination ? ` of ${pagination.totalItems}` : ''}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#1746A2] border-t-transparent" />
            </div>
          ) : isError ? (
            <div className="p-6 text-center text-sm text-red-600">
              Failed to load customers: {(error as any)?.message || 'Internal server error'}
            </div>
          ) : customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1746A2] mb-3">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-heading font-semibold text-[#182230]">No customers found</h3>
              <p className="text-sm text-[#64748B] max-w-sm mt-1">
                {search || statusFilter
                  ? 'No registered customers match your current filter criteria.'
                  : 'No customer accounts exist in the system.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-[#182230]">
                <thead className="bg-[#F8F9FA] text-xs font-semibold text-[#5D6A7A] uppercase border-y border-[#E1E5EA]">
                  <tr>
                    <th className="px-6 py-3">Customer</th>
                    <th className="px-6 py-3">Contact</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-center">Bookings</th>
                    <th className="px-6 py-3 text-center">Addresses</th>
                    <th className="px-6 py-3">Registered</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E5EA]">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {c.avatarUrl ? (
                            <img
                              src={c.avatarUrl}
                              alt={c.fullName}
                              className="h-10 w-10 rounded-full object-cover border border-[#E1E5EA]"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF3FD] text-sm font-bold text-[#1746A2]">
                              {c.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-[#182230]">{c.fullName}</span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="text-xs">
                          <p className="text-[#182230]">{c.email}</p>
                          <p className="text-[#64748B] mt-0.5">{c.phone || 'No phone'}</p>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <Badge
                          variant="outline"
                          className={`capitalize text-xs font-medium ${STATUS_BADGE_CLASS[c.status] || ''}`}
                        >
                          {c.status}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <Badge variant="outline" className="bg-slate-50 text-[#182230] text-xs">
                          {c.bookingsCount}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <Badge variant="outline" className="bg-slate-50 text-[#182230] text-xs">
                          {c.addressesCount}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-xs text-[#64748B]">
                        {new Date(c.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-xs text-[#1746A2] border-[#D7E3FA] hover:bg-[#EEF3FD]"
                          onClick={() => setSelectedCustomerId(c.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E1E5EA] px-6 py-3">
              <p className="text-xs text-[#64748B]">
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} customers)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="gap-1 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                  className="gap-1 text-xs"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Customer Detail Drawer/Modal */}
      <CustomerDetailModal
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </div>
  );
};
