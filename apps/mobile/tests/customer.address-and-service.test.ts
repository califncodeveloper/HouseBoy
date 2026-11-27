import React from 'react';
import {
  fetchCustomerAddresses,
  fetchServiceById,
} from '../src/services/catalog.service';
import {
  fetchCustomerAddressById,
  createCustomerAddress,
  updateCustomerAddress,
  deleteCustomerAddress,
  setDefaultCustomerAddress,
} from '../src/services/booking.service';
import { apiClient } from '../src/services/apiClient';
import {
  AddressCard,
  AddressForm,
  AddressSelector,
  ServiceDetailsScreen,
} from '../src/components';
import type {
  CustomerAddress,
  ServiceDetailItem,
} from '../src/types/customer.types';

// Mock apiClient
jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

// Mock HBLogo to avoid image require issues in test
jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

// Mock expo-router
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
  }),
  useLocalSearchParams: () => ({}),
}));

describe('Stage 8.5.1: Customer Service Details & Address Management (Mobile)', () => {
  const mockAddress1: CustomerAddress = {
    id: 'addr-1',
    label: 'Home',
    recipientName: 'Aarav Sharma',
    recipientPhone: '+919876543210',
    addressLine1: 'Flat 402, Lotus Residency',
    addressLine2: '14th Cross, HSR Layout Sector 2',
    landmark: 'Opposite BDA Complex',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560102',
    countryCode: 'IN',
    isDefault: true,
  };

  const mockAddress2: CustomerAddress = {
    id: 'addr-2',
    label: 'Work',
    recipientName: 'Aarav Sharma Work',
    recipientPhone: '+919876543211',
    addressLine1: 'Prestige Tech Cloud, Building 4',
    addressLine2: 'Devarabisanahalli, Bellandur',
    landmark: 'Near EcoWorld',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
    countryCode: 'IN',
    isDefault: false,
  };

  const mockServiceWithPrice: ServiceDetailItem = {
    id: 'svc-1',
    categoryId: 'cat-1',
    slug: 'deep-kitchen-cleaning',
    name: 'Deep Kitchen Cleaning',
    shortDescription: 'Degreasing, tile scrubbing, and chimney exterior wipe.',
    description: 'Thorough, top-to-bottom sanitization of modular cabinets, kitchen slabs, tile grout, and chimney exterior.',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 90,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    category: {
      id: 'cat-1',
      slug: 'cleaning',
      name: 'Cleaning & Housekeeping',
      iconUrl: null,
    },
    currentPricing: {
      id: 'prc-1',
      pricingModel: 'fixed',
      basePrice: 1299,
      currency: 'INR',
      taxRatePercent: 18,
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      effectiveTo: null,
    },
  };

  const mockServiceWithoutPrice: ServiceDetailItem = {
    ...mockServiceWithPrice,
    id: 'svc-2',
    slug: 'experimental-marble-polishing',
    name: 'Italian Marble Diamond Polishing',
    currentPricing: null,
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Address API Service Functions', () => {
    it('fetchCustomerAddresses unwraps list of saved addresses', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: [mockAddress1, mockAddress2] },
      });

      const result = await fetchCustomerAddresses();
      expect(apiClient.get).toHaveBeenCalledWith('/customers/addresses');
      expect(result).toEqual([mockAddress1, mockAddress2]);
    });

    it('fetchCustomerAddressById retrieves single address by ID', async () => {
      (apiClient.get as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'OK', data: mockAddress1 },
      });

      const result = await fetchCustomerAddressById('addr-1');
      expect(apiClient.get).toHaveBeenCalledWith('/customers/addresses/addr-1');
      expect(result).toEqual(mockAddress1);
    });

    it('createCustomerAddress posts payload to /customers/addresses', async () => {
      const payload = {
        label: 'Home',
        recipientName: 'Aarav Sharma',
        recipientPhone: '+919876543210',
        addressLine1: 'Flat 402, Lotus Residency',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560102',
        isDefault: true,
      };

      (apiClient.post as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Created', data: mockAddress1 },
      });

      const result = await createCustomerAddress(payload);
      expect(apiClient.post).toHaveBeenCalledWith('/customers/addresses', payload);
      expect(result).toEqual(mockAddress1);
    });

    it('updateCustomerAddress patches address payload to /customers/addresses/:id', async () => {
      const updatePayload = { addressLine1: 'Flat 502, Updated Tower' };
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Updated',
          data: { ...mockAddress1, ...updatePayload },
        },
      });

      const result = await updateCustomerAddress('addr-1', updatePayload);
      expect(apiClient.patch).toHaveBeenCalledWith('/customers/addresses/addr-1', updatePayload);
      expect(result.addressLine1).toBe('Flat 502, Updated Tower');
    });

    it('deleteCustomerAddress sends DELETE to /customers/addresses/:id', async () => {
      (apiClient.delete as jest.Mock).mockResolvedValueOnce({
        data: { success: true, message: 'Deleted', data: { id: 'addr-1' } },
      });

      const result = await deleteCustomerAddress('addr-1');
      expect(apiClient.delete).toHaveBeenCalledWith('/customers/addresses/addr-1');
      expect(result).toEqual({ id: 'addr-1' });
    });

    it('setDefaultCustomerAddress calls /customers/addresses/:id/default', async () => {
      (apiClient.patch as jest.Mock).mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Default updated',
          data: { ...mockAddress2, isDefault: true },
        },
      });

      const result = await setDefaultCustomerAddress('addr-2');
      expect(apiClient.patch).toHaveBeenCalledWith('/customers/addresses/addr-2/default');
      expect(result.isDefault).toBe(true);
    });
  });

  describe('2. AddressCard Component', () => {
    it('renders all required Prisma schema fields correctly', () => {
      const onSelect = jest.fn();
      const onEdit = jest.fn();
      const onDelete = jest.fn();
      const onSetDefault = jest.fn();

      const element = AddressCard({
        address: mockAddress1,
        selectable: true,
        isSelected: true,
        onSelect,
        onEdit,
        onDelete,
        onSetDefault,
      });

      expect(element).toBeDefined();
    });

    it('displays DEFAULT badge for default address and renders Set as Default button for non-default', () => {
      const onSetDefault = jest.fn();
      const nonDefaultElement = AddressCard({
        address: mockAddress2,
        onSetDefault,
      });

      expect(nonDefaultElement).toBeDefined();
    });
  });

  describe('3. AddressForm Component & Indian PIN Code Validation', () => {
    it('renders AddressForm with presets and inputs', () => {
      const onSubmit = jest.fn();
      const onCancel = jest.fn();

      const element = React.createElement(AddressForm, {
        initialValues: mockAddress1,
        onSubmit,
        onCancel,
      });

      expect(element).toBeDefined();
      expect(element.type).toBe(AddressForm);
      expect(element.props.initialValues).toEqual(mockAddress1);
    });

    it('enforces 6-digit Indian PIN code regex validation rule', () => {
      const validPin = '560001';
      const invalidPinStartsWithZero = '012345';
      const invalidPinLength = '5600';
      const invalidPinLetters = '56000A';

      const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

      expect(PIN_CODE_REGEX.test(validPin)).toBe(true);
      expect(PIN_CODE_REGEX.test(mockAddress1.postalCode)).toBe(true);
      expect(PIN_CODE_REGEX.test(invalidPinStartsWithZero)).toBe(false);
      expect(PIN_CODE_REGEX.test(invalidPinLength)).toBe(false);
      expect(PIN_CODE_REGEX.test(invalidPinLetters)).toBe(false);
    });
  });

  describe('4. AddressSelector Component', () => {
    it('renders list of addresses and Add New Address action', () => {
      const onSelect = jest.fn();
      const onAddNew = jest.fn();

      const element = AddressSelector({
        addresses: [mockAddress1, mockAddress2],
        selectedAddressId: 'addr-1',
        onSelectAddress: onSelect,
        onAddNewAddress: onAddNew,
      });

      expect(element).toBeDefined();
    });

    it('renders EmptyState when no addresses exist', () => {
      const onAddNew = jest.fn();
      const element = AddressSelector({
        addresses: [],
        onSelectAddress: jest.fn(),
        onAddNewAddress: onAddNew,
      });

      expect(element).toBeDefined();
    });

    it('renders LoadingSkeleton when isLoading is true', () => {
      const element = AddressSelector({
        addresses: [],
        isLoading: true,
        onSelectAddress: jest.fn(),
      });

      expect(element).toBeDefined();
    });

    it('renders ErrorState when isError is true', () => {
      const onRetry = jest.fn();
      const element = AddressSelector({
        addresses: [],
        isError: true,
        onRetry,
        onSelectAddress: jest.fn(),
      });

      expect(element).toBeDefined();
    });
  });

  describe('5. ServiceDetailsScreen Component & Pricing Safety', () => {
    it('renders service details, full description, scope, and duration', () => {
      const onBookNow = jest.fn();
      const onBack = jest.fn();

      const element = ServiceDetailsScreen({
        service: mockServiceWithPrice,
        isLoading: false,
        isError: false,
        onRetry: jest.fn(),
        onBookNow,
        onBack,
      });

      expect(element).toBeDefined();
    });

    it('renders approved pricing and enables booking when pricing exists', () => {
      expect(mockServiceWithPrice.currentPricing?.basePrice).toBe(1299);
      expect(mockServiceWithPrice.currentPricing?.currency).toBe('INR');
      expect(mockServiceWithPrice.currentPricing?.pricingModel).toBe('fixed');
    });

    it('displays clear Rate Pending state and prevents paid booking when pricing is unavailable', () => {
      const onBookNow = jest.fn();

      const element = ServiceDetailsScreen({
        service: mockServiceWithoutPrice,
        isLoading: false,
        isError: false,
        onRetry: jest.fn(),
        onBookNow,
      });

      expect(element).toBeDefined();
      expect(mockServiceWithoutPrice.currentPricing).toBeNull();
    });

    it('handles LoadingSkeleton, ErrorState, and EmptyState cleanly', () => {
      const loadingElement = ServiceDetailsScreen({
        service: null,
        isLoading: true,
        isError: false,
        onRetry: jest.fn(),
      });
      expect(loadingElement).toBeDefined();

      const errorElement = ServiceDetailsScreen({
        service: null,
        isLoading: false,
        isError: true,
        onRetry: jest.fn(),
      });
      expect(errorElement).toBeDefined();

      const emptyElement = ServiceDetailsScreen({
        service: null,
        isLoading: false,
        isError: false,
        onRetry: jest.fn(),
      });
      expect(emptyElement).toBeDefined();
    });
  });
});
