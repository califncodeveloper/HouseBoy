import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { auth } from '@/lib/firebase';
import { useAuthStore } from '@/store/auth.store';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000/api/v1' : '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request interceptor: attach fresh Firebase ID token if available
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    let token = useAuthStore.getState().token;
    try {
      if (auth.currentUser) {
        token = await auth.currentUser.getIdToken();
        useAuthStore.getState().setToken(token);
      }
    } catch {
      // Fallback to stored token
    }

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

// Response interceptor: handle 401 unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    if (error.response?.status === 401) {
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);
