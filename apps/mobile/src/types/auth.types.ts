import {
  UserRole,
  type UserRoleType,
  UserStatus,
  type UserStatusType,
  WorkerVerificationStatus,
  type WorkerVerificationStatusType,
} from '@house-boy/shared';

export {
  UserRole,
  type UserRoleType,
  UserStatus,
  type UserStatusType,
  WorkerVerificationStatus,
  type WorkerVerificationStatusType,
};

export interface SanitizedCustomerProfile {
  id: string;
  preferredLanguage: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  specialInstructions: string | null;
}

export interface SanitizedWorkerProfile {
  id: string;
  verificationStatus: WorkerVerificationStatus | WorkerVerificationStatusType;
  isVerified: boolean;
  isAvailable: boolean;
  bio: string | null;
  experienceYears: number | null;
  averageRating: number;
  totalReviews: number;
  totalCompletedJobs: number;
}

export interface SanitizedUserProfile {
  id: string;
  firebaseUid: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatus | UserStatusType;
  emailVerified: boolean;
  phoneVerified: boolean;
  roles: (UserRole | UserRoleType)[];
  customerProfile: SanitizedCustomerProfile | null;
  workerProfile: SanitizedWorkerProfile | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface AuthFirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  phoneNumber: string | null;
  emailVerified: boolean;
}

export interface AuthSyncInput {
  fullName?: string;
  email?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  preferredLanguage?: string;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  specialInstructions?: string | null;
}

export type AuthNavigationTarget =
  | 'INITIALIZING'
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_INACTIVE'
  | 'PENDING_WORKER'
  | 'CUSTOMER_DASHBOARD'
  | 'WORKER_DASHBOARD'
  | 'MULTI_ROLE_DASHBOARD';

export interface LogoutResult {
  backendRevoked: boolean;
  localCleared: boolean;
}
