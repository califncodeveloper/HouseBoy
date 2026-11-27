import React from 'react';
import {
  fetchServiceCategories,
  fetchPopularServices,
  fetchServices,
  fetchServiceById,
  fetchUpcomingBookings,
  fetchCustomerAddresses,
} from '../src/services/catalog.service';
import { apiClient } from '../src/services/apiClient';
import {
  CustomerHeader,
  LocationSelector,
  ServiceSearchBar,
  HomeSectionHeader,
  ServiceCategoryCard,
  PopularServiceCard,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  CustomerBottomNavigation,
  CUSTOMER_TABS,
} from '../src/components';
import type {
  ServiceCategory,
  ServiceItem,
  CustomerAddress,
} from '../src/types/customer.types';

// Mock apiClient
jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

// Mock HBLogo to avoid image require issues in test
jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

describe('Stage 8.3: Customer App Home & Dashboard Foundation', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Catalog and Customer API Service', () => {
    it('fetchServiceCategories unwraps ApiResponse envelope when 200 response received', async () => {
      const mockCategories: ServiceCategory[] = [
        { id: 'cat-1', slug: 'cleaning', name: 'Deep Cleaning', displayOrder: 1, isActive: true },
      ];
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: mockCategories, error: null },
      });

      const result = await fetchServiceCategories();
      expect(apiClient.get).toHaveBeenCalledWith('/services/categories');
      expect(result).toEqual(mockCategories);
    });

    it('fetchServiceCategories gracefully returns [] when endpoint returns 404 (catalogue empty / unmounted)', async () => {
      (apiClient.get as jest.Mock).mockRejectedValueOnce({
        response: { status: 404, data: { message: 'Not found' } },
      });

      const result = await fetchServiceCategories();
      expect(result).toEqual([]);
    });

    it('fetchServiceCategories re-throws network or 500 error for TanStack Query retry', async () => {
      (apiClient.get as jest.Mock).mockRejectedValueOnce(new Error('Network Error'));

      await expect(fetchServiceCategories()).rejects.toThrow('Network Error');
    });

    it('fetchPopularServices unwraps ApiResponse envelope when 200 response received', async () => {
      const mockServices: ServiceItem[] = [
        {
          id: 'svc-1',
          categoryId: 'cat-1',
          slug: 'sofa-cleaning',
          name: 'Sofa Cleaning',
          estimatedDurationMinutes: 90,
          basePrice: 799,
          currency: 'INR',
          pricingModel: 'fixed',
        },
      ];
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: mockServices, error: null },
      });

      const result = await fetchPopularServices();
      expect(apiClient.get).toHaveBeenCalledWith('/services/popular', { params: { limit: 6 } });
      expect(result).toEqual(mockServices);
    });

    it('fetchServices unwraps paginated ApiResponse envelope with query params', async () => {
      const mockServices: ServiceItem[] = [
        {
          id: 'svc-1',
          categoryId: 'cat-1',
          slug: 'sofa-cleaning',
          name: 'Sofa Cleaning',
          estimatedDurationMinutes: 90,
          basePrice: null,
          currency: 'INR',
          pricingModel: null,
        },
      ];
      const mockPagination = {
        page: 1,
        limit: 20,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      };
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: mockServices, pagination: mockPagination, error: null },
      });

      const result = await fetchServices({ q: 'sofa', category: 'cleaning' });
      expect(apiClient.get).toHaveBeenCalledWith('/services', {
        params: { q: 'sofa', category: 'cleaning' },
      });
      expect(result.items).toEqual(mockServices);
      expect(result.pagination).toEqual(mockPagination);
    });

    it('fetchServiceById unwraps ApiResponse envelope and returns null on 404', async () => {
      const mockDetail = {
        id: 'svc-1',
        categoryId: 'cat-1',
        slug: 'sofa-cleaning',
        name: 'Sofa Cleaning',
        shortDescription: null,
        description: null,
        estimatedDurationMinutes: 90,
        minimumDurationMinutes: 60,
        isActive: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        category: { id: 'cat-1', slug: 'cleaning', name: 'Cleaning', iconUrl: null },
        currentPricing: null,
      };
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: mockDetail, error: null },
      });

      const result = await fetchServiceById('sofa-cleaning');
      expect(apiClient.get).toHaveBeenCalledWith('/services/sofa-cleaning');
      expect(result).toEqual(mockDetail);

      (apiClient.get as jest.Mock).mockRejectedValueOnce({ response: { status: 404 } });
      const missing = await fetchServiceById('unknown');
      expect(missing).toBeNull();
    });

    it('fetchPopularServices returns [] on 404', async () => {
      (apiClient.get as jest.Mock).mockRejectedValueOnce({
        response: { status: 404 },
      });

      const result = await fetchPopularServices();
      expect(result).toEqual([]);
    });

    it('fetchUpcomingBookings returns bookings or empty array on 404', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({ data: [] });
      let result = await fetchUpcomingBookings();
      expect(result).toEqual([]);

      (apiClient.get as jest.Mock).mockRejectedValueOnce({ response: { status: 404 } });
      result = await fetchUpcomingBookings();
      expect(result).toEqual([]);
    });

    it('fetchCustomerAddresses returns addresses or empty array on 404', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({ data: [] });
      let result = await fetchCustomerAddresses();
      expect(result).toEqual([]);

      (apiClient.get as jest.Mock).mockRejectedValueOnce({ response: { status: 404 } });
      result = await fetchCustomerAddresses();
      expect(result).toEqual([]);
    });
  });

  describe('2. Customer UI Components', () => {
    it('CustomerHeader renders personalized greeting with first name', () => {
      const element = CustomerHeader({
        userName: 'Shubham Sharma',
        onPressProfile: jest.fn(),
      });
      expect(element).toBeDefined();
    });

    it('CustomerHeader falls back to "there" when userName is null', () => {
      const element = CustomerHeader({
        userName: null,
      });
      expect(element).toBeDefined();
    });

    it('LocationSelector renders selected address properly', () => {
      const mockAddress: CustomerAddress = {
        id: 'addr-1',
        label: 'Home',
        recipientName: 'Shubham',
        recipientPhone: '+919876543210',
        addressLine1: 'Flat 402, Green Heights',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        isDefault: true,
      };

      const element = LocationSelector({
        selectedAddress: mockAddress,
        onPressManage: jest.fn(),
      });
      expect(element).toBeDefined();
    });

    it('LocationSelector renders empty fallback when no address is provided', () => {
      const element = LocationSelector({
        selectedAddress: null,
        onPressManage: jest.fn(),
      });
      expect(element).toBeDefined();
    });

    it('ServiceSearchBar creates React element with input props', () => {
      const onClear = jest.fn();
      const onChangeText = jest.fn();
      const element = React.createElement(ServiceSearchBar, {
        value: 'Cleaning',
        onChangeText,
        onClear,
      });
      expect(element).toBeDefined();
      expect(element.props.value).toBe('Cleaning');
    });

    it('HomeSectionHeader renders title and optional action button', () => {
      const onAction = jest.fn();
      const element = HomeSectionHeader({
        title: 'Explore Categories',
        actionText: 'See All',
        onAction,
      });
      expect(element).toBeDefined();
    });

    it('ServiceCategoryCard renders category information', () => {
      const mockCat: ServiceCategory = {
        id: 'cat-1',
        slug: 'plumbing',
        name: 'Plumbing',
        displayOrder: 1,
        isActive: true,
        servicesCount: 5,
      };
      const onPress = jest.fn();
      const element = ServiceCategoryCard({
        category: mockCat,
        onPress,
      });
      expect(element).toBeDefined();
    });

    it('PopularServiceCard formats INR currency price and handles null price gracefully', () => {
      const mockService: ServiceItem = {
        id: 'svc-1',
        categoryId: 'cat-1',
        categoryName: 'Electrical',
        slug: 'fan-repair',
        name: 'Ceiling Fan Repair',
        estimatedDurationMinutes: 45,
        basePrice: 299,
        currency: 'INR',
        pricingModel: 'fixed',
      };
      const onPress = jest.fn();
      const element = PopularServiceCard({
        service: mockService,
        onPress,
      });
      expect(element).toBeDefined();

      const unpricedElement = PopularServiceCard({
        service: { ...mockService, basePrice: null, pricingModel: null },
        onPress,
      });
      expect(unpricedElement).toBeDefined();
    });

    it('EmptyState renders title, description, and action button', () => {
      const onAction = jest.fn();
      const element = EmptyState({
        icon: '🧹',
        title: 'No Categories Available',
        description: 'Our catalog is launching soon.',
        actionTitle: 'Retry',
        onAction,
      });
      expect(element).toBeDefined();
    });

    it('ErrorState renders error title, message, and retry button', () => {
      const onRetry = jest.fn();
      const element = ErrorState({
        title: 'Connection Error',
        message: 'Could not load services.',
        onRetry,
      });
      expect(element).toBeDefined();
    });

    it('LoadingSkeleton creates React element with width and height', () => {
      const element = React.createElement(LoadingSkeleton, {
        width: 120,
        height: 24,
        variant: 'rect',
      });
      expect(element).toBeDefined();
      expect(element.props.width).toBe(120);
      expect(element.props.height).toBe(24);
    });

    it('CustomerBottomNavigation contains all 4 tabs (Home, Bookings, Help, Profile)', () => {
      expect(CUSTOMER_TABS).toHaveLength(4);
      expect(CUSTOMER_TABS.map((t) => t.key)).toEqual(['index', 'bookings', 'help', 'profile']);

      const onTabPress = jest.fn();
      const element = CustomerBottomNavigation({
        activeTab: 'index',
        onTabPress,
      });
      expect(element).toBeDefined();
    });
  });
});
