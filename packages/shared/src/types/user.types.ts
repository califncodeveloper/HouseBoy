import { UserRole } from '../enums/user-role.enum';
import { UserStatus } from '../enums/user-status.enum';
import { WorkerVerificationStatus } from '../enums/worker-verification-status.enum';

export interface User {
  id: string;
  email: string;
  phone?: string | null;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CustomerProfile {
  id: string;
  userId: string;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
}

export interface WorkerProfile {
  id: string;
  userId: string;
  verificationStatus: WorkerVerificationStatus;
  bio?: string | null;
  hourlyRate?: number | null;
  experienceYears?: number | null;
  isAvailable?: boolean;
}
