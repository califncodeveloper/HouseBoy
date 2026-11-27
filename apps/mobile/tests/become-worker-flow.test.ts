import React from 'react';
import { useAuthStore } from '../src/store/auth.store';
import {
  UserRole,
  UserStatus,
  WorkerVerificationStatus,
  type SanitizedUserProfile,
} from '../src/types/auth.types';
import { computeAuthNavigation } from '../src/hooks/useAuthNavigation';
import CustomerProfileScreen from '../app/(customer)/(tabs)/profile';
import WorkerLayout from '../app/(worker)/_layout';
import { Stack } from 'expo-router';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();

let mockAuthState: any = {
  userProfile: null,
  workerProfile: null,
  roles: [UserRole.CUSTOMER],
  setActiveRole: jest.fn(),
  isWorkerApproved: false,
  isWorkerPending: false,
  logout: jest.fn(),
  isCustomer: true,
  isWorker: false,
  isAuthenticated: true,
  isInitialized: true,
  isLoading: false,
};

jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('../src/components', () => ({
  HBButton: (props: any) => React.createElement('HBButton', props),
  ErrorState: (props: any) => React.createElement('ErrorState', props),
  LoadingSkeleton: (props: any) => React.createElement('LoadingSkeleton', props),
  NotificationCenterModal: (props: any) => React.createElement('NotificationCenterModal', props),
  HBAlert: (props: any) => React.createElement('HBAlert', props),
}));

jest.mock('expo-router', () => {
  const StackComponent: any = ({ children, ...props }: any) =>
    React.createElement('ExpoStack', props, children);
  StackComponent.Screen = (props: any) => React.createElement('ExpoStackScreen', props);

  return {
    Stack: StackComponent,
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      navigate: mockNavigate,
      back: mockBack,
    }),
  };
});

jest.mock('../src/hooks/useAuth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('../src/hooks/useCustomerQueries', () => ({
  useCustomerProfileQuery: () => ({
    data: {
      id: 'cust-user-1',
      fullName: 'Aarav Sharma',
      email: 'aarav@houseboy.app',
      status: 'ACTIVE',
    },
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
}));

function renderWithHooks<T>(fn: () => T): T {
  const states: any[] = [];
  const effects: Array<() => void> = [];
  let stateIndex = 0;

  const dispatcher = {
    useState: (initial: any) => {
      const idx = stateIndex++;
      if (states[idx] === undefined) {
        states[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (val: any) => {
        states[idx] = typeof val === 'function' ? val(states[idx]) : val;
      };
      return [states[idx], setState];
    },
    useEffect: (effect: () => void) => {
      effects.push(effect);
    },
    useCallback: (cb: any) => cb,
    useMemo: (memoFn: () => any) => memoFn(),
    useRef: (initial: any) => ({ current: initial }),
    useContext: () => ({}),
  };

  const ReactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  const prevDispatcher = ReactInternals.H || ReactInternals.ReactCurrentDispatcher?.current;
  if ('H' in ReactInternals) {
    ReactInternals.H = dispatcher;
  } else if (ReactInternals.ReactCurrentDispatcher) {
    ReactInternals.ReactCurrentDispatcher.current = dispatcher;
  }

  try {
    const result = fn();
    effects.forEach((eff) => eff());
    return result;
  } finally {
    if ('H' in ReactInternals) {
      ReactInternals.H = prevDispatcher;
    } else if (ReactInternals.ReactCurrentDispatcher) {
      ReactInternals.ReactCurrentDispatcher.current = prevDispatcher;
    }
  }
}

function findElements(node: any, predicate: (el: any) => boolean, acc: any[] = []): any[] {
  if (!node) return acc;
  if (Array.isArray(node)) {
    for (const item of node) findElements(item, predicate, acc);
    return acc;
  }
  if (typeof node === 'object') {
    if (predicate(node)) acc.push(node);
    if (node.props?.children) findElements(node.props.children, predicate, acc);
  }
  return acc;
}

describe('Become a Worker Registration & Navigation Flow Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().clearSession();
  });

  const baseCustomerProfile: SanitizedUserProfile = {
    id: 'user-001',
    firebaseUid: 'fb-001',
    fullName: 'Aarav Sharma',
    email: 'aarav@houseboy.app',
    phone: '+919876543210',
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    emailVerified: true,
    phoneVerified: true,
    roles: [UserRole.CUSTOMER],
    customerProfile: {
      id: 'cp-001',
      preferredLanguage: 'en',
      emergencyContactName: null,
      emergencyContactPhone: null,
      specialInstructions: null,
    },
    workerProfile: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  test('Requirement 1 & 2: Customer taps Become a Worker button and navigates to /(worker)/onboarding', () => {
    mockAuthState = {
      ...mockAuthState,
      userProfile: baseCustomerProfile,
      workerProfile: null,
      roles: [UserRole.CUSTOMER],
      isCustomer: true,
      isWorker: false,
      isAuthenticated: true,
    };

    const tree = renderWithHooks(() => CustomerProfileScreen());
    const onboardingBtn = findElements(
      tree,
      (el) => el.props?.testID === 'profile-worker-onboarding-shortcut'
    )[0];

    expect(onboardingBtn).toBeDefined();
    onboardingBtn.props.onPress();

    // Verify it pushes directly to /(worker)/onboarding without redirecting to customer home
    expect(mockPush).toHaveBeenCalledWith('/(worker)/onboarding');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('Requirement 2 & 5: WorkerLayout allows authenticated Customer without Worker role to access onboarding', () => {
    mockAuthState = {
      isInitialized: true,
      isLoading: false,
      isAuthenticated: true,
      isWorker: false,
      isCustomer: true,
      roles: [UserRole.CUSTOMER],
    };

    const tree = renderWithHooks(() => WorkerLayout());
    expect(tree.type).toBe(Stack);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('Requirement 4, 5 & 6: Becoming a worker preserves Customer role and adds Worker role in pending status', () => {
    // 1. Initial Customer state
    useAuthStore.getState().setBackendProfile(baseCustomerProfile);
    expect(useAuthStore.getState().roles).toEqual([UserRole.CUSTOMER]);

    // 2. Simulated registration response with dual roles
    const dualRolePendingProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.CUSTOMER, UserRole.WORKER],
      workerProfile: {
        id: 'wp-new-001',
        verificationStatus: WorkerVerificationStatus.PENDING,
        isVerified: false,
        isAvailable: false,
        bio: 'Electrical specialist applicant',
        experienceYears: 3,
        averageRating: 0,
        totalReviews: 0,
        totalCompletedJobs: 0,
      },
    };

    useAuthStore.getState().setBackendProfile(dualRolePendingProfile);
    const updatedState = useAuthStore.getState();

    // Verify Customer role and customer profile were NOT removed
    expect(updatedState.roles).toContain(UserRole.CUSTOMER);
    expect(updatedState.roles).toContain(UserRole.WORKER);
    expect(updatedState.customerProfile?.id).toBe('cp-001');

    // Verify Worker verification status is PENDING and NOT automatically approved
    expect(updatedState.workerProfile?.verificationStatus).toBe(WorkerVerificationStatus.PENDING);
    expect(updatedState.workerProfile?.isVerified).toBe(false);

    // Active role switching to WORKER works seamlessly
    useAuthStore.getState().setActiveRole(UserRole.WORKER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.WORKER);

    // Active role switching back to CUSTOMER works seamlessly
    useAuthStore.getState().setActiveRole(UserRole.CUSTOMER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);
  });

  test('Requirement 10 & 11: Pending worker navigation permissions vs Approved worker', () => {
    // Pending worker: cannot access operational worker routes
    const pendingNav = computeAuthNavigation({
      isInitialized: true,
      isLoading: false,
      isAuthenticated: true,
      isSuspended: false,
      isInactive: false,
      isCustomer: false,
      isWorker: true,
      isWorkerApproved: false,
      isWorkerPending: true,
      isMultiRole: false,
    });

    expect(pendingNav.navigationTarget).toBe('PENDING_WORKER');
    expect(pendingNav.canAccessWorkerRoutes).toBe(false);

    // Approved worker: can access operational worker routes
    const approvedNav = computeAuthNavigation({
      isInitialized: true,
      isLoading: false,
      isAuthenticated: true,
      isSuspended: false,
      isInactive: false,
      isCustomer: false,
      isWorker: true,
      isWorkerApproved: true,
      isWorkerPending: false,
      isMultiRole: false,
    });

    expect(approvedNav.navigationTarget).toBe('WORKER_DASHBOARD');
    expect(approvedNav.canAccessWorkerRoutes).toBe(true);
  });
});
