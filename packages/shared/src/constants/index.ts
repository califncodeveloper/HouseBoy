export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const DEFAULT_CURRENCY = 'USD';

export const USER_ROLES = ['customer', 'worker', 'admin'] as const;
export const USER_STATUSES = ['active', 'inactive', 'suspended', 'pending'] as const;
export const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'assigned',
  'accepted',
  'in_progress',
  'completed',
  'cancelled',
] as const;
export const PAYMENT_STATUSES = [
  'pending',
  'processing',
  'paid',
  'failed',
  'refunded',
] as const;
export const WORKER_VERIFICATION_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'suspended',
] as const;

export const WORKER_DOCUMENT_TYPES = [
  'aadhaar',
  'pan_card',
  'driving_license',
  'police_clearance',
  'trade_certificate',
  'other',
] as const;

export const WORKER_DOCUMENT_STATUSES = ['pending', 'verified', 'rejected'] as const;

export const WORKER_ALLOWED_DOCUMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

export const WORKER_MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const CUSTOMER_MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const CUSTOMER_ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png'] as const;

/**
 * Proposed initial pilot working area values for Chennai.
 * IMPORTANT: These are proposed pilot areas only — NOT activated service zones.
 */
export const PROPOSED_CHENNAI_PILOT_STATE = 'Tamil Nadu';
export const PROPOSED_CHENNAI_PILOT_CITY = 'Chennai';
export const PROPOSED_CHENNAI_PILOT_PIN_CODES = [
  '600004',
  '600005',
  '600006',
  '600008',
  '600010',
  '600014',
  '600017',
  '600018',
  '600020',
  '600028',
  '600030',
  '600034',
] as const;
