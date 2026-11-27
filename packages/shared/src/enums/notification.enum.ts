export enum NotificationType {
  BOOKING_CREATED = 'booking_created',
  WORKER_ASSIGNED = 'worker_assigned',
  WORKER_ACCEPTED = 'worker_accepted',
  BOOKING_STATUS_CHANGED = 'booking_status_changed',
  SERVICE_STARTED = 'service_started',
  SERVICE_COMPLETED = 'service_completed',
  BOOKING_CANCELLED = 'booking_cancelled',
  WORKER_OFFER_ASSIGNED = 'worker_offer_assigned',
  WORKER_OFFER_ACCEPTED = 'worker_offer_accepted',
  WORKER_OFFER_REJECTED = 'worker_offer_rejected',
  WORKER_OFFER_EXPIRED = 'worker_offer_expired',
  BOOKING_SCHEDULE_CHANGED = 'booking_schedule_changed',
  WORKER_REASSIGNMENT_PENDING = 'worker_reassignment_pending',
  SYSTEM = 'system',
}

export enum DeviceType {
  IOS = 'ios',
  ANDROID = 'android',
  WEB = 'web',
}
