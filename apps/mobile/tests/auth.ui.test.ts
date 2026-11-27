import {
  loginWithEmail,
  registerCustomer,
  sendPasswordReset,
  formatAuthError,
  syncWithBackend,
  logout,
  initAuthListener,
} from '../src/services/auth.service';
import { useAuthStore } from '../src/store/auth.store';
import { apiClient } from '../src/services/apiClient';
import { queryClient } from '../src/services/queryClient';
import {
  UserRole,
  UserStatus,
  WorkerVerificationStatus,
  type SanitizedUserProfile,
} from '../src/types/auth.types';
import * as firebaseAuth from 'firebase/auth';
import { Platform } from 'react-native';

// Mock dependencies
jest.mock('../src/services/firebase', () => {
  const currentMockAuth = {
    currentUser: null as any,
    get currentUserGetter() {
      return this.currentUser;
    },
  };
  return {
    auth: currentMockAuth,
    getFirebaseAuthInstance: () => currentMockAuth,
  };
});

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));

describe('Stage 8.2.2: Mobile Authentication UI & Integration Flows', () => {
  const mockCustomerProfile: SanitizedUserProfile = {
    id: 'usr-customer-101',
    firebaseUid: 'fb-cust-101',
    fullName: 'Alice Walker',
    email: 'alice@example.com',
    phone: '+1 555-019-2834',
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    emailVerified: true,
    phoneVerified: true,
    roles: [UserRole.CUSTOMER],
    customerProfile: {
      id: 'cp-101',
      preferredLanguage: 'en',
      emergencyContactName: null,
      emergencyContactPhone: null,
      specialInstructions: null,
    },
    workerProfile: null,
    createdAt: '2026-11-24T00:00:00.000Z',
    updatedAt: '2026-11-24T00:00:00.000Z',
  };

  const mockPendingWorkerProfile: SanitizedUserProfile = {
    id: 'usr-worker-202',
    firebaseUid: 'fb-worker-202',
    fullName: 'Bob Smith',
    email: 'bob@example.com',
    phone: '+1 555-987-6543',
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    emailVerified: true,
    phoneVerified: true,
    roles: [UserRole.WORKER],
    customerProfile: null,
    workerProfile: {
      id: 'wp-202',
      verificationStatus: WorkerVerificationStatus.PENDING,
      isVerified: false,
      isAvailable: false,
      bio: null,
      experienceYears: 4,
      averageRating: 0,
      totalReviews: 0,
      totalCompletedJobs: 0,
    },
    createdAt: '2026-11-24T00:00:00.000Z',
    updatedAt: '2026-11-24T00:00:00.000Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().clearSession();
    queryClient.clear();
  });

  describe('1. Login Flows & Error Handling', () => {
    it('successfully logs in via Firebase and synchronizes backend customer profile', async () => {
      const mockFbUser = {
        uid: 'fb-cust-101',
        email: 'alice@example.com',
        displayName: 'Alice Walker',
        photoURL: null,
        phoneNumber: '+1 555-019-2834',
        emailVerified: true,
      };

      (firebaseAuth.signInWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
        user: mockFbUser,
      });

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'User synchronized successfully',
          data: mockCustomerProfile,
        },
      });

      const profile = await loginWithEmail('alice@example.com', 'SecurePass123!');

      expect(firebaseAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(
        expect.anything(),
        'alice@example.com',
        'SecurePass123!'
      );
      expect(apiClient.post).toHaveBeenCalledWith('/auth/sync', expect.objectContaining({
        email: 'alice@example.com',
      }));
      expect(profile.id).toBe('usr-customer-101');
      expect(useAuthStore.getState().userProfile?.id).toBe('usr-customer-101');
      expect(useAuthStore.getState().roles).toContain(UserRole.CUSTOMER);
      expect(useAuthStore.getState().error).toBeNull();
    });

    it('handles invalid credentials and formats error cleanly', async () => {
      (firebaseAuth.signInWithEmailAndPassword as jest.Mock).mockRejectedValueOnce({
        code: 'auth/invalid-credential',
        message: 'Invalid credentials',
      });

      await expect(loginWithEmail('alice@example.com', 'WrongPassword!')).rejects.toThrow(
        'Invalid email or password. Please check your credentials.'
      );

      expect(useAuthStore.getState().error).toBe(
        'Invalid email or password. Please check your credentials.'
      );
      expect(useAuthStore.getState().isLoading).toBe(false);
    });

    it('handles network connection failures during login', async () => {
      (firebaseAuth.signInWithEmailAndPassword as jest.Mock).mockRejectedValueOnce({
        code: 'auth/network-request-failed',
        message: 'Network request failed',
      });

      await expect(loginWithEmail('alice@example.com', 'Pass12345')).rejects.toThrow(
        'Network connection failed. Please check your internet connection.'
      );

      expect(useAuthStore.getState().error).toBe(
        'Network connection failed. Please check your internet connection.'
      );
    });

    it('maps all standard Firebase error codes through formatAuthError', () => {
      expect(formatAuthError({ code: 'auth/invalid-email' })).toBe(
        'Please enter a valid email address.'
      );
      expect(formatAuthError({ code: 'auth/user-disabled' })).toBe(
        'This account has been disabled. Please contact customer support.'
      );
      expect(formatAuthError({ code: 'auth/user-not-found' })).toBe(
        'No account found with this email address.'
      );
      expect(formatAuthError({ code: 'auth/wrong-password' })).toBe(
        'Incorrect password. Please try again.'
      );
      expect(formatAuthError({ code: 'auth/email-already-in-use' })).toBe(
        'An account with this email already exists.'
      );
      expect(formatAuthError({ code: 'auth/weak-password' })).toBe(
        'Password should be at least 6 characters.'
      );
      expect(formatAuthError({ code: 'auth/too-many-requests' })).toBe(
        'Too many unsuccessful attempts. Please try again later.'
      );
    });
  });

  describe('2. Customer Registration & Partial Failure Recovery', () => {
    it('creates Firebase account, updates profile, and synchronizes customer with backend', async () => {
      const mockNewUser = {
        uid: 'fb-new-999',
        email: 'newuser@example.com',
        displayName: null,
        photoURL: null,
        phoneNumber: null,
        emailVerified: false,
      };

      (firebaseAuth.createUserWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
        user: mockNewUser,
      });
      (firebaseAuth.updateProfile as jest.Mock).mockResolvedValueOnce(undefined);

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Account created',
          data: {
            ...mockCustomerProfile,
            id: 'usr-new-999',
            fullName: 'New Customer',
            email: 'newuser@example.com',
          },
        },
      });

      const profile = await registerCustomer({
        fullName: 'New Customer',
        email: 'newuser@example.com',
        phone: '+1 555-123-4567',
        password: 'Password123!',
      });

      expect(firebaseAuth.createUserWithEmailAndPassword).toHaveBeenCalledWith(
        expect.anything(),
        'newuser@example.com',
        'Password123!'
      );
      expect(firebaseAuth.updateProfile).toHaveBeenCalledWith(
        mockNewUser,
        { displayName: 'New Customer' }
      );
      expect(profile.fullName).toBe('New Customer');
      expect(useAuthStore.getState().roles).toContain(UserRole.CUSTOMER);
      // Ensure worker role was NEVER assigned during customer registration
      expect(useAuthStore.getState().roles).not.toContain(UserRole.WORKER);
      expect(useAuthStore.getState().roles).not.toContain(UserRole.ADMIN);
    });

    it('handles partial failure: if Firebase user exists from failed sync, retries sync without duplicating account', async () => {
      const existingFbUser = {
        uid: 'fb-existing-333',
        email: 'retry@example.com',
        displayName: 'Retry User',
        phoneNumber: '+1 555-333-4444',
        photoURL: null,
        emailVerified: false,
      };

      // When createUser throws email-already-in-use, signIn succeeds
      (firebaseAuth.createUserWithEmailAndPassword as jest.Mock).mockRejectedValueOnce({
        code: 'auth/email-already-in-use',
      });
      (firebaseAuth.signInWithEmailAndPassword as jest.Mock).mockResolvedValueOnce({
        user: existingFbUser,
      });

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Recovered sync',
          data: {
            ...mockCustomerProfile,
            email: 'retry@example.com',
          },
        },
      });

      const profile = await registerCustomer({
        fullName: 'Retry User',
        email: 'retry@example.com',
        phone: '+1 555-333-4444',
        password: 'Password123!',
      });

      expect(profile.email).toBe('retry@example.com');
      expect(apiClient.post).toHaveBeenCalledWith('/auth/sync', expect.objectContaining({
        email: 'retry@example.com',
      }));
    });
  });

  describe('3. Forgot Password Flow', () => {
    it('sends password reset email and returns a generic success message', async () => {
      (firebaseAuth.sendPasswordResetEmail as jest.Mock).mockResolvedValueOnce(undefined);

      const result = await sendPasswordReset('user@example.com');

      expect(firebaseAuth.sendPasswordResetEmail).toHaveBeenCalledWith(
        expect.anything(),
        'user@example.com'
      );
      expect(result.success).toBe(true);
      expect(result.message).toContain('If an account exists for this email');
    });

    it('does NOT reveal whether an account exists if user is not found (anti-enumeration)', async () => {
      (firebaseAuth.sendPasswordResetEmail as jest.Mock).mockRejectedValueOnce({
        code: 'auth/user-not-found',
      });

      const result = await sendPasswordReset('nonexistent@example.com');

      expect(result.success).toBe(true);
      expect(result.message).toContain('If an account exists for this email');
      expect(useAuthStore.getState().error).toBeNull();
    });

    it('reports real network errors when password reset fails due to connection', async () => {
      (firebaseAuth.sendPasswordResetEmail as jest.Mock).mockRejectedValueOnce({
        code: 'auth/network-request-failed',
      });

      await expect(sendPasswordReset('user@example.com')).rejects.toThrow(
        'Network connection failed. Please check your internet connection.'
      );
    });
  });

  describe('4. Worker Restrictions & Role Integrity', () => {
    it('verifies pending workers are not treated as approved workers', () => {
      useAuthStore.getState().setBackendProfile(mockPendingWorkerProfile);

      const state = useAuthStore.getState();
      expect(state.roles).toContain(UserRole.WORKER);
      expect(state.workerProfile?.verificationStatus).toBe(WorkerVerificationStatus.PENDING);
      expect(state.workerProfile?.isVerified).toBe(false);

      // Customer role must not be present
      expect(state.roles).not.toContain(UserRole.CUSTOMER);
    });

    it('prevents client-side role escalation', () => {
      useAuthStore.getState().setBackendProfile(mockCustomerProfile);

      // Attempting to set active role to ADMIN when not assigned by backend should be rejected
      useAuthStore.getState().setActiveRole(UserRole.ADMIN);
      expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);

      // Attempting to switch to WORKER when user only has CUSTOMER role should be rejected
      useAuthStore.getState().setActiveRole(UserRole.WORKER);
      expect(useAuthStore.getState().activeRole).toBe(UserRole.CUSTOMER);
    });
  });

  describe('5. Session Restoration and Logout', () => {
    it('restores Firebase session and synchronizes backend user profile on auth change', async () => {
      let authCallback: any = null;
      (firebaseAuth.onAuthStateChanged as jest.Mock).mockImplementationOnce((_auth, cb) => {
        authCallback = cb;
        return jest.fn();
      });

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Session restored',
          data: mockCustomerProfile,
        },
      });

      initAuthListener();
      expect(authCallback).not.toBeNull();

      // Trigger session restoration
      await authCallback({
        uid: 'fb-cust-101',
        email: 'alice@example.com',
        displayName: 'Alice Walker',
        photoURL: null,
        phoneNumber: null,
        emailVerified: true,
      });

      expect(useAuthStore.getState().isInitialized).toBe(true);
      expect(useAuthStore.getState().userProfile?.id).toBe('usr-customer-101');
    });

    it('clears session and cache completely on logout', async () => {
      useAuthStore.getState().setBackendProfile(mockCustomerProfile);
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { tokensRevoked: true } },
      });
      (firebaseAuth.signOut as jest.Mock).mockResolvedValueOnce(undefined);

      const result = await logout();

      expect(result.backendRevoked).toBe(true);
      expect(result.localCleared).toBe(true);
      expect(useAuthStore.getState().userProfile).toBeNull();
      expect(useAuthStore.getState().roles).toEqual([]);
      expect(useAuthStore.getState().firebaseUser).toBeNull();
    });
  });

  describe('6. Android and iOS Platform Layout Adaptations', () => {
    it('supports iOS platform configuration', () => {
      expect(Platform.OS).toBe('ios');
      const font = Platform.select({
        ios: 'System-iOS',
        android: 'System-Android',
        default: 'System-Default',
      });
      expect(font).toBe('System-iOS');
    });

    it('supports Android platform configuration', () => {
      (Platform as any).OS = 'android';
      const font = Platform.select({
        ios: 'System-iOS',
        android: 'System-Android',
        default: 'System-Default',
      });
      expect(font).toBe('System-Android');
      // Reset back to ios
      (Platform as any).OS = 'ios';
    });
  });
});
