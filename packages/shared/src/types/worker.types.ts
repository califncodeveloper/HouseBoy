import type { UserStatusType } from '../enums/user-status.enum';
import type { WorkerVerificationStatusType } from '../enums/worker-verification-status.enum';
import type {
  WorkerDocumentStatusValue,
  WorkerDocumentTypeValue,
  WorkerOnboardingDisplayStatusValue,
} from '../enums/worker-document.enum';

export interface WorkerServiceItemDto {
  id: string;
  serviceId: string;
  serviceName: string;
  serviceSlug: string;
  categoryId: string;
  categoryName: string;
  isActive: boolean;
  serviceIsActive: boolean;
}

export interface WorkerVerificationDocumentDto {
  id: string;
  documentType: WorkerDocumentTypeValue;
  maskedDocumentNumber: string | null;
  status: WorkerDocumentStatusValue;
  rejectionReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWorkerDocumentWithUrlDto extends WorkerVerificationDocumentDto {
  signedUrl: string | null;
  signedUrlExpiresAt: string | null;
  storageConfigured: boolean;
}

export interface WorkerVerificationStatusDto {
  hasProfile: boolean;
  workerProfileId: string | null;
  verificationStatus: WorkerVerificationStatusType | null;
  displayStatus: WorkerOnboardingDisplayStatusValue;
  isVerified: boolean;
  isAvailable: boolean;
  rejectionReason: string | null;
  verifiedAt: string | null;
  documentsCount: number;
  verifiedDocumentsCount: number;
  rejectedDocumentsCount: number;
  pendingDocumentsCount: number;
  servicesCount: number;
  documents: WorkerVerificationDocumentDto[];
}

export interface WorkerProfileDetailDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  userStatus: UserStatusType;
  verificationStatus: WorkerVerificationStatusType;
  displayStatus: WorkerOnboardingDisplayStatusValue;
  isVerified: boolean;
  isAvailable: boolean;
  bio: string | null;
  experienceYears: number | null;
  averageRating: number;
  totalReviews: number;
  totalCompletedJobs: number;
  verifiedAt: string | null;
  rejectionReason: string | null;
  services: WorkerServiceItemDto[];
  documents: WorkerVerificationDocumentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminWorkerSummaryDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  userStatus: UserStatusType;
  verificationStatus: WorkerVerificationStatusType;
  displayStatus: WorkerOnboardingDisplayStatusValue;
  isVerified: boolean;
  isAvailable: boolean;
  experienceYears: number | null;
  services: Array<{ id: string; name: string }>;
  documentsCount: number;
  pendingDocumentsCount: number;
  totalCompletedJobs: number;
  averageRating: number;
  totalReviews: number;
  verifiedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWorkerDecisionRecordDto {
  status: WorkerVerificationStatusType;
  decidedAt: string | null;
  decidedByUserId: string | null;
  decidedByName: string | null;
  reason: string | null;
}

export interface AdminWorkerDetailDto extends WorkerProfileDetailDto {
  latestDecision: AdminWorkerDecisionRecordDto;
  documents: AdminWorkerDocumentWithUrlDto[];
}

export type WorkerAvailabilityStatus =
  | 'available'
  | 'currently_working'
  | 'on_break'
  | 'unavailable'
  | 'not_approved'
  | 'suspended';

export interface WorkerDashboardProfileDto {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  verificationStatus: WorkerVerificationStatusType;
  isVerified: boolean;
}

export interface WorkerDashboardCountsDto {
  newOffers: number;
  upcomingJobs: number;
  inProgressJobs: number;
  completedJobs: number;
}

export interface WorkerDashboardEarningsDto {
  available: boolean;
  message: string;
}

export interface WorkerDashboardSummaryDto {
  profile: WorkerDashboardProfileDto;
  availabilityStatus: WorkerAvailabilityStatus;
  availabilityMessage: string | null;
  counts: WorkerDashboardCountsDto;
  earnings: WorkerDashboardEarningsDto;
}

