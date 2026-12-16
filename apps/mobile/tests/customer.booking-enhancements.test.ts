import React from 'react';
import { BookingStatus } from '@house-boy/shared';
import * as customerQueries from '../src/hooks/useCustomerQueries';
import CustomerBookingsScreen from '../app/(customer)/(tabs)/bookings';
import BookingDetailScreen from '../app/(customer)/booking-detail';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'bk-456' }),
}));

function renderWithHooks<T>(fn: () => T): T {
  let stateIndex = 0;
  const states: any[] = [];
  const effects: Array<() => void> = [];

  const dispatcher = {
    useState: (initial: any) => {
      const idx = stateIndex++;
      if (states[idx] === undefined) {
        states[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (val: any) => {
        states[idx] = typeof val === 'function' ? val(states[idx]) : val;
      };
      return [states[idx], setState];
    },
    useEffect: (effect: () => void) => {
      effects.push(effect);
    },
    useCallback: (cb: any) => cb,
    useMemo: (memoFn: () => any) => memoFn(),
    useRef: (initial: any) => ({ current: initial }),
    useContext: () => ({}),
  };

  const ReactInternals =
    (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ||
    (React as any).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

  const prevDispatcher = ReactInternals.H || ReactInternals.ReactCurrentDispatcher?.current;
  if ('H' in ReactInternals) {
    ReactInternals.H = dispatcher;
  } else if (ReactInternals.ReactCurrentDispatcher) {
    ReactInternals.ReactCurrentDispatcher.current = dispatcher;
  }

  try {
    const result = fn();
    effects.forEach((eff) => eff());
    return result;
  } finally {
    if ('H' in ReactInternals) {
      ReactInternals.H = prevDispatcher;
    } else if (ReactInternals.ReactCurrentDispatcher) {
      ReactInternals.ReactCurrentDispatcher.current = prevDispatcher;
    }
  }
}

function collectElementsTextAndTestIds(
  element: any,
  acc: { testIDs: string[]; texts: string[] }
) {
  if (!element) return;
  if (Array.isArray(element)) {
    element.forEach((child) => collectElementsTextAndTestIds(child, acc));
    return;
  }
  if (typeof element === 'string' || typeof element === 'number') {
    acc.texts.push(String(element));
    return;
  }
  if (element.props) {
    if (element.props.testID) {
      acc.testIDs.push(element.props.testID);
    }
    if (element.props.title) {
      acc.texts.push(String(element.props.title));
    }
    if (typeof element.props.children === 'string') {
      acc.texts.push(element.props.children);
    } else if (Array.isArray(element.props.children)) {
      element.props.children.forEach((child: any) =>
        collectElementsTextAndTestIds(child, acc)
      );
    } else if (typeof element.props.children === 'object') {
      collectElementsTextAndTestIds(element.props.children, acc);
    }
  }
}

describe('Stage 8.7.2: Mobile Customer Booking Experience (Unit)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Customer Bookings List Screen', () => {
    it('renders all 5 filter tabs (All, Upcoming, In Progress, Completed, Cancelled)', () => {
      jest.spyOn(customerQueries, 'useBookingsListQuery').mockReturnValue({
        data: {
          items: [],
          pagination: {
            page: 1,
            limit: 20,
            totalItems: 0,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isFetching: false,
      } as any);

      const tree = renderWithHooks(() => CustomerBookingsScreen());
      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.testIDs).toContain('bookings-tab-all');
      expect(acc.testIDs).toContain('bookings-tab-upcoming');
      expect(acc.testIDs).toContain('bookings-tab-in_progress');
      expect(acc.testIDs).toContain('bookings-tab-completed');
      expect(acc.testIDs).toContain('bookings-tab-cancelled');
      expect(acc.texts).toContain('All');
      expect(acc.texts).toContain('Upcoming');
      expect(acc.texts).toContain('In Progress');
      expect(acc.texts).toContain('Completed');
      expect(acc.texts).toContain('Cancelled');
    });

    it('renders booking cards with reference, service name, status, and worker info when available', () => {
      const mockBooking = {
        id: 'bk-123',
        bookingReference: 'HB-20261215-ABC',
        serviceId: 'svc-1',
        serviceName: 'Deep Home Cleaning',
        categoryName: 'Cleaning',
        status: 'confirmed',
        scheduledDate: '2026-12-15',
        scheduledStartTime: '2026-12-15T09:00:00.000Z',
        scheduledEndTime: '2026-12-15T11:00:00.000Z',
        estimatedDurationMinutes: 120,
        totalAmount: 1499,
        currency: 'INR',
        addressSummary: 'Home • 123 MG Road, Chennai',
        assignedWorker: {
          workerProfileId: 'wp-1',
          fullName: 'Suresh Kumar',
          averageRating: 4.8,
          assignmentStatus: 'accepted',
        },
      };

      jest.spyOn(customerQueries, 'useBookingsListQuery').mockReturnValue({
        data: {
          items: [mockBooking],
          pagination: {
            page: 1,
            limit: 20,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isFetching: false,
      } as any);

      const tree = renderWithHooks(() => CustomerBookingsScreen());
      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.testIDs).toContain('booking-card-bk-123');
      expect(acc.texts).toContain('Deep Home Cleaning');
      expect(acc.texts).toContain('Cleaning');
      expect(acc.texts).toContain('HB-20261215-ABC');
    });

    it('renders pagination controls when totalPages > 1', () => {
      jest.spyOn(customerQueries, 'useBookingsListQuery').mockReturnValue({
        data: {
          items: [
            {
              id: 'bk-page-1',
              bookingReference: 'HB-PAGE-1',
              serviceId: 's-1',
              serviceName: 'AC Repair',
              status: 'confirmed',
              scheduledDate: '2026-12-16',
              scheduledStartTime: '2026-12-16T10:00:00.000Z',
              totalAmount: 899,
              currency: 'INR',
            },
          ],
          pagination: {
            page: 1,
            limit: 20,
            totalItems: 45,
            totalPages: 3,
            hasNextPage: true,
            hasPrevPage: false,
          },
        },
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isFetching: false,
      } as any);

      const tree = renderWithHooks(() => CustomerBookingsScreen());
      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.testIDs).toContain('bookings-pagination');
      expect(acc.testIDs).toContain('bookings-prev-page');
      expect(acc.testIDs).toContain('bookings-next-page');
    });
  });

  describe('Customer Booking Details Screen Enhancements', () => {
    const mockDetail = {
      id: 'bk-456',
      bookingReference: 'HB-20261220-XYZ',
      serviceId: 'svc-2',
      serviceName: 'Plumbing Leak Repair',
      serviceSlug: 'plumbing-leak-repair',
      serviceDescription: 'Fix all leaking pipes and taps',
      categoryName: 'Plumbing',
      status: BookingStatus.CONFIRMED,
      scheduledDate: '2026-12-20',
      scheduledStartTime: '2026-12-20T08:00:00.000Z',
      scheduledEndTime: '2026-12-20T09:30:00.000Z',
      estimatedDurationMinutes: 90,
      createdAt: '2026-12-01T10:00:00.000Z',
      address: {
        label: 'Home',
        recipientName: 'Karthik Raja',
        recipientPhone: '+919876543210',
        addressLine1: '45 Anna Salai',
        addressLine2: 'Apt 3B',
        landmark: 'Near Metro',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600002',
      },
      pricing: {
        pricingModel: 'fixed' as const,
        basePrice: 599,
        taxAmount: 107.82,
        discountAmount: 0,
        totalAmount: 706.82,
        currency: 'INR',
      },
      statusHistory: [
        {
          id: 'sh-1',
          fromStatus: null,
          toStatus: 'pending',
          reason: 'Created',
          createdAt: '2026-12-01T10:00:00.000Z',
        },
        {
          id: 'sh-2',
          fromStatus: 'pending',
          toStatus: 'confirmed',
          reason: 'System confirmation',
          createdAt: '2026-12-01T10:01:00.000Z',
        },
      ],
      canCancel: true,
      canReschedule: true,
      paymentIntegrationPending: true,
    };

    it('renders complete booking info, address snapshot, and action buttons', () => {
      jest.spyOn(customerQueries, 'useBookingDetailQuery').mockReturnValue({
        data: mockDetail,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      } as any);

      jest.spyOn(customerQueries, 'useCancelBookingMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useRescheduleBookingMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'usePaymentConfigQuery').mockReturnValue({ data: { paymentMode: 'mock', isDemo: true } } as any);
      jest.spyOn(customerQueries, 'useVerifyRazorpayPaymentMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
      jest.spyOn(customerQueries, 'useProcessDemoPaymentMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useSubmitReviewMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useAvailableDatesQuery').mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useAvailableSlotsQuery').mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      } as any);

      const tree = renderWithHooks(() => BookingDetailScreen());
      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.testIDs).toContain('booking-detail-status');
      expect(acc.testIDs).toContain('booking-reschedule-button');
      expect(acc.testIDs).toContain('booking-cancel-button');
      expect(acc.testIDs).toContain('booking-support-button');
      expect(acc.testIDs).toContain('booking-cancel-modal');
      expect(acc.testIDs).toContain('booking-reschedule-modal');
      expect(acc.texts).toContain('Plumbing Leak Repair');
      expect(acc.texts).toContain('45 Anna Salai');
    });

    it('renders Rebook action for completed bookings', () => {
      const completedDetail = {
        ...mockDetail,
        status: BookingStatus.COMPLETED,
        actualStartTime: '2026-12-20T08:05:00.000Z',
        actualEndTime: '2026-12-20T09:25:00.000Z',
        canCancel: false,
        canReschedule: false,
      };

      jest.spyOn(customerQueries, 'useBookingDetailQuery').mockReturnValue({
        data: completedDetail,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
        isRefetching: false,
      } as any);

      jest.spyOn(customerQueries, 'useCancelBookingMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useRescheduleBookingMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'usePaymentConfigQuery').mockReturnValue({ data: { paymentMode: 'mock', isDemo: true } } as any);
      jest.spyOn(customerQueries, 'useVerifyRazorpayPaymentMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
      jest.spyOn(customerQueries, 'useProcessDemoPaymentMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useSubmitReviewMutation').mockReturnValue({
        isPending: false,
        mutateAsync: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useAvailableDatesQuery').mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      } as any);

      jest.spyOn(customerQueries, 'useAvailableSlotsQuery').mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      } as any);

      const tree = renderWithHooks(() => BookingDetailScreen());
      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.testIDs).toContain('booking-rebook-button');
      expect(acc.testIDs).not.toContain('booking-cancel-button');
      expect(acc.testIDs).not.toContain('booking-reschedule-button');
    });
  });
});
