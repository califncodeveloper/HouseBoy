import { useAuthStore } from '../store/auth.store';
import {
  syncWithBackend,
  fetchCurrentUser,
  logout,
  loginWithEmail,
  registerCustomer,
  sendPasswordReset,
  type CustomerRegistrationInput,
} from '../services/auth.service';
import {
  UserRole,
  UserStatus,
  WorkerVerificationStatus,
} from '../types/auth.types';

export function useAuth() {
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const firebaseUser = useAuthStore((state) => state.firebaseUser);
  const userProfile = useAuthStore((state) => state.userProfile);
  const roles = useAuthStore((state) => state.roles);
  const customerProfile = useAuthStore((state) => state.customerProfile);
  const workerProfile = useAuthStore((state) => state.workerProfile);
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);
  const clearSession = useAuthStore((state) => state.clearSession);

  // Computed state
  const isAuthenticated = !!userProfile && userProfile.status === UserStatus.ACTIVE;
  const isCustomer = roles.includes(UserRole.CUSTOMER);
  const isWorker = roles.includes(UserRole.WORKER);
  const isMultiRole = isCustomer && isWorker;
  const isAdmin = roles.includes(UserRole.ADMIN);

  const isWorkerApproved =
    isWorker &&
    workerProfile?.verificationStatus === WorkerVerificationStatus.APPROVED &&
    workerProfile?.isVerified === true;

  const isWorkerPending =
    isWorker && workerProfile?.verificationStatus === WorkerVerificationStatus.PENDING;

  const isSuspended = userProfile?.status === UserStatus.SUSPENDED;
  const isInactive = userProfile?.status === UserStatus.INACTIVE;

  return {
    isInitialized,
    isLoading,
    error,
    firebaseUser,
    userProfile,
    roles,
    customerProfile,
    workerProfile,
    activeRole,
    isAuthenticated,
    isCustomer,
    isWorker,
    isMultiRole,
    isAdmin,
    isWorkerApproved,
    isWorkerPending,
    isSuspended,
    isInactive,
    setActiveRole,
    clearSession,
    syncWithBackend,
    fetchCurrentUser,
    logout,
    loginWithEmail,
    registerCustomer,
    sendPasswordReset,
  };
}

export type { CustomerRegistrationInput };
export default useAuth;
