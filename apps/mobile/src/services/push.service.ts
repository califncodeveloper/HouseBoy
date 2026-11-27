import { Platform } from 'react-native';
import { registerDeviceToken, unregisterDevice } from './notification.service';
import { DeviceType } from '@house-boy/shared';

let currentFcmToken: string | null = null;

export async function requestNotificationPermissions(): Promise<boolean> {
  // Graceful stub for Expo/web/emulators where native push is not configured
  return true;
}

export async function registerDeviceForPush(): Promise<string | null> {
  try {
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      return null;
    }

    const deviceType = Platform.OS === 'ios' ? DeviceType.IOS : Platform.OS === 'android' ? DeviceType.ANDROID : DeviceType.WEB;
    // Simulated or configured FCM token for client registration
    const token = currentFcmToken || `fcm_token_${Platform.OS}_${Date.now()}`;
    currentFcmToken = token;

    await registerDeviceToken({
      fcmToken: token,
      deviceType,
      appVersion: '0.1.0',
    });

    return token;
  } catch (error) {
    // Non-fatal: Push registration failure must never block app operation
    console.warn('[FCM] Device registration failed:', error);
    return null;
  }
}

export function getCurrentFcmToken(): string | null {
  return currentFcmToken;
}

export async function unregisterCurrentDeviceToken(): Promise<void> {
  if (currentFcmToken) {
    try {
      await unregisterDevice(currentFcmToken);
    } catch (err) {
      console.warn('[FCM] Failed to unregister device token on logout:', err);
    }
    currentFcmToken = null;
  }
}
