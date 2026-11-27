export enum WorkerVerificationStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  SUSPENDED = 'suspended',
}

export type WorkerVerificationStatusType = `${WorkerVerificationStatus}`;
