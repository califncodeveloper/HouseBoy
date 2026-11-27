import React from 'react';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);
let mockLocalSearchParams: Record<string, any> = {};

let mockAuthState = {
  isInitialized: true,
  isLoading: false,
  isAuthenticated: true,
  isCustomer: true,
  userProfile: { fullName: 'Aarav Sharma', email: 'aarav@houseboy.app', status: 'ACTIVE' },
  customerProfile: { preferredLanguage: 'en' },
  logout: jest.fn(),
};

let mockAddressesData: any[] = [
  {
    id: 'addr-1',
    label: 'Home',
    recipientName: 'Aarav Sharma',
    recipientPhone: '+919876543210',
    addressLine1: 'Flat 402, Lotus Residency',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560102',
    countryCode: 'IN',
    isDefault: true,
  },
];

let mockServiceDetailData: any = {
  id: 'svc-1',
  categoryId: 'cat-1',
  slug: 'deep-kitchen-cleaning',
  name: 'Deep Kitchen Cleaning',
  shortDescription: 'Degreasing and tile scrubbing',
  description: 'Full deep clean',
  estimatedDurationMinutes: 120,
  minimumDurationMinutes: 90,
  isActive: true,
  category: { id: 'cat-1', slug: 'cleaning', name: 'Cleaning', iconUrl: null },
  currentPricing: {
    id: 'prc-1',
    pricingModel: 'fixed',
    basePrice: 1299,
    currency: 'INR',
    taxRatePercent: 18,
  },
};

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: jest.fn(),
  }),
  useQuery: () => ({
    data: 0,
    isLoading: false,
    isError: false,
  }),
  useMutation: () => ({
    mutate: jest.fn(),
    isLoading: false,
  }),
}));


jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('expo-router', () => {
  const StackComponent: any = ({ children, ...props }: any) =>
    React.createElement('ExpoStack', props, children);
  StackComponent.Screen = (props: any) => React.createElement('ExpoStackScreen', props);

  const TabsComponent: any = ({ children, ...props }: any) =>
    React.createElement('ExpoTabs', props, children);
  TabsComponent.Screen = (props: any) => React.createElement('ExpoTabsScreen', props);

  return {
    Stack: StackComponent,
    Tabs: TabsComponent,
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      navigate: mockNavigate,
      back: mockBack,
      canGoBack: mockCanGoBack,
    }),
    useLocalSearchParams: () => mockLocalSearchParams,
  };
});

jest.mock('../src/hooks/useAuth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('../src/hooks/useCustomerQueries', () => ({
  useCustomerAddressesQuery: () => ({
    data: mockAddressesData,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
    isRefetching: false,
  }),
  useServiceDetailQuery: () => ({
    data: mockServiceDetailData,
    isLoading: false,
    isError: false,
    error: null,
    refetch: jest.fn(),
  }),
  useCreateAddressMutation: () => ({
    mutateAsync: jest.fn(),
    isPending: false,
  }),
  useUpdateAddressMutation: () => ({
    mutateAsync: jest.fn(),
    isPending: false,
  }),
  useDeleteAddressMutation: () => ({
    mutateAsync: jest.fn(),
    isPending: false,
  }),
  useSetDefaultAddressMutation: () => ({
    mutate: jest.fn(),
    isPending: false,
    variables: undefined,
  }),
  useServiceCategoriesQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  usePopularServicesQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useBookingsListQuery: () => ({
    data: { items: [] },
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

import { Stack, Tabs } from 'expo-router';
import CustomerLayout from '../app/(customer)/_layout';
import CustomerTabsLayout from '../app/(customer)/(tabs)/_layout';
import CustomerHomeScreen from '../app/(customer)/(tabs)/index';
import CustomerServiceDetailsRoute from '../app/(customer)/services/[id]';
import CustomerAddressesScreen from '../app/(customer)/addresses';
import AddressFormScreen from '../app/(customer)/address-form';
import { CUSTOMER_TABS } from '../src/components/CustomerBottomNavigation';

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

function findElements(node: any, predicate: (el: any) => boolean, acc: any[] = []): any[] {
  if (!node || typeof node !== 'object') return acc;
  if (Array.isArray(node)) {
    node.forEach((child) => findElements(child, predicate, acc));
    return acc;
  }
  if (predicate(node)) {
    acc.push(node);
  }
  if (node.props?.children) {
    findElements(node.props.children, predicate, acc);
  }
  return acc;
}

describe('Customer Navigation & Nested Screen Routing Regression Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(true);
    mockLocalSearchParams = {};
    mockAuthState = {
      isInitialized: true,
      isLoading: false,
      isAuthenticated: true,
      isCustomer: true,
      userProfile: { fullName: 'Aarav Sharma', email: 'aarav@houseboy.app', status: 'ACTIVE' },
      customerProfile: { preferredLanguage: 'en' },
      logout: jest.fn(),
    };
  });

  describe('1. Stack + Tabs Architecture', () => {
    it('CustomerLayout renders Stack with (tabs) and all nested screens', () => {
      const tree = renderWithHooks(() => CustomerLayout());
      expect(tree.type).toBe(Stack);

      const screens = findElements(tree, (el) => el.type === Stack.Screen);
      const screenNames = screens.map((s) => s.props.name);

      expect(screenNames).toContain('(tabs)');
      expect(screenNames).toContain('services');
      expect(screenNames).toContain('services/[id]');
      expect(screenNames).toContain('addresses');
      expect(screenNames).toContain('address-form');
      expect(screenNames).toContain('book');
      expect(screenNames).toContain('booking-detail');
    });

    it('CustomerTabsLayout renders Tabs with ONLY the four main bottom tabs', () => {
      const tree = renderWithHooks(() => CustomerTabsLayout());
      expect(tree.type).toBe(Tabs);

      const tabScreens = findElements(tree, (el) => el.type === Tabs.Screen);
      const tabNames = tabScreens.map((s) => s.props.name);

      expect(tabNames).toEqual(['index', 'bookings', 'help', 'profile']);
      expect(tabNames).not.toContain('services/[id]');
      expect(tabNames).not.toContain('addresses');
      expect(tabNames).not.toContain('address-form');
      expect(CUSTOMER_TABS.map((t) => t.key)).toEqual(['index', 'bookings', 'help', 'profile']);
    });

    it('CustomerTabsLayout tabBar switches between the 4 main tabs', () => {
      const tree = renderWithHooks(() => CustomerTabsLayout());
      const navMock = { navigate: jest.fn() };
      const tabBarEl = tree.props.tabBar({
        state: {
          index: 0,
          routes: [{ name: 'index' }, { name: 'bookings' }, { name: 'help' }, { name: 'profile' }],
        },
        navigation: navMock,
      });

      expect(tabBarEl.props.activeTab).toBe('index');
      CUSTOMER_TABS.forEach((tab) => {
        tabBarEl.props.onTabPress(tab);
        expect(navMock.navigate).toHaveBeenCalledWith(tab.key);
      });
    });
  });

  describe('2. Flow 1: Customer Home -> Service Details -> Back -> Customer Home', () => {
    it('navigates to /(customer)/services/[id] with service slug/id and returns via back', () => {
      const homeTree = renderWithHooks(() => CustomerHomeScreen());
      const popularSection = findElements(
        homeTree,
        (el) => el.props?.testID === 'customer-home-popular-services-section'
      )[0];

      popularSection.props.onSelectService({
        id: 'svc-1',
        slug: 'deep-kitchen-cleaning',
        name: 'Deep Kitchen Cleaning',
      });

      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/(customer)/services/[id]',
        params: { id: 'deep-kitchen-cleaning' },
      });

      mockLocalSearchParams = { id: 'deep-kitchen-cleaning' };
      const detailTree = renderWithHooks(() => CustomerServiceDetailsRoute());
      const backBtn = findElements(
        detailTree,
        (el) => el.props?.testID === 'service-detail-header-back-button'
      )[0];

      backBtn.props.onPress();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. Flow 2: Customer Home -> Saved Addresses -> Back -> Customer Home', () => {
    it('navigates from Home header location selector to /(customer)/addresses and back', () => {
      const homeTree = renderWithHooks(() => CustomerHomeScreen());
      const header = findElements(
        homeTree,
        (el) => el.props?.testID === 'customer-home-header'
      )[0];

      header.props.onPressLocation();
      expect(mockPush).toHaveBeenCalledWith('/(customer)/addresses');

      const addressesTree = renderWithHooks(() => CustomerAddressesScreen());
      const backBtn = findElements(
        addressesTree,
        (el) => el.props?.testID === 'addresses-back-button'
      )[0];

      backBtn.props.onPress();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('4. Flow 3 & 4: Saved Addresses -> Add/Edit Address -> Back -> Saved Addresses', () => {
    it('navigates to /(customer)/address-form on + Add and returns to Saved Addresses', () => {
      const addressesTree = renderWithHooks(() => CustomerAddressesScreen());
      const addBtn = findElements(
        addressesTree,
        (el) => el.props?.testID === 'addresses-toggle-form-button'
      )[0];

      addBtn.props.onPress();
      expect(mockPush).toHaveBeenCalledWith('/(customer)/address-form');

      mockLocalSearchParams = {};
      const formTree = renderWithHooks(() => AddressFormScreen());
      const titleEl = findElements(
        formTree,
        (el) => el.props?.testID === 'address-form-screen-title'
      )[0];
      expect(titleEl.props.children).toBe('Add New Address');

      const backBtn = findElements(
        formTree,
        (el) => el.props?.testID === 'address-form-back-button'
      )[0];
      backBtn.props.onPress();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });

    it('navigates to /(customer)/address-form with address id on Edit and returns to Saved Addresses', () => {
      const addressesTree = renderWithHooks(() => CustomerAddressesScreen());
      const card = findElements(
        addressesTree,
        (el) => el.props?.testID === 'address-card-addr-1'
      )[0];

      card.props.onEdit(mockAddressesData[0]);
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/(customer)/address-form',
        params: { id: 'addr-1' },
      });

      mockLocalSearchParams = { id: 'addr-1' };
      const formTree = renderWithHooks(() => AddressFormScreen());
      const titleEl = findElements(
        formTree,
        (el) => el.props?.testID === 'address-form-screen-title'
      )[0];
      expect(titleEl.props.children).toBe('Edit Address');

      const backBtn = findElements(
        formTree,
        (el) => el.props?.testID === 'address-form-back-button'
      )[0];
      backBtn.props.onPress();
      expect(mockBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('5. Flow 6 & 7: Reload Fallback & Authentication Protection', () => {
    it('falls back safely when nested screens are opened directly without back history', () => {
      mockCanGoBack.mockReturnValue(false);

      mockLocalSearchParams = { id: 'deep-kitchen-cleaning' };
      const detailTree = renderWithHooks(() => CustomerServiceDetailsRoute());
      const detailBackBtn = findElements(
        detailTree,
        (el) => el.props?.testID === 'service-detail-header-back-button'
      )[0];
      detailBackBtn.props.onPress();
      expect(mockReplace).toHaveBeenCalledWith('/(customer)/(tabs)');

      mockLocalSearchParams = { id: 'addr-1' };
      const formTree = renderWithHooks(() => AddressFormScreen());
      const formBackBtn = findElements(
        formTree,
        (el) => el.props?.testID === 'address-form-back-button'
      )[0];
      formBackBtn.props.onPress();
      expect(mockReplace).toHaveBeenCalledWith('/(customer)/addresses');
    });

    it('redirects unauthenticated or non-customer users to /(auth)', () => {
      mockAuthState = {
        ...mockAuthState,
        isAuthenticated: false,
      };
      const unauthTree = renderWithHooks(() => CustomerLayout());
      expect(mockReplace).toHaveBeenCalledWith('/(auth)');
      expect(findElements(unauthTree, (el) => el.type?.name === 'StackComponent')).toHaveLength(0);

      jest.clearAllMocks();
      mockAuthState = {
        ...mockAuthState,
        isAuthenticated: true,
        isCustomer: false,
      };
      const nonCustomerTree = renderWithHooks(() => CustomerLayout());
      expect(mockReplace).toHaveBeenCalledWith('/(auth)');
      expect(findElements(nonCustomerTree, (el) => el.type?.name === 'StackComponent')).toHaveLength(0);
    });
  });
});
