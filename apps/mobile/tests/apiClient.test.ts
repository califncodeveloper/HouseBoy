import { apiClient } from '../src/services/apiClient';
import { auth } from '../src/services/firebase';
import { useAuthStore } from '../src/store/auth.store';

// Mock Firebase auth
jest.mock('../src/services/firebase', () => ({
  auth: {
    currentUser: null,
  },
}));

describe('API Client & Token Attachment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().clearSession();
  });

  test('attaches Bearer token to request when Firebase user is authenticated', async () => {
    const mockGetIdToken = jest.fn().mockResolvedValue('mock-firebase-id-token-abc');
    (auth as any).currentUser = {
      uid: 'user-123',
      getIdToken: mockGetIdToken,
    };

    // Use adapter mock to intercept Axios dispatch without making network calls
    const mockAdapter = jest.fn().mockResolvedValue({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = mockAdapter;

    await apiClient.get('/test-endpoint');

    expect(mockGetIdToken).toHaveBeenCalledWith();
    expect(mockAdapter).toHaveBeenCalled();
    const requestConfig = mockAdapter.mock.calls[0][0];
    expect(requestConfig.headers.Authorization).toBe('Bearer mock-firebase-id-token-abc');
  });

  test('handles missing token gracefully when unauthenticated', async () => {
    (auth as any).currentUser = null;

    const mockAdapter = jest.fn().mockResolvedValue({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = mockAdapter;

    await apiClient.get('/public-endpoint');

    expect(mockAdapter).toHaveBeenCalled();
    const requestConfig = mockAdapter.mock.calls[0][0];
    expect(requestConfig.headers.Authorization).toBeUndefined();
  });

  test('skips auth token attachment when skipAuth is set', async () => {
    const mockGetIdToken = jest.fn().mockResolvedValue('mock-token');
    (auth as any).currentUser = {
      uid: 'user-123',
      getIdToken: mockGetIdToken,
    };

    const mockAdapter = jest.fn().mockResolvedValue({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });
    apiClient.defaults.adapter = mockAdapter;

    await apiClient.get('/public-endpoint', {
      headers: { 'x-skip-auth': 'true' } as any,
    });

    expect(mockGetIdToken).not.toHaveBeenCalled();
  });

  test('refreshes token and retries request once on HTTP 401', async () => {
    const mockGetIdToken = jest
      .fn()
      .mockResolvedValueOnce('initial-token')
      .mockResolvedValueOnce('fresh-refreshed-token');

    (auth as any).currentUser = {
      uid: 'user-123',
      getIdToken: mockGetIdToken,
    };

    let callCount = 0;
    const mockAdapter = jest.fn().mockImplementation((config) => {
      callCount++;
      if (callCount === 1) {
        // First attempt returns 401 Unauthorized
        const error: any = new Error('Request failed with status code 401');
        error.isAxiosError = true;
        error.config = config;
        error.response = {
          status: 401,
          statusText: 'Unauthorized',
          data: { message: 'Token expired' },
          headers: {},
          config,
        };
        return Promise.reject(error);
      }

      // Second attempt succeeds with refreshed token
      return Promise.resolve({
        data: { success: true, retried: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
    });

    apiClient.defaults.adapter = mockAdapter;

    const response = await apiClient.get('/protected-endpoint');

    expect(response.data.success).toBe(true);
    expect(callCount).toBe(2);
    expect(mockGetIdToken).toHaveBeenCalledWith(true); // Forced refresh
  });

  test('clears session and prevents infinite retry loop when refresh fails on 401', async () => {
    useAuthStore.getState().setBackendProfile({
      id: 'u1',
      firebaseUid: 'fb1',
      fullName: 'Test',
      email: 'test@example.com',
      phone: null,
      avatarUrl: null,
      status: 'active' as any,
      emailVerified: true,
      phoneVerified: false,
      roles: ['customer' as any],
      customerProfile: null,
      workerProfile: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Mock token refresh throwing an error
    const mockGetIdToken = jest
      .fn()
      .mockResolvedValueOnce('initial-token')
      .mockRejectedValueOnce(new Error('Firebase token revoked'));

    (auth as any).currentUser = {
      uid: 'user-123',
      getIdToken: mockGetIdToken,
    };

    const mockAdapter = jest.fn().mockImplementation((config) => {
      const error: any = new Error('Unauthorized');
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 401,
        statusText: 'Unauthorized',
        data: { message: 'Token revoked' },
        headers: {},
        config,
      };
      return Promise.reject(error);
    });

    apiClient.defaults.adapter = mockAdapter;

    await expect(apiClient.get('/sensitive-endpoint')).rejects.toThrow();

    // Verification: Session cleared, no infinite retry
    expect(mockAdapter).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().userProfile).toBeNull();
  });
});
