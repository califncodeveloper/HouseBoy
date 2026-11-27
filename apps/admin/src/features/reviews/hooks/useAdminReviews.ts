import { useQuery } from '@tanstack/react-query';
import {
  type AdminReviewsQueryParams,
  fetchAdminReviews,
} from '../api/reviews.api';

export const adminReviewsQueryKeys = {
  all: ['admin', 'reviews'] as const,
  list: (params: AdminReviewsQueryParams = {}) =>
    ['admin', 'reviews', 'list', params] as const,
};

export function useAdminReviewsQuery(params: AdminReviewsQueryParams = {}) {
  return useQuery({
    queryKey: adminReviewsQueryKeys.list(params),
    queryFn: () => fetchAdminReviews(params),
    staleTime: 1000 * 30,
    retry: 1,
  });
}
