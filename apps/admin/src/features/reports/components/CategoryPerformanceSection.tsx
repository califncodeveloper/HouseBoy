import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { CategoryReportsDto } from '@house-boy/shared';

export interface CategoryPerformanceSectionProps {
  categoryReports?: CategoryReportsDto;
  isLoading: boolean;
}

export const CategoryPerformanceSection: React.FC<CategoryPerformanceSectionProps> = ({
  categoryReports,
  isLoading,
}) => {
  const formatInr = (amount: number): string => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  };

  if (isLoading) {
    return (
      <Card className="border-[#E1E5EA] shadow-sm animate-pulse h-64">
        <CardHeader>
          <div className="h-4 w-48 bg-slate-200 rounded" />
        </CardHeader>
      </Card>
    );
  }

  const categories = categoryReports?.categories || [];
  const totalBookings = categoryReports?.totalBookings ?? 0;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold font-heading text-[#182230]">
          Service Category Performance
        </h2>
        <p className="text-xs text-slate-500">
          Booking volumes, completion rates, and platform booking share across the 6 core service categories.
        </p>
      </div>

      <Card className="border-[#E1E5EA] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E1E5EA] bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Service Category</th>
                <th className="px-4 py-3 text-right">Total Bookings</th>
                <th className="px-4 py-3 text-right">Completed</th>
                <th className="px-4 py-3 text-right">Cancelled</th>
                <th className="px-4 py-3">Booking Share</th>
                <th className="px-4 py-3 text-right">Revenue (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E5EA]">
              {categories.map((cat) => (
                <tr key={cat.categoryId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900">{cat.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">/{cat.slug}</div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900">
                    {cat.totalBookings.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 font-medium">
                    {cat.completedBookings.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-red-700 font-medium">
                    {cat.cancelledBookings.toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1746A2]"
                          style={{ width: `${Math.min(100, cat.sharePercentage)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-slate-600 w-10 text-right">
                        {cat.sharePercentage}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900">
                    {formatInr(cat.revenue)}
                  </td>
                </tr>
              ))}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No category activity recorded for this period
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
