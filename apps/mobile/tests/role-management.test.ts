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
import AsyncStorage from '@react-native-async-storage/async-storage';

describe('Comprehensive Customer/Worker Role Management Tests', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
    jest.clearAllMocks();
  });

  const baseCustomerProfile: SanitizedUserProfile = {
    id: 'user-001',
    firebaseUid: 'fb-uid-1',
    fullName: 'Test Customer',
    email: 'customer@houseboy.app',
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

  test('1. Customer-only account login initializes customer role and activeRole', () => {
    useAuthStore.getState().setBackendProfile(baseCustomerProfile);
    const state = useAuthStore.getState();

    expect(state.roles).toEqual([UserRole.CUSTOMER]);
    expect(state.activeRole).toBe(UserRole.CUSTOMER);
    expect(selectIsCustomer(state)).toBe(true);
    expect(selectIsWorker(state)).toBe(false);
  });

  test('2. Worker-only account login initializes worker role and activeRole without customer fallback', () => {
    const workerOnlyProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.WORKER],
      customerProfile: null,
      workerProfile: {
        id: 'wp-001',
        verificationStatus: WorkerVerificationStatus.APPROVED,
        isVerified: true,
        isAvailable: true,
        bio: 'Electrician',
        experienceYears: 4,
        averageRating: 4.9,
        totalReviews: 12,
        totalCompletedJobs: 15,
      },
    };

    useAuthStore.getState().setBackendProfile(workerOnlyProfile);
    const state = useAuthStore.getState();

    expect(state.roles).toEqual([UserRole.WORKER]);
    expect(state.activeRole).toBe(UserRole.WORKER);
    expect(selectIsCustomer(state)).toBe(false);
    expect(selectIsWorker(state)).toBe(true);
  });

  test('3, 4, 5, 6, 7. Customer becoming a worker preserves customer profile and keeps worker pending', () => {
    // Existing customer
    useAuthStore.getState().setBackendProfile(baseCustomerProfile);

    // Customer submits worker onboarding -> Backend returns dual roles with pending worker profile
    const dualRolePendingProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.CUSTOMER, UserRole.WORKER],
      workerProfile: {
        id: 'wp-new-001',
        verificationStatus: WorkerVerificationStatus.PENDING,
        isVerified: false,
        isAvailable: false,
        bio: 'Plumber applicant',
        experienceYears: 2,
        averageRating: 0,
        totalReviews: 0,
        totalCompletedJobs: 0,
      },
    };

    useAuthStore.getState().setBackendProfile(dualRolePendingProfile);
    const state = useAuthStore.getState();

    expect(state.roles).toContain(UserRole.CUSTOMER);
    expect(state.roles).toContain(UserRole.WORKER);
    expect(state.customerProfile).not.toBeNull();
    expect(state.customerProfile?.id).toBe('cp-001');
    expect(selectIsWorkerPending(state)).toBe(true);
    expect(selectIsWorkerApproved(state)).toBe(false); // Safeguard: never auto-approved
  });

  test('8. Worker approved: isWorkerApproved is true only when status=APPROVED and isVerified=true', () => {
    const approvedProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.WORKER],
      customerProfile: null,
      workerProfile: {
        id: 'wp-002',
        verificationStatus: WorkerVerificationStatus.APPROVED,
        isVerified: true,
        isAvailable: true,
        bio: 'Approved worker',
        experienceYears: 5,
        averageRating: 5.0,
        totalReviews: 2,
        totalCompletedJobs: 2,
      },
    };

    useAuthStore.getState().setBackendProfile(approvedProfile);
    const state = useAuthStore.getState();
    expect(selectIsWorkerApproved(state)).toBe(true);
  });

  test('9. Worker suspended: restricted worker experience', () => {
    const suspendedWorkerProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.WORKER],
      customerProfile: null,
      workerProfile: {
        id: 'wp-003',
        verificationStatus: WorkerVerificationStatus.SUSPENDED,
        isVerified: true,
        isAvailable: false,
        bio: 'Suspended worker',
        experienceYears: 3,
        averageRating: 3.2,
        totalReviews: 8,
        totalCompletedJobs: 10,
      },
    };

    useAuthStore.getState().setBackendProfile(suspendedWorkerProfile);
    const state = useAuthStore.getState();
    expect(selectIsWorkerApproved(state)).toBe(false);
    expect(state.workerProfile?.verificationStatus).toBe(WorkerVerificationStatus.SUSPENDED);
  });

  test('10, 11, 12, 13. Account with both roles: switching between Customer and Worker modes', () => {
    const dualRoleProfile: SanitizedUserProfile = {
      ...baseCustomerProfile,
      roles: [UserRole.CUSTOMER, UserRole.WORKER],
      workerProfile: {
        id: 'wp-dual-001',
        verificationStatus: WorkerVerificationStatus.APPROVED,
        isVerified: true,
        isAvailable: true,
        bio: 'Dual role specialist',
        experienceYears: 6,
        averageRating: 4.9,
        totalReviews: 40,
        totalCompletedJobs: 50,
      },
    };

    useAuthStore.getState().setBackendProfile(dualRoleProfile);
    expect(selectIsMultiRole(useAuthStore.getState())).toBe(true);

    // Switch to Worker mode
    const setItemSpy = jest.spyOn(AsyncStorage, 'setItem');
    const removeItemSpy = jest.spyOn(AsyncStorage, 'removeItem');

    useAuthStore.getState().setActiveRole(UserRole.WORKER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.WORKER);
    expect(setItemSpy).toHaveBeenCalledWith('@houseboy:active_role', UserRole.WORKER);

    // Switch to Customer mode
    useAuthStore.getState().setActiveRole(UserRole.CUSTOMER);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);
    expect(setItemSpy).toHaveBeenCalledWith('@houseboy:active_role', UserRole.CUSTOMER);

    // Re-synchronization from backend preserves selected active role
    useAuthStore.getState().setActiveRole(UserRole.WORKER);
    useAuthStore.getState().setBackendProfile(dualRoleProfile);
    expect(useAuthStore.getState().activeRole).toBe(UserRole.WORKER);
  });

  test('14. Logout and session clear removes active role and profile data', () => {
    const removeItemSpy = jest.spyOn(AsyncStorage, 'removeItem');
    useAuthStore.getState().setBackendProfile(baseCustomerProfile);
    useAuthStore.getState().clearSession();

    const state = useAuthStore.getState();
    expect(state.userProfile).toBeNull();
    expect(state.roles).toEqual([]);
    expect(state.activeRole).toBeNull();
    expect(removeItemSpy).toHaveBeenCalledWith('@houseboy:active_role');
  });

  test('15. Unauthorized role escalation: user cannot set activeRole to admin or unassigned role', () => {
    useAuthStore.getState().setBackendProfile(baseCustomerProfile);
    useAuthStore.getState().setActiveRole(UserRole.ADMIN);

    expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);
    expect(selectIsAdmin(useAuthStore.getState())).toBe(false);
  });
});
