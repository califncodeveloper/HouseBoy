import React from 'react';
import { Star, ChevronLeft, ChevronRight, UserCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { WorkerPerformanceReportsDto } from '@house-boy/shared';

export interface WorkerPerformanceSectionProps {
  workerReports?: WorkerPerformanceReportsDto;
  isLoading: boolean;
  page: number;
  onPageChange: (newPage: number) => void;
}

export const WorkerPerformanceSection: React.FC<WorkerPerformanceSectionProps> = ({
  workerReports,
  isLoading,
  page,
  onPageChange,
}) => {
  if (isLoading) {
    return (
      <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-64">
        <CardHeader>
          <div className="h-4 w-48 bg-slate-200 rounded" />
        </CardHeader>
      </Card>
    );
  }

  const workers = workerReports?.workers || [];
  const pagination = workerReports?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 };

  const statusVariant = (status: string) => {
    switch (status) {
      case 'approved':
        return 'success';
      case 'pending':
        return 'warning';
      case 'rejected':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold font-heading text-[#182230]">
            Worker Performance
          </h2>
          <p className="text-xs text-slate-500">
            Assigned booking volume, completion metrics, and genuine customer ratings derived from review records.
          </p>
        </div>
        <span className="text-xs text-slate-400">
          Showing {workers.length} of {pagination.total} registered workers
        </span>
      </div>

      <Card className="border-[#E1E5EA] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E1E5EA] bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Worker Details</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3 text-right">Assigned in Period</th>
                <th className="px-4 py-3 text-right">Completed</th>
                <th className="px-4 py-3 text-right">Cancelled</th>
                <th className="px-4 py-3 text-center">Avg Rating</th>
                <th className="px-4 py-3 text-right">Lifetime Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E5EA]">
              {workers.map((w) => (
                <tr key={w.workerProfileId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">{w.fullName}</div>
                    <div className="text-[11px] text-slate-400">{w.email}</div>
                    {w.phone && <div className="text-[10px] text-slate-400 font-mono">{w.phone}</div>}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={statusVariant(w.verificationStatus)} className="text-[10px] capitalize">
                      {w.verificationStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900">
                    {w.assignedBookingsCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 font-medium">
                    {w.completedBookingsCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-red-700 font-medium">
                    {w.cancelledBookingsCount}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    {w.averageRating !== null && w.totalReviews > 0 ? (
                      <div className="inline-flex items-center gap-1 font-mono font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full text-[11px]">
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                        <span>{w.averageRating.toFixed(1)}</span>
                        <span className="text-[10px] text-slate-400">({w.totalReviews})</span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">No reviews yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-700">
                    {w.totalCompletedJobsAllTime.toLocaleString()}
                  </td>
                </tr>
              ))}
              {workers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No worker records found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E1E5EA] px-4 py-2.5 text-xs text-slate-600">
            <div>
              Page <strong className="font-semibold text-slate-900">{pagination.page}</strong> of{' '}
              <strong className="font-semibold text-slate-900">{pagination.totalPages}</strong>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="h-7 px-2 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= pagination.totalPages}
                className="h-7 px-2 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
