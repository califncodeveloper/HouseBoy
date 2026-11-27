import { BookingStatus } from '@prisma/client';
import {
  assertValidBookingTransition,
  assertWorkerAllowedTransition,
  canCustomerCancel,
  canCustomerReschedule,
} from '../../src/modules/bookings/bookings.lifecycle.js';

describe('Booking Status Lifecycle (Unit)', () => {
  it('allows valid customer cancellation only for pre-execution statuses', () => {
    expect(canCustomerCancel(BookingStatus.pending)).toBe(true);
    expect(canCustomerCancel(BookingStatus.confirmed)).toBe(true);
    expect(canCustomerCancel(BookingStatus.assigned)).toBe(true);
    expect(canCustomerCancel(BookingStatus.accepted)).toBe(true);

    expect(canCustomerCancel(BookingStatus.in_progress)).toBe(false);
    expect(canCustomerCancel(BookingStatus.completed)).toBe(false);
    expect(canCustomerCancel(BookingStatus.cancelled)).toBe(false);
  });

  it('allows valid customer rescheduling only for pre-execution statuses', () => {
    expect(canCustomerReschedule(BookingStatus.pending)).toBe(true);
    expect(canCustomerReschedule(BookingStatus.confirmed)).toBe(true);
    expect(canCustomerReschedule(BookingStatus.assigned)).toBe(true);
    expect(canCustomerReschedule(BookingStatus.accepted)).toBe(true);

    expect(canCustomerReschedule(BookingStatus.in_progress)).toBe(false);
    expect(canCustomerReschedule(BookingStatus.completed)).toBe(false);
    expect(canCustomerReschedule(BookingStatus.cancelled)).toBe(false);
  });

  it('allows valid lifecycle transitions', () => {
    expect(() =>
      assertValidBookingTransition(BookingStatus.pending, BookingStatus.confirmed)
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(BookingStatus.confirmed, BookingStatus.assigned)
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(BookingStatus.assigned, BookingStatus.accepted)
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(BookingStatus.accepted, BookingStatus.in_progress)
    ).not.toThrow();
    expect(() =>
      assertValidBookingTransition(BookingStatus.in_progress, BookingStatus.completed)
    ).not.toThrow();
  });

  it('rejects invalid lifecycle transitions including terminal states', () => {
    expect(() =>
      assertValidBookingTransition(BookingStatus.completed, BookingStatus.cancelled)
    ).toThrow(/Invalid booking status transition/);
    expect(() =>
      assertValidBookingTransition(BookingStatus.cancelled, BookingStatus.confirmed)
    ).toThrow(/Invalid booking status transition/);
    expect(() =>
      assertValidBookingTransition(BookingStatus.pending, BookingStatus.completed)
    ).toThrow(/Invalid booking status transition/);
    expect(() =>
      assertValidBookingTransition(BookingStatus.pending, BookingStatus.pending)
    ).toThrow(/already in 'pending'/);
  });

  it('restricts worker transitions to accepted, in_progress, and completed', () => {
    expect(() =>
      assertWorkerAllowedTransition(BookingStatus.assigned, BookingStatus.accepted)
    ).not.toThrow();
    expect(() =>
      assertWorkerAllowedTransition(BookingStatus.accepted, BookingStatus.in_progress)
    ).not.toThrow();
    expect(() =>
      assertWorkerAllowedTransition(BookingStatus.in_progress, BookingStatus.completed)
    ).not.toThrow();

    expect(() =>
      assertWorkerAllowedTransition(BookingStatus.in_progress, BookingStatus.cancelled)
    ).toThrow(/Workers cannot transition/);
    expect(() =>
      assertWorkerAllowedTransition(BookingStatus.pending, BookingStatus.confirmed)
    ).toThrow(/Workers cannot transition/);
  });
});
