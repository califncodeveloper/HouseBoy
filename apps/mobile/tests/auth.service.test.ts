import {
  syncWithBackend,
  fetchCurrentUser,
  logout,
  initAuthListener,
} from '../src/services/auth.service';
import { apiClient } from '../src/services/apiClient';
import { queryClient } from '../src/services/queryClient';
import { auth, getFirebaseAuthInstance } from '../src/services/firebase';
import { useAuthStore } from '../src/store/auth.store';
import {
  UserRole,
  UserStatus,
  WorkerVerificationStatus,
  type SanitizedUserProfile,
} from '../src/types/auth.types';
import * as firebaseAuth from 'firebase/auth';

jest.mock('../src/services/firebase', () => {
  const currentMockAuth = {
    currentUser: {
      uid: 'fb-user-123',
      getIdToken: () => Promise.resolve('mock-valid-id-token'),
    },
  };
  return {
    auth: currentMockAuth,
    getFirebaseAuthInstance: () => currentMockAuth,
  };
});

jest.mock('firebase/auth', () => ({
  signOut: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));

describe('Authentication Service & Synchronization Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().clearSession();
    queryClient.clear();
  });

  const mockProfile: SanitizedUserProfile = {
    id: 'usr-100',
    firebaseUid: 'fb-user-123',
    fullName: 'Jane Doe',
    email: 'jane@example.com',
    phone: '+1234567890',
    avatarUrl: null,
    status: UserStatus.ACTIVE,
    emailVerified: true,
    phoneVerified: true,
    roles: [UserRole.CUSTOMER],
    customerProfile: {
      id: 'cp-100',
      preferredLanguage: 'en',
      emergencyContactName: null,
      emergencyContactPhone: null,
      specialInstructions: null,
    },
    workerProfile: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  test('Firebase initialization returns stable auth instance', () => {
    const authInstance = getFirebaseAuthInstance();
    expect(authInstance).toBeDefined();
    expect(authInstance).toBe(auth);
  });

  test('successful backend synchronization populates store with sanitized profile', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Synchronized successfully',
        data: mockProfile,
      },
    } as any);

    const firebaseUser = {
      uid: 'fb-user-123',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      photoURL: null,
      phoneNumber: '+1234567890',
      emailVerified: true,
    };

    const result = await syncWithBackend(firebaseUser);

    expect(postSpy).toHaveBeenCalledWith('/auth/sync', expect.objectContaining({
      fullName: 'Jane Doe',
      email: 'jane@example.com',
    }));
    expect(result).toEqual(mockProfile);

    const state = useAuthStore.getState();
    expect(state.userProfile).toEqual(mockProfile);
    expect(state.roles).toEqual([UserRole.CUSTOMER]);
    expect(state.error).toBeNull();
  });

  test('in-flight synchronization deduplication prevents duplicate network requests', async () => {
    let resolveNetwork: (val: any) => void;
    const pendingPromise = new Promise((resolve) => {
      resolveNetwork = resolve;
    });

    const postSpy = jest.spyOn(apiClient, 'post').mockReturnValueOnce(pendingPromise as any);

    const firebaseUser = {
      uid: 'fb-user-123',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      photoURL: null,
      phoneNumber: null,
      emailVerified: true,
    };

    // Invoke sync concurrently twice for the same user
    const sync1 = syncWithBackend(firebaseUser);
    const sync2 = syncWithBackend(firebaseUser);

    resolveNetwork!({
      data: {
        success: true,
        message: 'Sync OK',
        data: mockProfile,
      },
    });

    const [res1, res2] = await Promise.all([sync1, sync2]);

    expect(postSpy).toHaveBeenCalledTimes(1); // Deduplication confirmed!
    expect(res1).toEqual(mockProfile);
    expect(res2).toEqual(mockProfile);
  });

  test('backend synchronization failure updates store error state and throws', async () => {
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Identity conflict detected' },
      },
      message: 'Request failed with 409',
    });

    const firebaseUser = {
      uid: 'fb-user-conflict',
      email: 'conflict@example.com',
      displayName: 'Conflict User',
      photoURL: null,
      phoneNumber: null,
      emailVerified: true,
    };

    await expect(syncWithBackend(firebaseUser)).rejects.toBeDefined();

    const state = useAuthStore.getState();
    expect(state.error).toBe('Identity conflict detected');
    expect(state.userProfile).toBeNull();
  });

  test('synchronization flags suspended accounts with warning', async () => {
    const suspendedProfile: SanitizedUserProfile = {
      ...mockProfile,
      status: UserStatus.SUSPENDED,
    };

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Sync OK',
        data: suspendedProfile,
      },
    } as any);

    const firebaseUser = {
      uid: 'fb-user-123',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      photoURL: null,
      phoneNumber: null,
      emailVerified: true,
    };

    await syncWithBackend(firebaseUser);

    const state = useAuthStore.getState();
    expect(state.error).toContain('suspended');
    expect(state.userProfile?.status).toBe(UserStatus.SUSPENDED);
  });

  test('fetchCurrentUser updates profile via GET /auth/me', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Profile retrieved',
        data: mockProfile,
      },
    } as any);

    const result = await fetchCurrentUser();

    expect(getSpy).toHaveBeenCalledWith('/auth/me');
    expect(result).toEqual(mockProfile);
    expect(useAuthStore.getState().userProfile).toEqual(mockProfile);
  });

  test('logout successfully calls backend revocation, Firebase signOut, clears store and query cache', async () => {
    useAuthStore.getState().setBackendProfile(mockProfile);
    queryClient.setQueryData(['user-data'], { secret: 'user-sensitive-data' });

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: { tokensRevoked: true },
      },
    } as any);

    const clearSpy = jest.spyOn(queryClient, 'clear');

    const result = await logout();

    expect(postSpy).toHaveBeenCalledWith('/auth/logout');
    expect(firebaseAuth.signOut).toHaveBeenCalledWith(auth);
    expect(result.backendRevoked).toBe(true);
    expect(result.localCleared).toBe(true);

    // Verify user-specific cache and store clearing
    expect(useAuthStore.getState().userProfile).toBeNull();
    expect(clearSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(['user-data'])).toBeUndefined();
  });

  test('logout network failure gracefully completes local logout without leaving stale data', async () => {
    useAuthStore.getState().setBackendProfile(mockProfile);

    // Mock backend network error
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('Network offline'));

    const result = await logout();

    // Verify does NOT claim server revocation succeeded
    expect(result.backendRevoked).toBe(false);
    expect(result.localCleared).toBe(true);

    // Local data still completely purged
    expect(useAuthStore.getState().userProfile).toBeNull();
    expect(firebaseAuth.signOut).toHaveBeenCalled();
  });

  test('initAuthListener sets up listener and handles sign-in and sign-out', async () => {
    let capturedCallback: (user: any) => Promise<void>;
    (firebaseAuth.onAuthStateChanged as jest.Mock).mockImplementation((_auth, callback) => {
      capturedCallback = callback;
      return jest.fn(); // Mock unsubscribe
    });

    jest.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        success: true,
        data: mockProfile,
      },
    } as any);

    const unsubscribe = initAuthListener();
    expect(firebaseAuth.onAuthStateChanged).toHaveBeenCalled();

    // Simulate session restoration after restart (authenticated user found in persistence)
    await capturedCallback!({
      uid: 'fb-user-123',
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      photoURL: null,
      phoneNumber: null,
      emailVerified: true,
    });

    expect(useAuthStore.getState().isInitialized).toBe(true);
    expect(useAuthStore.getState().userProfile).toEqual(mockProfile);

    // Simulate subsequent sign-out event
    await capturedCallback!(null);
    expect(useAuthStore.getState().userProfile).toBeNull();

    unsubscribe();
  });
});
