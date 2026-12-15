import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { registerDeviceToken, unregisterDevice } from './notification.service';
import { DeviceType } from '@house-boy/shared';

let currentFcmToken: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Android channels must match the channelId the API sends (notifications.service.ts). */
async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('hb_job_alarm', {
    name: 'New job alarms',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'job_alarm.wav',
    vibrationPattern: [0, 800, 400, 800, 400, 800],
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync('hb_booking_alerts', {
    name: 'Booking updates',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function registerDeviceForPush(): Promise<string | null> {
  try {
    // shortcut: FCM tokens on Android only. iOS yields an APNs token the API cannot send to;
    // add a Firebase messaging native module before enabling iOS push.
    if (Platform.OS !== 'android') {
      return null;
    }
    await ensureAndroidChannels();
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      return null;
    }

    const deviceType = DeviceType.ANDROID;
    const token = (await Notifications.getDevicePushTokenAsync()).data as string;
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
