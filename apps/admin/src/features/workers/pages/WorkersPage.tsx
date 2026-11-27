import React, { useState } from 'react';
import { Search, ShieldCheck, UserCheck } from 'lucide-react';
import {
  WORKER_VERIFICATION_STATUSES,
  type WorkerVerificationStatusType,
} from '@house-boy/shared';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useAdminServicesQuery } from '@/features/services/hooks/useAdminServices';
import { useAdminWorkersQuery } from '../hooks/useAdminWorkers';
import { extractAdminWorkerError } from '../api/workers.api';
import { WorkerDetailModal } from '../components/WorkerDetailModal';

const STATUS_BADGE_CLASS: Record<WorkerVerificationStatusType, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  suspended: 'bg-slate-200 text-slate-800',
};

export const WorkersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<WorkerVerificationStatusType | ''>('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);

  const { data: workersResult, isLoading, isError, error } = useAdminWorkersQuery({
    page,
    limit: 15,
    search: search || undefined,
    verificationStatus: statusFilter || undefined,
    serviceId: serviceFilter || undefined,
  });

  const { data: servicesData } = useAdminServicesQuery({ page: 1, limit: 100 });
  const servicesList = servicesData?.items ?? [];
  const workers = workersResult?.items ?? [];
  const pagination = workersResult?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-[#182230]">Workers</h1>
          <p className="text-sm text-[#64748B]">
            Review worker onboarding applications, verification documents, and approval status.
          </p>
        </div>
        <Button
          size="sm"
          className="gap-1.5 bg-[#FF8A24] hover:bg-[#E6781B] text-white text-xs"
          onClick={() => {
            setStatusFilter('pending');
            setPage(1);
          }}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Pending Review Queue
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <Input
                placeholder="Search by worker name, email, or phone..."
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
                setStatusFilter(e.target.value as WorkerVerificationStatusType | '');
                setPage(1);
              }}
              className="h-9 rounded-md border border-[#E1E5EA] bg-white px-3 text-sm text-[#182230]"
            >
              <option value="">All Verification Statuses</option>
              {WORKER_VERIFICATION_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>

            <select
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-[#E1E5EA] bg-white px-3 text-sm text-[#182230]"
            >
              <option value="">All Services</option>
              {servicesList.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Workers Table */}
      <Card className="border-[#E1E5EA] shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Service Professional Registry</CardTitle>
          <CardDescription>
            {pagination ? `${pagination.totalItems} total workers` : 'Manage worker verification'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-[#64748B]">Loading workers...</p>
          ) : isError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {extractAdminWorkerError(error, 'Failed to load workers.')}
            </div>
          ) : workers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-orange-50 text-[#FF8A24]">
                <UserCheck className="h-6 w-6" />
              </div>
              <h3 className="font-heading font-semibold text-[#182230]">No workers found</h3>
              <p className="mt-1 max-w-md text-sm text-[#64748B]">
                Adjust your search or filters to view matching service professionals.
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E1E5EA] text-xs font-semibold uppercase text-[#64748B]">
                      <th className="py-3 pr-4">Worker</th>
                      <th className="py-3 pr-4">Registered</th>
                      <th className="py-3 pr-4">Services</th>
                      <th className="py-3 pr-4">Verification</th>
                      <th className="py-3 pr-4">Availability</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1E5EA]">
                    {workers.map((w) => (
                      <tr key={w.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#182230]">{w.fullName}</div>
                          <div className="text-xs text-[#64748B]">
                            {w.email} {w.phone ? `• ${w.phone}` : ''}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#64748B]">
                          {new Date(w.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {w.services.slice(0, 2).map((s) => (
                              <Badge key={s.id} variant="outline" className="text-[11px]">
                                {s.name}
                              </Badge>
                            ))}
                            {w.services.length > 2 && (
                              <Badge variant="secondary" className="text-[11px]">
                                +{w.services.length - 2}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                              STATUS_BADGE_CLASS[w.verificationStatus]
                            }`}
                          >
                            {w.verificationStatus}
                          </span>
                          <div className="mt-0.5 text-[11px] text-[#64748B]">
                            {w.documentsCount} doc(s)
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#64748B]">
                          {w.verificationStatus === 'suspended'
                            ? 'Suspended'
                            : w.isAvailable
                              ? 'Active / Available'
                              : 'Unavailable'}
                          <div className="mt-0.5 text-[11px] font-medium text-amber-700">
                            {w.totalReviews > 0
                              ? `★ ${w.averageRating.toFixed(1)} (${w.totalReviews})`
                              : 'No reviews'}
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => setSelectedWorkerId(w.id)}
                          >
                            Review
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination && pagination.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-[#E1E5EA] pt-4">
                  <span className="text-xs text-[#64748B]">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!pagination.hasPrevPage}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!pagination.hasNextPage}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <WorkerDetailModal
        workerId={selectedWorkerId}
        onClose={() => setSelectedWorkerId(null)}
      />
    </div>
  );
};
