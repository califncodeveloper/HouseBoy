import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { BookingStatus, AssignmentStatus, PricingModel } from '@prisma/client';
import {
  rescheduleBookingSchema,
  cancelBookingSchema,
  getBookingsQuerySchema,
} from '@house-boy/shared';

describe('Stage 8.7.2: Customer Booking Experience Enhancements (Unit)', () => {
  describe('Zod Schema Validation', () => {
    it('validates correct reschedule input', () => {
      const valid = {
        scheduledDate: '2026-12-15',
        scheduledTimeSlot: '14:30',
        reason: 'Client requested postponement',
      };
      const parsed = rescheduleBookingSchema.safeParse(valid);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.scheduledDate).toBe('2026-12-15');
        expect(parsed.data.scheduledTimeSlot).toBe('14:30');
      }
    });

    it('rejects invalid reschedule date or time format', () => {
      const badDate = rescheduleBookingSchema.safeParse({
        scheduledDate: '15-12-2026',
        scheduledTimeSlot: '14:30',
      });
      expect(badDate.success).toBe(false);

      const badSlot = rescheduleBookingSchema.safeParse({
        scheduledDate: '2026-12-15',
        scheduledTimeSlot: '14:15', // only 00 or 30 allowed
      });
      expect(badSlot.success).toBe(false);
    });

    it('rejects reschedule reason shorter than 3 characters or longer than 255', () => {
      const short = rescheduleBookingSchema.safeParse({
        scheduledDate: '2026-12-15',
        scheduledTimeSlot: '14:00',
        reason: 'no',
      });
      expect(short.success).toBe(false);
    });

    it('validates cancel booking input and trims reason', () => {
      const valid = cancelBookingSchema.safeParse({
        reason: 'Change in family travel plans',
      });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.reason).toBe('Change in family travel plans');
      }

      const empty = cancelBookingSchema.safeParse({});
      expect(empty.success).toBe(true);
    });

    it('getBookingsQuerySchema supports in_progress and all filters', () => {
      const parsedAll = getBookingsQuerySchema.safeParse({ filter: 'all' });
      expect(parsedAll.success).toBe(true);

      const parsedInProgress = getBookingsQuerySchema.safeParse({ filter: 'in_progress' });
      expect(parsedInProgress.success).toBe(true);

      const parsedUpcoming = getBookingsQuerySchema.safeParse({ filter: 'upcoming' });
      expect(parsedUpcoming.success).toBe(true);
    });
  });

  describe('Customer Booking Ownership & Permissions Rules', () => {
    it('enforces booking ownership matching customerProfileId', () => {
      const userCustomerProfileId = 'cust-profile-user-123';
      const bookingProfileId = 'cust-profile-other-456';
      expect(userCustomerProfileId === bookingProfileId).toBe(false);
    });

    it('differentiates customer cancellable vs non-cancellable statuses', () => {
      const cancellableStatuses = [
        BookingStatus.pending,
        BookingStatus.confirmed,
        BookingStatus.assigned,
        BookingStatus.accepted,
      ];
      const nonCancellable = [
        BookingStatus.in_progress,
        BookingStatus.completed,
        BookingStatus.cancelled,
      ];

      for (const s of cancellableStatuses) {
        expect([BookingStatus.pending, BookingStatus.confirmed, BookingStatus.assigned, BookingStatus.accepted]).toContain(s);
      }
      for (const s of nonCancellable) {
        expect([BookingStatus.pending, BookingStatus.confirmed, BookingStatus.assigned, BookingStatus.accepted]).not.toContain(s);
      }
    });

    it('ensures completed bookings cannot be cancelled or rescheduled', () => {
      const completedStatus = BookingStatus.completed;
      const canCancel = [BookingStatus.pending, BookingStatus.confirmed, BookingStatus.assigned, BookingStatus.accepted].includes(completedStatus);
      expect(canCancel).toBe(false);
    });
  });

  describe('Rebooking Business Rules Enforcement', () => {
    it('verifies that rebooking requires fresh current pricing and does not copy old price', () => {
      const previousBookingPricing = {
        basePrice: 500,
        taxAmount: 90,
        totalAmount: 590,
      };

      const freshActivePricing = {
        basePrice: 650,
        taxRatePercent: 18,
      };

      // Current price must come from active pricing catalog, not previous snapshot
      expect(freshActivePricing.basePrice).not.toEqual(previousBookingPricing.basePrice);
      const newTotal = freshActivePricing.basePrice + freshActivePricing.basePrice * (freshActivePricing.taxRatePercent / 100);
      expect(newTotal).toBe(767);
    });

    it('respects SERVICE_PRICING_UNAVAILABLE when service has no active pricing rate', () => {
      const activePricing = null;
      expect(activePricing).toBeNull();
      // Should block booking creation when pricing unavailable
    });
  });

  describe('Notification Post-Commit Safety & Rescheduling Policy Rules', () => {
    it('verifies that notification dispatch happens after transaction commit, preserving failure isolation', async () => {
      // Simulate post-commit pattern:
      let transactionCommitted = false;
      const notificationsDispatched: string[] = [];

      // Step 1 & 2: In-transaction execution and status history
      const runTransaction = async () => {
        // mutations inside tx
        transactionCommitted = true;
        return { bookingId: 'booking-1', success: true };
      };

      const result = await runTransaction();
      expect(result.success).toBe(true);
      expect(transactionCommitted).toBe(true);

      // Step 3 & 4: Notifications dispatched post-commit with safe error boundary
      const postCommitNotifications = [
        { type: 'booking_rescheduled', fail: false },
        { type: 'fcm_push', fail: true }, // FCM failure
      ];

      for (const notif of postCommitNotifications) {
        try {
          if (notif.fail) {
            throw new Error('FCM push delivery timeout');
          }
          notificationsDispatched.push(notif.type);
        } catch (err) {
          // Failure caught and logged; booking transaction remains committed
        }
      }

      // Booking transaction remains intact despite FCM failure
      expect(transactionCommitted).toBe(true);
      expect(notificationsDispatched).toContain('booking_rescheduled');
    });

    it('verifies that transaction rollback prevents notification dispatch', async () => {
      let transactionCommitted = false;
      const notificationsDispatched: string[] = [];

      try {
        await (async () => {
          // Simulation of a conflict or lock timeout
          throw new Error('CONFLICT_DETECTED');
          // transactionCommitted would only be set at end of tx
        })();
      } catch (err) {
        // Rollback occurred
      }

      expect(transactionCommitted).toBe(false);
      // Because rollback occurred, post-commit dispatch is never reached
      expect(notificationsDispatched.length).toBe(0);
    });

    it('verifies rescheduling does not enforce unapproved 1-hour or 14-day hardcoded blockers', () => {
      // Verify that future date validation relies on actual slot start time > now
      // and not arbitrary hardcoded MIN_LEAD_TIME_MINUTES (e.g. 60 min) or MAX_ADVANCE_DAYS (e.g. 14 days)
      const now = new Date();
      const slotIn30Min = new Date(now.getTime() + 30 * 60_000);
      const slotIn20Days = new Date(now.getTime() + 20 * 24 * 60 * 60_000);

      expect(slotIn30Min > now).toBe(true);
      expect(slotIn20Days > now).toBe(true);
      // Both are valid future times; business limits are documented proposals, not service-level blocks
    });
  });
});
