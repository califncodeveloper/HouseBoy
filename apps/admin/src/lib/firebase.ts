import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getAnalytics, isSupported } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDniDj79uwt6foVWY0oPhOGn_fSaA4OrS0",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "house-boy-85244.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "house-boy-85244",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "house-boy-85244.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "576181334228",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:576181334228:web:47697a15f627ba1cb08b41",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-7ERFCT76P7",
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

export const getFirebaseAnalytics = async () => {
  if (typeof window !== 'undefined' && await isSupported()) {
    return getAnalytics(app);
  }
  return null;
};

export default app;
