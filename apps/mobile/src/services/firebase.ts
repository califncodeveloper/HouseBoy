import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeAuth,
  getReactNativePersistence,
  browserLocalPersistence,
  getAuth,
  type Auth,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDniDj79uwt6foVWY0oPhOGn_fSaA4OrS0',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'house-boy-85244.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'house-boy-85244',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'house-boy-85244.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '576181334228',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:576181334228:web:47697a15f627ba1cb08b41',
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-7ERFCT76P7',
};

// Prevent duplicate Firebase app initialization
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

/**
 * Initialize persistent Firebase Authentication for Expo React Native and Web.
 * Uses AsyncStorage on native platforms (iOS/Android) and browserLocalPersistence on web.
 * Catches any duplicate initialization errors safely by falling back to getAuth(app).
 */
export function getFirebaseAuthInstance(): Auth {
  try {
    if (Platform.OS === 'web') {
      return initializeAuth(app, {
        persistence: browserLocalPersistence,
      });
    }

    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // If auth instance is already initialized for this app, return existing instance
    return getAuth(app);
  }
}

export const auth = getFirebaseAuthInstance();

export default app;
