import admin from 'firebase-admin';
import { env } from './env.js';
import { logger } from '../common/utils/logger.js';
import { AppError } from '../common/errors/app-error.js';

let firebaseApp: admin.app.App | null = null;
let isConfigured = false;

/**
 * Initializes Firebase Admin SDK safely.
 * If credentials are missing in development/test, reports authentication as unconfigured
 * without throwing errors, allowing the server to boot up safely.
 */
export function initializeFirebase(): { app: admin.app.App | null; isConfigured: boolean } {
  if (firebaseApp) {
    return { app: firebaseApp, isConfigured };
  }

  const hasCredentials = Boolean(
    env.FIREBASE_PROJECT_ID &&
    env.FIREBASE_CLIENT_EMAIL &&
    env.FIREBASE_PRIVATE_KEY
  );

  if (!hasCredentials) {
    if (env.NODE_ENV === 'production') {
      logger.error('Firebase Admin credentials are missing in production environment');
    } else {
      logger.warn('Firebase Admin credentials not provided. Running in unconfigured development mode.');
    }
    isConfigured = false;
    return { app: null, isConfigured: false };
  }

  try {
    if (admin.apps.length > 0) {
      firebaseApp = admin.apps[0]!;
    } else {
      const storageBucket =
        env.FIREBASE_STORAGE_BUCKET ||
        (env.FIREBASE_PROJECT_ID ? `${env.FIREBASE_PROJECT_ID}.firebasestorage.app` : undefined);
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY,
        }),
        ...(storageBucket ? { storageBucket } : {}),
      });
    }
    isConfigured = true;
    logger.info({ projectId: env.FIREBASE_PROJECT_ID }, 'Firebase Admin SDK initialized successfully');
  } catch (error) {
    isConfigured = false;
    logger.error(
      { error: error instanceof Error ? error.message : 'Unknown initialization error' },
      'Failed to initialize Firebase Admin SDK'
    );
    if (env.NODE_ENV === 'production') {
      throw new Error('Critical: Firebase initialization failed in production');
    }
  }

  return { app: firebaseApp, isConfigured };
}

// Initialize on module load
initializeFirebase();

export function isFirebaseConfigured(): boolean {
  return isConfigured && firebaseApp !== null;
}

export function getFirebaseAuth(): admin.auth.Auth {
  if (!firebaseApp || !isConfigured) {
    throw new AppError(
      503,
      'Firebase Authentication service is not configured on this server',
      'AUTH_SERVICE_UNAVAILABLE'
    );
  }
  return firebaseApp.auth();
}

export function getFirebaseMessaging(): admin.messaging.Messaging {
  if (!firebaseApp || !isConfigured) {
    throw new AppError(
      503,
      'Firebase Messaging service is not configured on this server',
      'MESSAGING_SERVICE_UNAVAILABLE'
    );
  }
  return admin.messaging(firebaseApp);
}


/**
 * Verifies an incoming Firebase ID token.
 */
export async function verifyIdToken(idToken: string): Promise<admin.auth.DecodedIdToken> {
  if (!isFirebaseConfigured()) {
    throw new AppError(
      503,
      'Authentication service is unavailable',
      'AUTH_SERVICE_UNAVAILABLE'
    );
  }

  try {
    const auth = getFirebaseAuth();
    return await auth.verifyIdToken(idToken);
  } catch (error) {
    logger.warn(
      { error: error instanceof Error ? error.message : 'Token verification failed' },
      'Failed to verify Firebase ID token'
    );
    throw new AppError(401, 'Invalid or expired authentication token', 'UNAUTHORIZED');
  }
}

export function isStorageConfigured(): boolean {
  if (!isConfigured || !firebaseApp) return false;
  const bucketName =
    env.FIREBASE_STORAGE_BUCKET ||
    (env.FIREBASE_PROJECT_ID ? `${env.FIREBASE_PROJECT_ID}.firebasestorage.app` : '');
  return Boolean(bucketName);
}

/**
 * Uploads a private verification document buffer to Firebase Storage.
 * Never makes the object public; returns the internal storage object path.
 */
export async function uploadPrivateWorkerDocument(params: {
  objectPath: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<string> {
  if (!firebaseApp || !isConfigured) {
    throw new AppError(
      503,
      'Document storage service is not configured on this server',
      'STORAGE_SERVICE_UNAVAILABLE'
    );
  }

  const bucketName =
    env.FIREBASE_STORAGE_BUCKET ||
    (env.FIREBASE_PROJECT_ID ? `${env.FIREBASE_PROJECT_ID}.firebasestorage.app` : undefined);

  if (!bucketName) {
    throw new AppError(
      503,
      'Firebase Storage bucket is not configured',
      'STORAGE_BUCKET_UNCONFIGURED'
    );
  }

  const bucket = firebaseApp.storage().bucket(bucketName);
  const file = bucket.file(params.objectPath);

  await file.save(params.buffer, {
    resumable: false,
    public: false,
    metadata: {
      contentType: params.mimeType,
      cacheControl: 'private, max-age=0, no-store',
    },
  });

  return params.objectPath;
}

/**
 * Uploads a customer profile avatar buffer to Firebase Storage.
 */
export async function uploadCustomerAvatar(params: {
  objectPath: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<string> {
  if (!firebaseApp || !isConfigured) {
    throw new AppError(
      503,
      'Storage service is not configured on this server',
      'STORAGE_SERVICE_UNAVAILABLE'
    );
  }

  const bucketName =
    env.FIREBASE_STORAGE_BUCKET ||
    (env.FIREBASE_PROJECT_ID ? `${env.FIREBASE_PROJECT_ID}.firebasestorage.app` : undefined);

  if (!bucketName) {
    throw new AppError(
      503,
      'Firebase Storage bucket is not configured',
      'STORAGE_BUCKET_UNCONFIGURED'
    );
  }

  const bucket = firebaseApp.storage().bucket(bucketName);
  const file = bucket.file(params.objectPath);

  await file.save(params.buffer, {
    resumable: false,
    public: true,
    metadata: {
      contentType: params.mimeType,
      cacheControl: 'public, max-age=86400',
    },
  });

  return `https://storage.googleapis.com/${bucketName}/${params.objectPath}`;
}

/**
 * Generates a short-lived signed read URL for an authorized admin to view a private document.
 */
export async function getPrivateDocumentSignedUrl(
  objectPath: string,
  expiresInSeconds = 300
): Promise<{ signedUrl: string; expiresAt: string }> {
  if (!firebaseApp || !isConfigured) {
    throw new AppError(
      503,
      'Document storage service is not configured on this server',
      'STORAGE_SERVICE_UNAVAILABLE'
    );
  }

  const bucketName =
    env.FIREBASE_STORAGE_BUCKET ||
    (env.FIREBASE_PROJECT_ID ? `${env.FIREBASE_PROJECT_ID}.firebasestorage.app` : undefined);

  if (!bucketName) {
    throw new AppError(
      503,
      'Firebase Storage bucket is not configured',
      'STORAGE_BUCKET_UNCONFIGURED'
    );
  }

  const expiresMs = Date.now() + expiresInSeconds * 1000;
  const bucket = firebaseApp.storage().bucket(bucketName);
  const file = bucket.file(objectPath);

  const [signedUrl] = await file.getSignedUrl({
    version: 'v4',
    action: 'read',
    expires: expiresMs,
  });

  return {
    signedUrl,
    expiresAt: new Date(expiresMs).toISOString(),
  };
}

export const firebaseService = {
  isConfigured: isFirebaseConfigured,
  isStorageConfigured,
  getFirebaseAuth,
  getFirebaseMessaging,
  verifyIdToken,
  uploadPrivateWorkerDocument,
  uploadCustomerAvatar,
  getPrivateDocumentSignedUrl,
};

