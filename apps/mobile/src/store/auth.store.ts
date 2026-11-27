import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  UserRole,
  type UserRoleType,
  UserStatus,
  WorkerVerificationStatus,
  type SanitizedCustomerProfile,
  type SanitizedWorkerProfile,
  type SanitizedUserProfile,
  type AuthFirebaseUser,
} from '../types/auth.types';

const ACTIVE_ROLE_STORAGE_KEY = '@houseboy:active_role';

export interface AuthState {
  // State variables
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  firebaseUser: AuthFirebaseUser | null;
  userProfile: SanitizedUserProfile | null;
  roles: (UserRole | UserRoleType)[];
  customerProfile: SanitizedCustomerProfile | null;
  workerProfile: SanitizedWorkerProfile | null;
  activeRole: UserRole | UserRoleType | null;

  // Actions
  setFirebaseInitialized: (initialized: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setFirebaseUser: (user: AuthFirebaseUser | null) => void;
  setBackendProfile: (profile: SanitizedUserProfile) => void;
  setActiveRole: (role: UserRole | UserRoleType | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  isInitialized: false,
  isLoading: true,
  error: null,
  firebaseUser: null,
  userProfile: null,
  roles: [],
  customerProfile: null,
  workerProfile: null,
  activeRole: null,

  setFirebaseInitialized: (initialized) =>
    set({
      isInitialized: initialized,
      // If initialized and no user is present, loading resolves
      isLoading: false,
    }),

  setLoading: (loading) => set({ isLoading: loading }),

  setError: (error) => set({ error, isLoading: false }),

  setFirebaseUser: (user) => set({ firebaseUser: user }),

  /**
   * Updates state strictly from verified backend profile data.
   * Client-side role assignment or mutation is strictly forbidden.
   */
  setBackendProfile: (profile) =>
    set((state) => {
      const roles = profile.roles || [];
      const isCustomer = roles.includes(UserRole.CUSTOMER);
      const isWorker = roles.includes(UserRole.WORKER);

      // Resolve active role safely
      let newActiveRole: UserRole | UserRoleType | null = state.activeRole;
      if (state.activeRole && roles.includes(state.activeRole)) {
        newActiveRole = state.activeRole;
      } else if (isCustomer) {
        newActiveRole = UserRole.CUSTOMER;
      } else if (isWorker) {
        newActiveRole = UserRole.WORKER;
      } else if (roles.length > 0) {
        newActiveRole = roles[0];
      } else {
        newActiveRole = null;
      }

      // Set account status error if account is suspended or inactive
      let statusError: string | null = null;
      if (profile.status === UserStatus.SUSPENDED) {
        statusError = 'Your account has been suspended. Please contact customer support.';
      } else if (profile.status === UserStatus.INACTIVE) {
        statusError = 'Your account is currently inactive. Please contact customer support.';
      }

      return {
        userProfile: profile,
        roles,
        customerProfile: profile.customerProfile,
        workerProfile: profile.workerProfile,
        activeRole: newActiveRole,
        isLoading: false,
        error: statusError,
      };
    }),

  setActiveRole: (role) => {
    // Allow switching only among roles assigned by the backend
    const state = useAuthStore.getState();
    if (role && state.roles.includes(role)) {
      if (typeof AsyncStorage !== 'undefined' && AsyncStorage?.setItem) {
        AsyncStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, role).catch(() => {});
      }
      set({ activeRole: role });
    }
  },

  clearSession: () => {
    if (typeof AsyncStorage !== 'undefined' && AsyncStorage?.removeItem) {
      AsyncStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY).catch(() => {});
    }
    set({
      firebaseUser: null,
      userProfile: null,
      roles: [],
      customerProfile: null,
      workerProfile: null,
      activeRole: null,
      error: null,
      isLoading: false,
    });
  },
}));

// State selectors for clean, declarative access
export const selectIsAuthenticated = (state: AuthState): boolean =>
  !!state.userProfile && state.userProfile.status === UserStatus.ACTIVE;

export const selectIsCustomer = (state: AuthState): boolean =>
  state.roles.includes(UserRole.CUSTOMER);

export const selectIsWorker = (state: AuthState): boolean =>
  state.roles.includes(UserRole.WORKER);

export const selectIsWorkerApproved = (state: AuthState): boolean =>
  state.roles.includes(UserRole.WORKER) &&
  state.workerProfile?.verificationStatus === WorkerVerificationStatus.APPROVED &&
  state.workerProfile?.isVerified === true;

export const selectIsWorkerPending = (state: AuthState): boolean =>
  state.roles.includes(UserRole.WORKER) &&
  state.workerProfile?.verificationStatus === WorkerVerificationStatus.PENDING;

export const selectIsAdmin = (state: AuthState): boolean =>
  state.roles.includes(UserRole.ADMIN);

export const selectIsSuspended = (state: AuthState): boolean =>
  state.userProfile?.status === UserStatus.SUSPENDED;

export const selectIsInactive = (state: AuthState): boolean =>
  state.userProfile?.status === UserStatus.INACTIVE;

export const selectIsMultiRole = (state: AuthState): boolean =>
  state.roles.includes(UserRole.CUSTOMER) && state.roles.includes(UserRole.WORKER);
