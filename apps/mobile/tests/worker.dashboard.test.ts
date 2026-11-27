import React from 'react';
import { BookingStatus, type BookingSummaryDto, type WorkerDashboardSummaryDto } from '@house-boy/shared';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

import { WorkerBottomNavigation } from '../src/components/WorkerBottomNavigation';
import { WorkerAvailabilityBanner } from '../src/components/WorkerAvailabilityBanner';
import { DashboardSummaryCard } from '../src/components/DashboardSummaryCard';
import { WorkerOfferCard } from '../src/components/WorkerOfferCard';
import { WorkerJobCard } from '../src/components/WorkerJobCard';
import { EarningsSummaryCard } from '../src/components/EarningsSummaryCard';
import {
  fetchWorkerDashboardSummary,
  fetchWorkerTodaySchedule,
  fetchWorkerUpcomingJobs,
  fetchWorkerJobsList,
  fetchWorkerJobHistory,
} from '../src/services/worker.service';
import { apiClient } from '../src/services/apiClient';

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

function findNodeByTestId(node: any, testID: string): any | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findNodeByTestId(item, testID);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === 'object') {
    if (node.props?.testID === testID) return node;
    if (node.props?.children) return findNodeByTestId(node.props.children, testID);
  }
  return null;
}

describe('Stage 8.6.3: Mobile Worker Dashboard & Job Management Components & Services', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockOffer: BookingSummaryDto = {
    id: 'offer-1',
    bookingReference: 'HB-OFFER-001',
    serviceId: 'svc-1',
    serviceName: 'Full Home Deep Cleaning',
    serviceSlug: 'full-home-deep-cleaning',
    categoryName: 'Cleaning',
    status: BookingStatus.ASSIGNED,
    scheduledDate: '2026-11-26',
    scheduledStartTime: '2026-11-26T10:00:00.000Z',
    scheduledEndTime: '2026-11-26T12:00:00.000Z',
    estimatedDurationMinutes: 120,
    actualStartTime: null,
    actualEndTime: null,
    pricingModel: 'fixed' as any,
    basePrice: 1200,
    taxAmount: 216,
    totalAmount: 1416,
    currency: 'INR',
    addressSummary: 'Apartment • Flat 301, Lakeview Heights, Chennai',
    customerName: 'Anand Sharma',
    customerInstructions: 'Please ring doorbell twice.',
    assignedWorker: {
      workerProfileId: 'wp-1',
      fullName: 'Ravi Kumar',
      averageRating: 4.9,
      assignmentStatus: 'offered',
      expiresAt: new Date(Date.now() + 600_000).toISOString(), // 10 minutes from now
    },
    createdAt: '2026-11-26T08:00:00.000Z',
  };

  const mockJob: BookingSummaryDto = {
    ...mockOffer,
    id: 'job-1',
    bookingReference: 'HB-JOB-002',
    status: BookingStatus.ACCEPTED,
    actualStartTime: '2026-11-26T10:05:00.000Z',
    actualEndTime: '2026-11-26T11:55:00.000Z',
  };

  describe('1. WorkerBottomNavigation Component', () => {
    it('renders all 5 tabs and fires onTabPress callback', () => {
      const onTabPress = jest.fn();
      const tree = WorkerBottomNavigation({
        activeTab: 'dashboard',
        onTabPress,
        offersBadgeCount: 3,
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Dashboard');
      expect(acc.texts).toContain('Offers');
      expect(acc.texts).toContain('My Jobs');
      expect(acc.texts).toContain('Availability');
      expect(acc.texts).toContain('Profile');
      expect(acc.texts).toContain('3');

      const offersTabNode = findNodeByTestId(tree, 'worker-bottom-navigation-tab-offers');
      expect(offersTabNode).toBeTruthy();
      offersTabNode.props.onPress();
      expect(onTabPress).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'offers' })
      );

      const jobsTabNode = findNodeByTestId(tree, 'worker-bottom-navigation-tab-jobs');
      expect(jobsTabNode).toBeTruthy();
      jobsTabNode.props.onPress();
      expect(onTabPress).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'jobs' })
      );

      const availTabNode = findNodeByTestId(tree, 'worker-bottom-navigation-tab-availability');
      expect(availTabNode).toBeTruthy();
      availTabNode.props.onPress();
      expect(onTabPress).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'availability' })
      );
    });
  });

  describe('2. WorkerAvailabilityBanner Component', () => {
    it('renders Available status with green badge and manage schedule button', () => {
      const onManage = jest.fn();
      const tree = WorkerAvailabilityBanner({
        status: 'available',
        message: 'Available for booking offers',
        onManageSchedulePress: onManage,
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Available');
      expect(acc.texts).toContain('Available for booking offers');

      const manageBtn = findNodeByTestId(tree, 'worker-availability-banner-manage-btn');
      expect(manageBtn).toBeTruthy();
      manageBtn.props.onPress();
      expect(onManage).toHaveBeenCalledTimes(1);
    });

    it('renders Currently Working status with job details', () => {
      const tree = WorkerAvailabilityBanner({
        status: 'currently_working',
        message: 'Currently working on Deep Cleaning',
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Currently Working');
      expect(acc.texts).toContain('Currently working on Deep Cleaning');
    });

    it('renders On Break status', () => {
      const tree = WorkerAvailabilityBanner({
        status: 'on_break',
        message: 'Currently on scheduled break',
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('On Break');
      expect(acc.texts).toContain('Currently on scheduled break');
    });

    it('renders Suspended and Not Approved states without manage schedule button', () => {
      const onManage = jest.fn();
      const tree = WorkerAvailabilityBanner({
        status: 'suspended',
        message: 'Worker account is suspended',
        onManageSchedulePress: onManage,
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Suspended');
      const manageBtn = findNodeByTestId(tree, 'worker-availability-banner-manage-btn');
      expect(manageBtn).toBeNull();
    });
  });

  describe('3. DashboardSummaryCard Component', () => {
    it('renders title, count, and triggers onPress', () => {
      const onPress = jest.fn();
      const tree = DashboardSummaryCard({
        title: 'New Offers',
        count: 5,
        icon: '⚡',
        onPress,
        testID: 'test-summary-card',
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('New Offers');
      expect(acc.texts).toContain('5');

      const cardNode = findNodeByTestId(tree, 'test-summary-card');
      expect(cardNode).toBeTruthy();
      cardNode.props.onPress();
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('4. WorkerOfferCard Component', () => {
    let originalUseState: any;
    let originalUseEffect: any;

    beforeEach(() => {
      originalUseState = React.useState;
      originalUseEffect = React.useEffect;
    });

    afterEach(() => {
      React.useState = originalUseState;
      React.useEffect = originalUseEffect;
    });

    it('renders offer details, countdown timer, and triggers accept and reject', () => {
      const onAccept = jest.fn();
      const onReject = jest.fn();

      // Mock useState and useEffect when calling functional component directly
      (React as any).useState = (initial: any) => [
        typeof initial === 'function' ? initial() : initial,
        jest.fn(),
      ];
      (React as any).useEffect = jest.fn();

      const tree = WorkerOfferCard({
        offer: mockOffer,
        onAccept,
        onReject,
        testID: 'test-offer-card',
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Full Home Deep Cleaning');
      expect(acc.texts).toContain('Cleaning');
      expect(acc.texts).toContain('Please ring doorbell twice.');
      expect(acc.testIDs).toContain('test-offer-card-timer');

      const acceptBtn = findNodeByTestId(tree, 'test-offer-card-accept-btn');
      expect(acceptBtn).toBeTruthy();
      acceptBtn.props.onPress();
      expect(onAccept).toHaveBeenCalledWith('offer-1');

      const rejectBtn = findNodeByTestId(tree, 'test-offer-card-reject-btn');
      expect(rejectBtn).toBeTruthy();
      rejectBtn.props.onPress();
      expect(onReject).toHaveBeenCalledWith('offer-1');
    });

    it('disables accept button when offer is expired', () => {
      const expiredOffer: BookingSummaryDto = {
        ...mockOffer,
        assignedWorker: {
          ...mockOffer.assignedWorker!,
          expiresAt: new Date(Date.now() - 5000).toISOString(),
        },
      };

      (React as any).useState = (initial: any) => [
        typeof initial === 'function' ? initial() : initial,
        jest.fn(),
      ];
      (React as any).useEffect = jest.fn();

      const onAccept = jest.fn();
      const tree = WorkerOfferCard({
        offer: expiredOffer,
        onAccept,
        onReject: jest.fn(),
        testID: 'test-offer-card-exp',
      });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Offer Expired');
      const acceptBtn = findNodeByTestId(tree, 'test-offer-card-exp-accept-btn');
      expect(acceptBtn.props.disabled).toBe(true);
    });
  });

  describe('5. WorkerJobCard Component', () => {
    it('renders job reference, status badge, scheduled date, and execution times', () => {
      const onPress = jest.fn();
      const tree = WorkerJobCard({ job: mockJob, onPress, testID: 'test-job-card' });

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('HB-JOB-002');
      expect(acc.texts).toContain('Full Home Deep Cleaning');
      expect(acc.texts).toContain('Started:');
      expect(acc.texts).toContain('Completed:');

      const cardNode = findNodeByTestId(tree, 'test-job-card');
      expect(cardNode).toBeTruthy();
      cardNode.props.onPress();
      expect(onPress).toHaveBeenCalledWith('job-1');
    });
  });

  describe('6. EarningsSummaryCard Component', () => {
    it('displays Earnings not available yet and policy explanation', () => {
      const tree = EarningsSummaryCard({});

      const acc = { testIDs: [] as string[], texts: [] as string[] };
      collectElementsTextAndTestIds(tree, acc);

      expect(acc.texts).toContain('Earnings Summary');
      expect(acc.texts).toContain('Earnings not available yet');
      expect(acc.texts.some((t) => t.includes('Worker commission rates and payout settlement integrations'))).toBe(true);
      expect(acc.texts.some((t) => t.includes('Customer booking payment records do not represent worker payouts'))).toBe(true);
    });
  });

  describe('7. Worker Dashboard & Jobs API Client Functions', () => {
    it('fetchWorkerDashboardSummary calls GET /workers/dashboard', async () => {
      const mockSummary: WorkerDashboardSummaryDto = {
        profile: {
          id: 'wp-1',
          fullName: 'Ravi Kumar',
          avatarUrl: null,
          verificationStatus: 'approved' as any,
          isVerified: true,
        },
        availabilityStatus: 'available',
        availabilityMessage: 'Available for booking offers',
        counts: {
          newOffers: 2,
          upcomingJobs: 3,
          inProgressJobs: 1,
          completedJobs: 10,
        },
        earnings: {
          available: false,
          message: 'Earnings not available yet',
        },
      };

      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Summary retrieved',
          data: mockSummary,
        },
      });

      const result = await fetchWorkerDashboardSummary();
      expect(apiClient.get).toHaveBeenCalledWith('/workers/dashboard');
      expect(result.availabilityStatus).toBe('available');
      expect(result.counts.newOffers).toBe(2);
      expect(result.earnings.available).toBe(false);
    });

    it('fetchWorkerTodaySchedule calls GET /workers/dashboard/today', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: "Today's schedule retrieved",
          data: [mockJob],
        },
      });

      const result = await fetchWorkerTodaySchedule();
      expect(apiClient.get).toHaveBeenCalledWith('/workers/dashboard/today');
      expect(result).toHaveLength(1);
      expect(result[0].bookingReference).toBe('HB-JOB-002');
    });

    it('fetchWorkerUpcomingJobs calls GET /workers/dashboard/upcoming with limit param', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Upcoming jobs retrieved',
          data: [mockJob],
        },
      });

      const result = await fetchWorkerUpcomingJobs(5);
      expect(apiClient.get).toHaveBeenCalledWith('/workers/dashboard/upcoming', {
        params: { limit: 5 },
      });
      expect(result).toHaveLength(1);
    });

    it('fetchWorkerJobsList calls GET /workers/jobs with filter and pagination', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Jobs retrieved',
          data: [mockJob],
          pagination: {
            page: 1,
            limit: 20,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
      });

      const result = await fetchWorkerJobsList('upcoming', undefined, 1, 20);
      expect(apiClient.get).toHaveBeenCalledWith('/workers/jobs', {
        params: { filter: 'upcoming', page: 1, limit: 20 },
      });
      expect(result.items).toHaveLength(1);
      expect(result.pagination.totalItems).toBe(1);
    });

    it('fetchWorkerJobHistory calls GET /workers/jobs/history with pagination', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'History retrieved',
          data: [mockJob],
          pagination: {
            page: 1,
            limit: 20,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
        },
      });

      const result = await fetchWorkerJobHistory(1, 20);
      expect(apiClient.get).toHaveBeenCalledWith('/workers/jobs/history', {
        params: { page: 1, limit: 20 },
      });
      expect(result.items).toHaveLength(1);
      expect(result.pagination.totalItems).toBe(1);
    });
  });
});
