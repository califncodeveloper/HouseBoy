import { useAuth } from './useAuth';
import type { AuthNavigationTarget } from '../types/auth.types';

export interface NavigationEvaluationInput {
  isInitialized: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSuspended: boolean;
  isInactive: boolean;
  isCustomer: boolean;
  isWorker: boolean;
  isWorkerApproved: boolean;
  isWorkerPending: boolean;
  isMultiRole: boolean;
}

export interface AuthNavigationResult {
  navigationTarget: AuthNavigationTarget;
  isLoading: boolean;
  canAccessCustomerRoutes: boolean;
  canAccessWorkerRoutes: boolean;
}

/**
 * Pure evaluation function for protected navigation state decisions.
 */
export function computeAuthNavigation(input: NavigationEvaluationInput): AuthNavigationResult {
  if (!input.isInitialized || input.isLoading) {
    return {
      navigationTarget: 'INITIALIZING',
      isLoading: true,
      canAccessCustomerRoutes: false,
      canAccessWorkerRoutes: false,
    };
  }

  if (input.isSuspended) {
    return {
      navigationTarget: 'ACCOUNT_SUSPENDED',
      isLoading: false,
      canAccessCustomerRoutes: false,
      canAccessWorkerRoutes: false,
    };
  }

  if (input.isInactive) {
    return {
      navigationTarget: 'ACCOUNT_INACTIVE',
      isLoading: false,
      canAccessCustomerRoutes: false,
      canAccessWorkerRoutes: false,
    };
  }

  if (!input.isAuthenticated) {
    return {
      navigationTarget: 'UNAUTHENTICATED',
      isLoading: false,
      canAccessCustomerRoutes: false,
      canAccessWorkerRoutes: false,
    };
  }

  if (input.isMultiRole) {
    return {
      navigationTarget: 'MULTI_ROLE_DASHBOARD',
      isLoading: false,
      canAccessCustomerRoutes: true,
      canAccessWorkerRoutes: input.isWorkerApproved,
    };
  }

  if (input.isWorker) {
    if (input.isWorkerApproved) {
      return {
        navigationTarget: 'WORKER_DASHBOARD',
        isLoading: false,
        canAccessCustomerRoutes: false,
        canAccessWorkerRoutes: true,
      };
    }
    return {
      navigationTarget: 'PENDING_WORKER',
      isLoading: false,
      canAccessCustomerRoutes: false,
      canAccessWorkerRoutes: false,
    };
  }

  if (input.isCustomer) {
    return {
      navigationTarget: 'CUSTOMER_DASHBOARD',
      isLoading: false,
      canAccessCustomerRoutes: true,
      canAccessWorkerRoutes: false,
    };
  }

  return {
    navigationTarget: 'UNAUTHENTICATED',
    isLoading: false,
    canAccessCustomerRoutes: false,
    canAccessWorkerRoutes: false,
  };
}

/**
 * Calculates current navigation destination based on verified authentication and backend roles.
 */
export function useAuthNavigation(): AuthNavigationResult {
  const auth = useAuth();
  return computeAuthNavigation(auth);
}

export default useAuthNavigation;
