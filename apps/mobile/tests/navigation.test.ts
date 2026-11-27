import { computeAuthNavigation } from '../src/hooks/useAuthNavigation';

describe('computeAuthNavigation Protected Route Decision Engine', () => {
  const baseInput = {
    isInitialized: true,
    isLoading: false,
    isAuthenticated: true,
    isSuspended: false,
    isInactive: false,
    isCustomer: true,
    isWorker: false,
    isWorkerApproved: false,
    isWorkerPending: false,
    isMultiRole: false,
  };

  test('returns INITIALIZING when store is not initialized or loading', () => {
    let nav = computeAuthNavigation({ ...baseInput, isInitialized: false, isLoading: true });
    expect(nav.navigationTarget).toBe('INITIALIZING');
    expect(nav.isLoading).toBe(true);

    nav = computeAuthNavigation({ ...baseInput, isInitialized: true, isLoading: true });
    expect(nav.navigationTarget).toBe('INITIALIZING');
  });

  test('returns UNAUTHENTICATED when initialized but not authenticated', () => {
    const nav = computeAuthNavigation({ ...baseInput, isAuthenticated: false });
    expect(nav.navigationTarget).toBe('UNAUTHENTICATED');
    expect(nav.canAccessCustomerRoutes).toBe(false);
    expect(nav.canAccessWorkerRoutes).toBe(false);
  });

  test('returns ACCOUNT_SUSPENDED when profile status is suspended', () => {
    const nav = computeAuthNavigation({ ...baseInput, isSuspended: true });
    expect(nav.navigationTarget).toBe('ACCOUNT_SUSPENDED');
    expect(nav.canAccessCustomerRoutes).toBe(false);
    expect(nav.canAccessWorkerRoutes).toBe(false);
  });

  test('returns ACCOUNT_INACTIVE when profile status is inactive', () => {
    const nav = computeAuthNavigation({ ...baseInput, isInactive: true });
    expect(nav.navigationTarget).toBe('ACCOUNT_INACTIVE');
  });

  test('returns CUSTOMER_DASHBOARD for active customer profile', () => {
    const nav = computeAuthNavigation(baseInput);
    expect(nav.navigationTarget).toBe('CUSTOMER_DASHBOARD');
    expect(nav.canAccessCustomerRoutes).toBe(true);
    expect(nav.canAccessWorkerRoutes).toBe(false);
  });

  test('returns PENDING_WORKER for worker profile awaiting approval', () => {
    const nav = computeAuthNavigation({
      ...baseInput,
      isCustomer: false,
      isWorker: true,
      isWorkerPending: true,
      isWorkerApproved: false,
    });
    expect(nav.navigationTarget).toBe('PENDING_WORKER');
    expect(nav.canAccessCustomerRoutes).toBe(false);
    expect(nav.canAccessWorkerRoutes).toBe(false);
  });

  test('returns WORKER_DASHBOARD for approved and verified worker', () => {
    const nav = computeAuthNavigation({
      ...baseInput,
      isCustomer: false,
      isWorker: true,
      isWorkerApproved: true,
      isWorkerPending: false,
    });
    expect(nav.navigationTarget).toBe('WORKER_DASHBOARD');
    expect(nav.canAccessWorkerRoutes).toBe(true);
    expect(nav.canAccessCustomerRoutes).toBe(false);
  });

  test('returns MULTI_ROLE_DASHBOARD for user with both customer and worker roles', () => {
    const nav = computeAuthNavigation({
      ...baseInput,
      isCustomer: true,
      isWorker: true,
      isMultiRole: true,
      isWorkerApproved: true,
    });
    expect(nav.navigationTarget).toBe('MULTI_ROLE_DASHBOARD');
    expect(nav.canAccessCustomerRoutes).toBe(true);
    expect(nav.canAccessWorkerRoutes).toBe(true);
  });
});
