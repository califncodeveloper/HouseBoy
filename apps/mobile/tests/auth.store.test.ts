import {
  useAuthStore,
  selectIsAuthenticated,
  selectIsCustomer,
  selectIsWorker,
  selectIsWorkerApproved,
  selectIsWorkerPending,
  selectIsAdmin,
  selectIsSuspended,
  selectIsInactive,
  selectIsMultiRole,
} from '../src/store/auth.store';
import {
  UserRole,
  UserStatus,
  WorkerVerificationStatus,
  type SanitizedUserProfile,
} from '../src/types/auth.types';

describe('Zustand Authentication Store & Role Handling', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  const baseUserProfile: SanitizedUserProfile = {
    id: 'usr-cust-001',
    firebaseUid: 'fb-uid-test-123',
    fullName: 'Jane Customer',
    email: 'jane@example.com',
    phone: '+1234567890',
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

  test('initial state is unauthenticated and initialized = false', () => {
    const state = useAuthStore.getState();
    expect(state.isInitialized).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.userProfile).toBeNull();
    expect(state.roles).toEqual([]);
    expect(selectIsAuthenticated(state)).toBe(false);
  });

  test('role loading strictly from backend profile', () => {
    useAuthStore.getState().setBackendProfile(baseUserProfile);

    const state = useAuthStore.getState();
    expect(state.userProfile).toEqual(baseUserProfile);
    expect(state.roles).toEqual([UserRole.CUSTOMER]);
    expect(state.customerProfile?.id).toBe('cp-001');
    expect(state.activeRole).toBe(UserRole.CUSTOMER);
    expect(selectIsCustomer(state)).toBe(true);
    expect(selectIsWorker(state)).toBe(false);
    expect(selectIsAdmin(state)).toBe(false);
    expect(selectIsAuthenticated(state)).toBe(true);
  });

  test('Customer and Worker multi-role support', () => {
    const multiRoleProfile: SanitizedUserProfile = {
      ...baseUserProfile,
      roles: [UserRole.CUSTOMER, UserRole.WORKER],
      workerProfile: {
        id: 'wp-001',
        verificationStatus: WorkerVerificationStatus.APPROVED,
        isVerified: true,
        isAvailable: true,
        bio: 'Professional cleaner',
        experienceYears: 5,
        averageRating: 4.8,
        totalReviews: 24,
        totalCompletedJobs: 30,
      },
    };

    useAuthStore.getState().setBackendProfile(multiRoleProfile);

    const state = useAuthStore.getState();
    expect(selectIsMultiRole(state)).toBe(true);
    expect(selectIsCustomer(state)).toBe(true);
    expect(selectIsWorker(state)).toBe(true);
    expect(selectIsWorkerApproved(state)).toBe(true);
    expect(selectIsWorkerPending(state)).toBe(false);

    // Can switch active role context between assigned roles
    useAuthStore.getState().setActiveRole(UserRole.WORKER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.WORKER);

    useAuthStore.getState().setActiveRole(UserRole.CUSTOMER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);

    // Cannot switch to an unassigned role (e.g. admin)
    useAuthStore.getState().setActiveRole(UserRole.ADMIN);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);
  });

  test('pending worker verification state: not treated as approved worker', () => {
    const pendingWorkerProfile: SanitizedUserProfile = {
      ...baseUserProfile,
      roles: [UserRole.WORKER],
      customerProfile: null,
      workerProfile: {
        id: 'wp-pending-001',
        verificationStatus: WorkerVerificationStatus.PENDING,
        isVerified: false,
        isAvailable: false,
        bio: 'New applicant',
        experienceYears: 1,
        averageRating: 0,
        totalReviews: 0,
        totalCompletedJobs: 0,
      },
    };

    useAuthStore.getState().setBackendProfile(pendingWorkerProfile);

    const state = useAuthStore.getState();
    expect(selectIsWorker(state)).toBe(true);
    expect(selectIsWorkerPending(state)).toBe(true);
    expect(selectIsWorkerApproved(state)).toBe(false); // Safeguard: never treat pending as approved
  });

  test('handles account suspended and inactive status correctly', () => {
    const suspendedProfile: SanitizedUserProfile = {
      ...baseUserProfile,
      status: UserStatus.SUSPENDED,
    };

    useAuthStore.getState().setBackendProfile(suspendedProfile);
    let state = useAuthStore.getState();
    expect(selectIsSuspended(state)).toBe(true);
    expect(selectIsAuthenticated(state)).toBe(false); // Suspended user is not authorized

    const inactiveProfile: SanitizedUserProfile = {
      ...baseUserProfile,
      status: UserStatus.INACTIVE,
    };

    useAuthStore.getState().setBackendProfile(inactiveProfile);
    state = useAuthStore.getState();
    expect(selectIsInactive(state)).toBe(true);
    expect(selectIsAuthenticated(state)).toBe(false); // Inactive user is not authorized
  });

  test('clearSession clears all user profiles, roles, and errors', () => {
    useAuthStore.getState().setBackendProfile(baseUserProfile);
    expect(useAuthStore.getState().userProfile).not.toBeNull();

    useAuthStore.getState().clearSession();

    const state = useAuthStore.getState();
    expect(state.firebaseUser).toBeNull();
    expect(state.userProfile).toBeNull();
    expect(state.roles).toEqual([]);
    expect(state.customerProfile).toBeNull();
    expect(state.workerProfile).toBeNull();
    expect(state.activeRole).toBeNull();
    expect(state.error).toBeNull();
    expect(selectIsAuthenticated(state)).toBe(false);
  });
});
