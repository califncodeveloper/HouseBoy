import React from 'react';
import { BookingStatus } from '@house-boy/shared';
import { apiClient } from '../src/services/apiClient';
import { completeWorkerService, startWorkerService } from '../src/services/worker.service';
import WorkerBookingDetailScreen from '../app/(worker)/booking-detail';
import CustomerBookingDetailScreen from '../app/(customer)/booking-detail';
import * as workerQueries from '../src/hooks/useWorkerQueries';
import * as customerQueries from '../src/hooks/useCustomerQueries';
import * as authHook from '../src/hooks/useAuth';

jest.mock('../src/hooks/useOnlinePayment', () => ({
  useOnlinePayment: () => ({ pay: jest.fn(), checkoutElement: null, isVerifying: false }),
}));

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
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'bk-854' }),
}));

function collectElementsTextAndTestIds(node: any, acc: { testIDs: string[]; texts: string[] }) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectElementsTextAndTestIds(item, acc);
    return;
  }
  if (typeof node === 'string' || typeof node === 'number') {
    acc.texts.push(String(node));
    return;
  }
  if (typeof node === 'object') {
    if (node.props?.testID) acc.testIDs.push(node.props.testID);
    if (node.props?.title) acc.texts.push(String(node.props.title));
    if (node.props?.children) collectElementsTextAndTestIds(node.props.children, acc);
  }
}

describe('Stage 8.5.4: Mobile Service Execution & Completion', () => {
  const baseBooking = {
    id: 'bk-854',
    bookingReference: 'HB-20261220-854AAA',
    customerProfileId: 'cp-1',
    serviceId: 'svc-1',
    serviceName: 'Bathroom Deep Clean',
    serviceSlug: 'bathroom-deep-clean',
    status: BookingStatus.ACCEPTED,
    scheduledDate: '2026-12-20',
    scheduledStartTime: '2026-12-20T04:30:00.000Z',
    scheduledEndTime: '2026-12-20T05:30:00.000Z',
    estimatedDurationMinutes: 60,
    actualStartTime: null,
    actualEndTime: null,
    pricingModel: 'fixed' as const,
    basePrice: 500,
    taxAmount: 90,
    totalAmount: 590,
    currency: 'INR',
    addressSummary: 'Home • 12 Anna Salai, Chennai',
    assignedWorker: {
      workerProfileId: 'wp-1',
      fullName: 'Worker One',
      averageRating: 4.9,
      assignmentStatus: 'accepted',
    },
    customer: {
      fullName: 'Customer One',
      email: null,
      phone: '+919999998541',
    },
    customerInstructions: null,
    cancellationReason: null,
    cancelledAt: null,
    address: {
      label: 'Home',
      recipientName: 'Customer One',
      recipientPhone: '+919999998541',
      addressLine1: '12 Anna Salai',
      addressLine2: null,
      landmark: null,
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '600002',
    },
    pricing: {
      pricingModel: 'fixed' as const,
      basePrice: 500,
      taxAmount: 90,
      discountAmount: 0,
      totalAmount: 590,
      currency: 'INR',
    },
    statusHistory: [
      {
        id: 'hist-1',
        fromStatus: BookingStatus.ASSIGNED,
        toStatus: BookingStatus.ACCEPTED,
        reason: 'Offer accepted by worker',
        createdAt: '2026-12-20T04:00:00.000Z',
      },
    ],
    canCancel: true,
    paymentIntegrationPending: true,
    createdAt: '2026-12-20T03:00:00.000Z',
  };

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('calls POST /bookings/:id/worker-start and /worker-complete endpoints', async () => {
    (apiClient.post as jest.Mock)
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Started',
          data: {
            ...baseBooking,
            status: BookingStatus.IN_PROGRESS,
            actualStartTime: '2026-12-20T04:35:00.000Z',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Completed',
          data: {
            ...baseBooking,
            status: BookingStatus.COMPLETED,
            actualStartTime: '2026-12-20T04:35:00.000Z',
            actualEndTime: '2026-12-20T05:25:00.000Z',
          },
        },
      });

    const started = await startWorkerService('bk-854');
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-854/worker-start');
    expect(started.status).toBe(BookingStatus.IN_PROGRESS);
    expect(started.actualStartTime).toBeTruthy();

    const completed = await completeWorkerService('bk-854');
    expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-854/worker-complete');
    expect(completed.status).toBe(BookingStatus.COMPLETED);
    expect(completed.actualEndTime).toBeTruthy();
  });

  it('renders WorkerBookingDetailScreen with Start Service action and execution card', () => {
    jest.spyOn(React, 'useState').mockImplementation((init?: any) => [init, jest.fn()]);
    jest.spyOn(React, 'useEffect').mockImplementation(() => undefined);
    jest.spyOn(authHook, 'useAuth').mockReturnValue({ isWorkerApproved: true } as any);
    jest.spyOn(workerQueries, 'useWorkerBookingDetailQuery').mockReturnValue({
      data: baseBooking,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
    } as any);
    jest.spyOn(workerQueries, 'useUpdateWorkerStatusMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(workerQueries, 'useAcceptWorkerOfferMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(workerQueries, 'useRejectWorkerOfferMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(workerQueries, 'useStartWorkerServiceMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(workerQueries, 'useCompleteWorkerServiceMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);

    const tree = WorkerBookingDetailScreen();
    const acc = { testIDs: [] as string[], texts: [] as string[] };
    collectElementsTextAndTestIds(tree, acc);

    expect(acc.testIDs).toContain('worker-execution-card');
    expect(acc.testIDs).toContain('worker-execution-start-time');
    expect(acc.texts).toContain('Start Service');
  });

  it('renders CustomerBookingDetailScreen with Service Progress and Completion Summary distinguishing worker completion', () => {
    jest.spyOn(React, 'useState').mockImplementation((init?: any) => [init, jest.fn()]);
    jest.spyOn(React, 'useEffect').mockImplementation(() => undefined);
    jest.spyOn(customerQueries, 'useBookingDetailQuery').mockReturnValue({
      data: {
        ...baseBooking,
        status: BookingStatus.COMPLETED,
        actualStartTime: '2026-12-20T04:35:00.000Z',
        actualEndTime: '2026-12-20T05:25:00.000Z',
        canCancel: false,
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
      isRefetching: false,
    } as any);
    jest.spyOn(customerQueries, 'useCancelBookingMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(customerQueries, 'useRescheduleBookingMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(customerQueries, 'usePaymentConfigQuery').mockReturnValue({ data: { paymentMode: 'mock', isDemo: true } } as any);
    jest.spyOn(customerQueries, 'useVerifyRazorpayPaymentMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(customerQueries, 'useProcessDemoPaymentMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(customerQueries, 'useSubmitReviewMutation').mockReturnValue({ isPending: false, mutateAsync: jest.fn() } as any);
    jest.spyOn(customerQueries, 'useAvailableDatesQuery').mockReturnValue({ data: undefined, isLoading: false, isError: false, refetch: jest.fn() } as any);
    jest.spyOn(customerQueries, 'useAvailableSlotsQuery').mockReturnValue({ data: undefined, isLoading: false, isError: false, refetch: jest.fn() } as any);

    const tree = CustomerBookingDetailScreen();
    const acc = { testIDs: [] as string[], texts: [] as string[] };
    collectElementsTextAndTestIds(tree, acc);

    expect(acc.testIDs).toContain('customer-service-progress-card');
    expect(acc.testIDs).toContain('customer-service-start-status');
    expect(acc.testIDs).toContain('customer-service-completion-status');
    expect(acc.testIDs).toContain('customer-completion-summary-card');
    expect(acc.testIDs).toContain('customer-acknowledgement-notice');
    expect(acc.texts).toContain('Completed by Worker');
  });
});
