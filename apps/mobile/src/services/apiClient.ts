import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { auth } from './firebase';
import { useAuthStore } from '../store/auth.store';

/**
 * Mobile backend API URL configuration:
 * - Production: 'https://api.yourdomain.com/api/v1' (Configured in EXPO_PUBLIC_API_URL)
 * - Android Emulator: 'http://10.0.2.2:4000/api/v1' (Loopback interface to host machine)
 * - iOS Simulator: 'http://localhost:4000/api/v1'
 * - Physical Dev Device: 'http://<LAN_IP>:4000/api/v1' (e.g. http://192.168.1.50:4000/api/v1)
 */
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  skipAuth?: boolean;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

// Request Interceptor: Attach fresh Firebase ID token unless explicitly skipped
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const customConfig = config as CustomAxiosRequestConfig;

    if (customConfig.skipAuth || config.headers?.get?.('x-skip-auth') === 'true') {
      return config;
    }

    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        // Retrieve valid cached token (or automatically refresh if nearing expiration)
        const token = await currentUser.getIdToken();
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
    } catch {
      // Proceed without token; endpoint will return 401 if authentication is required
    }

    if (isDev) {
      // Safe development diagnostic: log method and path (no auth headers, tokens, or body)
      console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url} (Base: ${config.baseURL})`);
    }

    return config;
  },
  (error: AxiosError) => {
    if (isDev) {
      console.error('[API Request Error]', error.message);
    }
    return Promise.reject(error);
  }
);

// Response Interceptor: Diagnostics and single-attempt token refresh on 401
apiClient.interceptors.response.use(
  (response) => {
    if (isDev) {
      const url = response.config.url ?? '';
      const body = response.data;
      const isArray = body && typeof body === 'object' && 'data' in body && Array.isArray(body.data);
      const dataLen = isArray ? body.data.length : null;
      console.log(
        `[API Response] ${response.config.method?.toUpperCase()} ${url} -> HTTP ${response.status}` +
        (dataLen !== null ? ` | ${dataLen} items` : '') +
        (body && typeof body === 'object' && 'data' in body && !isArray
          ? ` | data.id=${(body.data as any)?.id ?? 'N/A'}`
          : '')
      );
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as CustomAxiosRequestConfig | undefined;

    if (isDev) {
      // Safe development diagnostic: identify request method, endpoint path, HTTP status, error code, and whether response was received
      console.warn(
        `[API Diagnostics] ${originalRequest?.method?.toUpperCase() ?? 'UNKNOWN'} ${originalRequest?.url ?? 'UNKNOWN'} | ` +
        `HTTP Status: ${error.response?.status ?? 'No Response'} | ` +
        `Error Code: ${error.code ?? 'NONE'} | ` +
        `Message: ${error.message} | ` +
        `Response Received: ${Boolean(error.response)}`
      );
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.skipAuth
    ) {
      originalRequest._retry = true;

      try {
        const currentUser = auth.currentUser;
        if (currentUser) {
          // Force refresh Firebase token via SDK
          const freshToken = await currentUser.getIdToken(true);
          if (freshToken) {
            originalRequest.headers.Authorization = `Bearer ${freshToken}`;
            return apiClient(originalRequest);
          }
        }
      } catch {
        // Token refresh failed or session was revoked
      }

      // Refresh failed or already retried: clear application session
      useAuthStore.getState().clearSession();
    }

    return Promise.reject(error);
  }
);

export default apiClient;
