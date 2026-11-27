export enum WorkerDocumentType {
  AADHAAR = 'aadhaar',
  PAN_CARD = 'pan_card',
  DRIVING_LICENSE = 'driving_license',
  POLICE_CLEARANCE = 'police_clearance',
  TRADE_CERTIFICATE = 'trade_certificate',
  OTHER = 'other',
}

export type WorkerDocumentTypeValue = `${WorkerDocumentType}`;

export enum WorkerDocumentStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

export type WorkerDocumentStatusValue = `${WorkerDocumentStatus}`;

export enum WorkerOnboardingDisplayStatus {
  NOT_STARTED = 'not_started',
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  UNDER_REVIEW = 'under_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SUSPENDED = 'suspended',
}

export type WorkerOnboardingDisplayStatusValue = `${WorkerOnboardingDisplayStatus}`;
