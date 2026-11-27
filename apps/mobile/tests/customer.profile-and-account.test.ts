import React from 'react';
import {
  fetchCustomerProfile,
  updateCustomerProfile,
  uploadCustomerPhoto,
  fetchCustomerPreferences,
  updateCustomerPreferences,
  requestAccountDeletion,
} from '../src/services/customer.service';
import { logout } from '../src/services/auth.service';
import { apiClient } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/auth.store';
import { queryClient } from '../src/services/queryClient';
import type { CustomerProfileDetailDto, CustomerPreferencesDto } from '@house-boy/shared';

// Mock apiClient
jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

// Mock firebase
jest.mock('../src/services/firebase', () => ({
  auth: { currentUser: { uid: 'cust-1', email: 'cust1@example.com' } },
}));

jest.mock('firebase/auth', () => ({
  signOut: jest.fn().mockResolvedValue(undefined),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
  onAuthStateChanged: jest.fn(() => jest.fn()),
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
}));

// Mock push.service
jest.mock('../src/services/push.service', () => ({
  unregisterCurrentDeviceToken: jest.fn().mockResolvedValue(undefined),
  registerDeviceForPush: jest.fn().mockResolvedValue('token-123'),
  getCurrentFcmToken: jest.fn().mockReturnValue('token-123'),
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

// Mock expo-router
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
}));

describe('Stage 8.7.1: Mobile Customer Profile & Account Management', () => {
  const mockProfile: CustomerProfileDetailDto = {
    id: 'cp-1',
    userId: 'user-cust-1',
    fullName: 'Aarav Sharma',
    email: 'aarav@example.com',
    phone: '+919876543210',
    avatarUrl: 'https://storage.googleapis.com/test/avatar.jpg',
    status: 'ACTIVE',
    preferredLanguage: 'en',
    emergencyContactName: 'Priya Sharma',
    emergencyContactPhone: '+919876543211',
    specialInstructions: 'Ring doorbell twice',
    emailVerified: true,
    phoneVerified: true,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
  };

  const mockPreferences: CustomerPreferencesDto = {
    preferredLanguage: 'en',
    notifications: {
      bookingUpdates: true,
      serviceProgress: true,
      promotional: false,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Customer API Service Integration', () => {
    it('fetchCustomerProfile calls GET /customers/profile and returns data', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Profile retrieved', data: mockProfile },
      });

      const res = await fetchCustomerProfile();
      expect(apiClient.get).toHaveBeenCalledWith('/customers/profile');
      expect(res.fullName).toBe('Aarav Sharma');
      expect(res.email).toBe('aarav@example.com');
    });

    it('updateCustomerProfile calls PATCH /customers/profile with payload', async () => {
      const updatedProfile = { ...mockProfile, fullName: 'Aarav Updated', preferredLanguage: 'hi' };
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Updated', data: updatedProfile },
      });

      const res = await updateCustomerProfile({
        fullName: 'Aarav Updated',
        preferredLanguage: 'hi',
      });

      expect(apiClient.patch).toHaveBeenCalledWith('/customers/profile', {
        fullName: 'Aarav Updated',
        preferredLanguage: 'hi',
      });
      expect(res.fullName).toBe('Aarav Updated');
      expect(res.preferredLanguage).toBe('hi');
    });

    it('uploadCustomerPhoto calls POST /customers/profile/photo', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Photo uploaded',
          data: { avatarUrl: 'https://storage.googleapis.com/test/new-avatar.jpg' },
        },
      });

      const res = await uploadCustomerPhoto({
        contentBase64: 'fake-base64',
        mimeType: 'image/jpeg',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/customers/profile/photo', {
        contentBase64: 'fake-base64',
        mimeType: 'image/jpeg',
      });
      expect(res.avatarUrl).toContain('new-avatar.jpg');
    });

    it('fetchCustomerPreferences calls GET /customers/preferences', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Preferences', data: mockPreferences },
      });

      const res = await fetchCustomerPreferences();
      expect(apiClient.get).toHaveBeenCalledWith('/customers/preferences');
      expect(res.preferredLanguage).toBe('en');
      expect(res.notifications.bookingUpdates).toBe(true);
      expect(res.notifications.serviceProgress).toBe(true);
    });

    it('updateCustomerPreferences calls PATCH /customers/preferences', async () => {
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Preferences updated',
          data: {
            preferredLanguage: 'hi',
            notifications: { bookingUpdates: true, serviceProgress: true, promotional: true },
          },
        },
      });

      const res = await updateCustomerPreferences({
        preferredLanguage: 'hi',
        promotionalNotifications: true,
      });

      expect(apiClient.patch).toHaveBeenCalledWith('/customers/preferences', {
        preferredLanguage: 'hi',
        promotionalNotifications: true,
      });
      expect(res.preferredLanguage).toBe('hi');
      expect(res.notifications.promotional).toBe(true);
    });

    it('requestAccountDeletion calls POST /customers/account-deletion-request', async () => {
      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Deactivated',
          data: { success: true, message: 'Deactivated', status: 'deactivated' },
        },
      });

      const res = await requestAccountDeletion({
        confirmation: 'DELETE',
        reason: 'Moving city',
      });

      expect(apiClient.post).toHaveBeenCalledWith('/customers/account-deletion-request', {
        confirmation: 'DELETE',
        reason: 'Moving city',
      });
      expect(res.status).toBe('deactivated');
    });
  });

  describe('2. Account Security & Session Management', () => {
    it('logout revokes push token, notifies backend, clears Zustand store and QueryClient', async () => {
      // Set initial user in auth store
      useAuthStore.setState({
        userProfile: {
          id: 'u-1',
          firebaseUid: 'fb-1',
          fullName: 'Aarav Sharma',
          email: 'aarav@example.com',
          phone: '+919876543210',
          avatarUrl: null,
          status: 'ACTIVE' as any,
          emailVerified: true,
          phoneVerified: true,
          roles: ['customer'] as any,
          customerProfile: null,
          workerProfile: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, data: { tokensRevoked: true } },
      });

      const queryClearSpy = jest.spyOn(queryClient, 'clear');

      const result = await logout();

      expect(result.localCleared).toBe(true);
      expect(useAuthStore.getState().userProfile).toBeNull();
      expect(useAuthStore.getState().roles).toHaveLength(0);
      expect(queryClearSpy).toHaveBeenCalled();
    });
  });

  describe('3. Shared Schema Validation Enforcement', () => {
    it('rejects profile update with invalid characters or excessive lengths', async () => {
      const { updateCustomerProfileSchema } = await import('@house-boy/shared');

      const invalidPayload = {
        fullName: 'A', // too short (< 2)
        preferredLanguage: 'toolongcode', // > 10 chars
      };

      const result = updateCustomerProfileSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);
    });

    it('rejects account deletion request without exact "DELETE" confirmation', async () => {
      const { customerAccountDeletionRequestSchema } = await import('@house-boy/shared');

      const invalidPayload = {
        confirmation: 'delete', // lowercase
      };

      const result = customerAccountDeletionRequestSchema.safeParse(invalidPayload);
      expect(result.success).toBe(false);

      const validPayload = {
        confirmation: 'DELETE',
      };
      const validResult = customerAccountDeletionRequestSchema.safeParse(validPayload);
      expect(validResult.success).toBe(true);
    });
  });
});
