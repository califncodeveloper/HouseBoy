import {
  signOut,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  type User as FirebaseUser,
  type Unsubscribe,
} from 'firebase/auth';
import { auth } from './firebase';
import { apiClient } from './apiClient';
import { queryClient } from './queryClient';
import { useAuthStore } from '../store/auth.store';
import {
  UserStatus,
  type SanitizedUserProfile,
  type AuthFirebaseUser,
  type AuthSyncInput,
  type LogoutResult,
} from '../types/auth.types';

// In-flight synchronization mutex to prevent concurrent duplicate backend sync requests
const inFlightSyncs = new Map<string, Promise<SanitizedUserProfile>>();

export interface CustomerRegistrationInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

/**
 * Maps Firebase authentication, backend HTTP errors, and network reachability issues
 * to accessible, user-friendly messages while distinguishing the failure source.
 */
export function formatAuthError(error: any): string {
  if (!error) return 'An unexpected error occurred. Please try again.';

  const code = error.code || error.response?.data?.code;

  // 1. Firebase Authentication Errors
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact customer support.';
    case 'auth/user-not-found':
      return 'No account found with this email address.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please check your credentials.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Network connection failed. Please check your internet connection.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful attempts. Please try again later.';
  }

  // 2. Explicit Backend Response Messages & HTTP Status Codes
  const status = error.response?.status;
  const backendMessage = error.response?.data?.message;

  if (backendMessage) {
    return backendMessage;
  }

  if (status === 401) {
    return 'Authentication session invalid or expired. Please sign in again.';
  }
  if (status === 403) {
    return 'Access denied. You do not have permission to perform this action.';
  }
  if (status === 404) {
    return 'The requested resource was not found on the backend.';
  }
  if (status === 409) {
    return 'Account details conflict with an existing record.';
  }
  if (status && status >= 500) {
    return 'Backend server error occurred. Please try again later.';
  }

  // 3. Network Transport & Reachability Errors
  if (code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
    return 'Backend connection timed out. Please verify the server is running and try again.';
  }
  if (code === 'ECONNREFUSED') {
    return 'Connection refused by backend server. Please verify the backend is running on port 4000.';
  }
  if (
    code === 'ERR_NETWORK' ||
    error.message === 'Network Error' ||
    Boolean(error.isAxiosError && !error.response)
  ) {
    return 'Unable to reach House Boy backend server. Please verify your phone and computer are on the same Wi-Fi network and the backend is running.';
  }

  return (
    error.message ||
    'Authentication failed. Please verify your details and try again.'
  );
}

/**
 * Synchronize Firebase authenticated identity with House Boy MySQL user profile.
 * POST /api/v1/auth/sync
 */
export async function syncWithBackend(
  firebaseUser: FirebaseUser | AuthFirebaseUser,
  input?: Partial<AuthSyncInput>
): Promise<SanitizedUserProfile> {
  const uid = firebaseUser.uid;

  // If a sync request is already in progress for this user, reuse the promise
  const existingSync = inFlightSyncs.get(uid);
  if (existingSync) {
    return existingSync;
  }

  const syncPromise = (async () => {
    try {
      useAuthStore.getState().setLoading(true);

      const payload: AuthSyncInput = {
        fullName: input?.fullName || firebaseUser.displayName || undefined,
        email: input?.email || firebaseUser.email || undefined,
        phone: input?.phone !== undefined ? input.phone : firebaseUser.phoneNumber || undefined,
        avatarUrl: input?.avatarUrl !== undefined ? input.avatarUrl : firebaseUser.photoURL || undefined,
        preferredLanguage: input?.preferredLanguage,
        emergencyContactName: input?.emergencyContactName,
        emergencyContactPhone: input?.emergencyContactPhone,
        specialInstructions: input?.specialInstructions,
      };

      const response = await apiClient.post<{
        success: boolean;
        message: string;
        data: SanitizedUserProfile;
      }>('/auth/sync', payload);

      const userProfile = response.data.data;

      // Handle account status safeguards
      if (userProfile.status === UserStatus.SUSPENDED) {
        useAuthStore
          .getState()
          .setError('Your account has been suspended. Please contact customer support.');
      } else if (userProfile.status === UserStatus.INACTIVE) {
        useAuthStore
          .getState()
          .setError('Your account is currently inactive. Please contact customer support.');
      }

      useAuthStore.getState().setBackendProfile(userProfile);
      return userProfile;
    } catch (error: any) {
      const errorMessage = formatAuthError(error);
      useAuthStore.getState().setError(errorMessage);
      throw error;
    } finally {
      inFlightSyncs.delete(uid);
      useAuthStore.getState().setLoading(false);
    }
  })();

  inFlightSyncs.set(uid, syncPromise);
  return syncPromise;
}

/**
 * Customer login with email and password via Firebase Authentication,
 * followed by automatic synchronization with backend profile.
 */
export async function loginWithEmail(
  email: string,
  password: string
): Promise<SanitizedUserProfile> {
  useAuthStore.getState().setLoading(true);
  useAuthStore.getState().setError(null);

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const firebaseUser = userCredential.user;

    useAuthStore.getState().setFirebaseUser({
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName,
      photoURL: firebaseUser.photoURL,
      phoneNumber: firebaseUser.phoneNumber,
      emailVerified: firebaseUser.emailVerified,
    });

    const profile = await syncWithBackend(firebaseUser);
    return profile;
  } catch (error: any) {
    const message = formatAuthError(error);
    useAuthStore.getState().setError(message);
    throw new Error(message);
  } finally {
    useAuthStore.getState().setLoading(false);
  }
}

/**
 * Customer registration flow:
 * 1. Create or reuse Firebase Authentication account.
 * 2. Set display name on Firebase user.
 * 3. Synchronize with House Boy backend (backend creates CUSTOMER role and profile).
 * 4. Gracefully handle partial failures so retries don't create duplicate Firebase accounts.
 */
export async function registerCustomer(
  input: CustomerRegistrationInput
): Promise<SanitizedUserProfile> {
  useAuthStore.getState().setLoading(true);
  useAuthStore.getState().setError(null);

  const trimmedEmail = input.email.trim();
  const trimmedName = input.fullName.trim();
  const trimmedPhone = input.phone.trim();

  let targetUser: FirebaseUser | AuthFirebaseUser | null = null;

  try {
    // Check if the current Firebase session already matches this email (e.g. from previous failed backend sync attempt)
    if (auth.currentUser && auth.currentUser.email?.toLowerCase() === trimmedEmail.toLowerCase()) {
      targetUser = auth.currentUser;
    } else {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, input.password);
        targetUser = userCredential.user;
      } catch (fbError: any) {
        // If email already exists in Firebase, attempt to sign in to resume sync (partial failure recovery)
        if (fbError.code === 'auth/email-already-in-use') {
          try {
            const loginCred = await signInWithEmailAndPassword(auth, trimmedEmail, input.password);
            targetUser = loginCred.user;
          } catch {
            throw fbError;
          }
        } else {
          throw fbError;
        }
      }
    }

    if (targetUser) {
      try {
        await updateProfile(targetUser as FirebaseUser, { displayName: trimmedName });
      } catch {
        // Non-blocking if profile update fails
      }
    }

    useAuthStore.getState().setFirebaseUser({
      uid: targetUser.uid,
      email: targetUser.email,
      displayName: trimmedName || targetUser.displayName,
      photoURL: targetUser.photoURL,
      phoneNumber: trimmedPhone || targetUser.phoneNumber,
      emailVerified: targetUser.emailVerified,
    });

    // Synchronize customer identity with backend (backend creates CUSTOMER role and profile)
    const profile = await syncWithBackend(targetUser, {
      fullName: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone || undefined,
    });

    return profile;
  } catch (error: any) {
    const message = formatAuthError(error);
    useAuthStore.getState().setError(message);
    throw new Error(message);
  } finally {
    useAuthStore.getState().setLoading(false);
  }
}

/**
 * Send password reset email via Firebase Authentication.
 * Always returns a generic success message to prevent user enumeration attacks.
 */
export async function sendPasswordReset(
  email: string
): Promise<{ success: boolean; message: string }> {
  useAuthStore.getState().setLoading(true);
  useAuthStore.getState().setError(null);

  const trimmedEmail = email.trim();
  const genericMessage =
    'If an account exists for this email, you will receive password reset instructions shortly. Please check your inbox and spam folder.';

  try {
    await sendPasswordResetEmail(auth, trimmedEmail);
    return { success: true, message: genericMessage };
  } catch (error: any) {
    // If user not found, return generic success message to prevent account enumeration
    if (error.code === 'auth/user-not-found') {
      return { success: true, message: genericMessage };
    }
    const message = formatAuthError(error);
    useAuthStore.getState().setError(message);
    throw new Error(message);
  } finally {
    useAuthStore.getState().setLoading(false);
  }
}

/**
 * Fetch current authenticated user profile from backend.
 * GET /api/v1/auth/me
 */
export async function fetchCurrentUser(): Promise<SanitizedUserProfile> {
  try {
    useAuthStore.getState().setLoading(true);

    const response = await apiClient.get<{
      success: boolean;
      message: string;
      data: SanitizedUserProfile;
    }>('/auth/me');

    const userProfile = response.data.data;
    useAuthStore.getState().setBackendProfile(userProfile);
    return userProfile;
  } catch (error: any) {
    const errorMessage = formatAuthError(error);
    useAuthStore.getState().setError(errorMessage);
    throw error;
  } finally {
    useAuthStore.getState().setLoading(false);
  }
}

/**
 * Full logout flow:
 * 1. Attempt server-side token revocation via POST /api/v1/auth/logout.
 * 2. Sign out of Firebase Authentication.
 * 3. Clear local Zustand profile and role state.
 * 4. Clear user-specific TanStack Query cache.
 */
export async function logout(): Promise<LogoutResult> {
  let backendRevoked = false;

  // 1. Notify backend logout endpoint
  try {
    const { unregisterCurrentDeviceToken } = await import('./push.service');
    await unregisterCurrentDeviceToken();
  } catch {
    // Non-fatal
  }

  try {
    const response = await apiClient.post<{
      success: boolean;
      data?: { tokensRevoked?: boolean };
    }>('/auth/logout');
    backendRevoked = response.data?.data?.tokensRevoked ?? true;
  } catch {
    // Backend logout failure should not block client logout cleanup
    backendRevoked = false;
  }

  // 2. Sign out of Firebase SDK
  try {
    await signOut(auth);
  } catch {
    // Continue cleanup even if Firebase signOut throws
  }

  // 3. Clear local Zustand authentication state
  useAuthStore.getState().clearSession();

  // 4. Invalidate and clear all cached queries in TanStack Query
  queryClient.clear();

  return {
    backendRevoked,
    localCleared: true,
  };
}

/**
 * Initializes the Firebase auth state change listener to synchronize session state.
 * Restores authenticated sessions on app restart and synchronizes profile from backend.
 */
export function initAuthListener(): Unsubscribe {
  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      useAuthStore.getState().setFirebaseUser({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        phoneNumber: firebaseUser.phoneNumber,
        emailVerified: firebaseUser.emailVerified,
      });

      try {
        await syncWithBackend(firebaseUser);
      } catch {
        // Error already handled in syncWithBackend
      }
    } else {
      useAuthStore.getState().clearSession();
    }

    useAuthStore.getState().setFirebaseInitialized(true);
  });
}
