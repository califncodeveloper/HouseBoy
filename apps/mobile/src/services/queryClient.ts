import { QueryClient } from '@tanstack/react-query';

/**
 * Shared TanStack Query client instance for mobile application.
 * Cleared on logout to ensure no user-specific query data is leaked.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});
