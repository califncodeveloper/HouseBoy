import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAdminReviewsQuery } from '../hooks/useAdminReviews';
import { extractAdminReviewError } from '../api/reviews.api';

const RATING_FILTER_OPTIONS: Array<{ label: string; value: number | undefined }> = [
  { label: 'All Ratings', value: undefined },
  { label: '5 Stars ★★★★★', value: 5 },
  { label: '4 Stars ★★★★', value: 4 },
  { label: '3 Stars ★★★', value: 3 },
  { label: '2 Stars ★★', value: 2 },
  { label: '1 Star ★', value: 1 },
];

export const ReviewsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | undefined>(undefined);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminReviewsQuery({
    page,
    limit: 15,
    rating: ratingFilter,
    search: searchTerm || undefined,
  });

  const reviews = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#182230]">
            Customer Reviews & Ratings
          </h1>
          <p className="text-sm text-[#64748B]">
            Inspect authentic ratings and feedback submitted by customers after completed bookings.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isRefetching}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <Card className="border-[#E1E5EA]">
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                placeholder="Search by worker, customer, booking reference or comment..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Rating Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {RATING_FILTER_OPTIONS.map((opt) => {
                const isActive = ratingFilter === opt.value;
                return (
                  <Button
                    key={opt.label}
                    variant={isActive ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setRatingFilter(opt.value);
                      setPage(1);
                    }}
                    className={`text-xs ${
                      isActive
                        ? 'bg-[#1746A2] text-white hover:bg-[#123680]'
                        : 'text-[#64748B] hover:text-[#182230]'
                    }`}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Review Table Card */}
      <Card className="border-[#E1E5EA]">
        <CardHeader className="border-b border-[#E1E5EA] px-6 py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-[#182230]">
              All Customer Reviews {pagination ? `(${pagination.totalItems})` : ''}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">
              <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-[#1746A2]" />
              Loading reviews from database...
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="mb-2 h-8 w-8 text-red-500" />
              <p className="text-sm font-medium text-red-700">
                {extractAdminReviewError(error, 'Could not load reviews.')}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                className="mt-4 text-xs"
              >
                Retry
              </Button>
            </div>
          ) : reviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <MessageSquare className="mb-3 h-10 w-10 text-[#94A3B8]" />
              <h3 className="text-sm font-semibold text-[#182230]">No Reviews Found</h3>
              <p className="mt-1 text-xs text-[#64748B]">
                {searchTerm || ratingFilter !== undefined
                  ? 'No reviews match your selected filter criteria.'
                  : 'Customer reviews will appear here once bookings are completed.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E1E5EA] text-xs font-semibold text-[#64748B]">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Booking Ref</th>
                      <th className="py-3 pr-4">Service</th>
                      <th className="py-3 pr-4">Worker</th>
                      <th className="py-3 pr-4">Customer</th>
                      <th className="py-3 pr-4">Rating</th>
                      <th className="py-3">Comment / Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1E5EA]">
                    {reviews.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 pr-4 text-xs text-[#64748B] whitespace-nowrap">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs font-medium text-[#1746A2]">
                          #{r.bookingReference}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="text-xs font-medium text-[#182230]">
                            {r.service.name}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#182230]">{r.worker.fullName}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[#182230]">{r.customer.fullName}</div>
                          {r.customer.phone ? (
                            <div className="text-xs text-[#64748B]">{r.customer.phone}</div>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <Badge
                              variant="secondary"
                              className={`gap-1 text-xs font-semibold ${
                                r.rating >= 4
                                  ? 'bg-amber-100 text-amber-800'
                                  : r.rating === 3
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-red-100 text-red-800'
                              }`}
                            >
                              <Star className="h-3.5 w-3.5 fill-current" />
                              {r.rating}.0
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3 text-xs text-[#334155] max-w-xs">
                          {r.comment ? (
                            <span className="italic">"{r.comment}"</span>
                          ) : (
                            <span className="text-[#94A3B8]">No written comment</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between border-t border-[#E1E5EA] pt-4">
                  <span className="text-xs text-[#64748B]">
                    Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} reviews)
                  </span>
                  <div className="flex gap-2">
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
