import React from 'react';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

let mockAuthState: {
  isInitialized: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isWorker: boolean;
  isCustomer?: boolean;
  isWorkerApproved: boolean;
  isWorkerPending: boolean;
  roles: string[];
} = {
  isInitialized: true,
  isLoading: false,
  isAuthenticated: true,
  isWorker: true,
  isCustomer: false,
  isWorkerApproved: true,
  isWorkerPending: false,
  roles: ['worker'],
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
    data: null,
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
    useLocalSearchParams: () => ({}),
  };
});

jest.mock('../src/hooks/useAuth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('../src/hooks/useWorkerQueries', () => ({
  useWorkerOffersQuery: () => ({
    data: { items: [{ id: 'off-1' }, { id: 'off-2' }] },
  }),
}));

import { Stack, Tabs } from 'expo-router';
import WorkerLayout from '../app/(worker)/_layout';
import WorkerTabsLayout from '../app/(worker)/(tabs)/_layout';
import { WORKER_TABS, WorkerTabItem } from '../src/components/WorkerBottomNavigation';

function renderWithHooks<T>(fn: () => T): T {
  const states: any[] = [];
  const effects: Array<() => void> = [];
  let stateIndex = 0;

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
  if (!node) return acc;
  if (Array.isArray(node)) {
    for (const item of node) findElements(item, predicate, acc);
    return acc;
  }
  if (typeof node === 'object') {
    if (predicate(node)) acc.push(node);
    if (node.props?.children) findElements(node.props.children, predicate, acc);
  }
  return acc;
}

describe('Worker Mobile Navigation Architecture Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState = {
      isInitialized: true,
      isLoading: false,
      isAuthenticated: true,
      isWorker: true,
      isWorkerApproved: true,
      isWorkerPending: false,
      roles: ['worker'],
    };
  });

  describe('1. Worker Stack Architecture', () => {
    it('WorkerLayout renders Stack with (tabs) and nested screens', () => {
      const tree = renderWithHooks(() => WorkerLayout());
      expect(tree.type).toBe(Stack);

      const screens = findElements(tree, (el) => el.type === Stack.Screen);
      const screenNames = screens.map((s) => s.props.name);

      expect(screenNames).toContain('(tabs)');
      expect(screenNames).toContain('booking-detail');
      expect(screenNames).toContain('onboarding');
      expect(screenNames).not.toContain('offers');
      expect(screenNames).not.toContain('jobs');
      expect(screenNames).not.toContain('availability');
      expect(screenNames).not.toContain('profile');
    });

    it('WorkerLayout redirects unauthenticated or users without worker or customer role to /(auth)', () => {
      mockAuthState = {
        ...mockAuthState,
        isAuthenticated: false,
        isWorker: false,
        isCustomer: false,
      };

      renderWithHooks(() => WorkerLayout());
      expect(mockReplace).toHaveBeenCalledWith('/(auth)');
    });

    it('WorkerLayout allows logged-in customers to access worker onboarding', () => {
      mockAuthState = {
        ...mockAuthState,
        isAuthenticated: true,
        isWorker: false,
        isCustomer: true,
        roles: ['customer'],
      };

      const tree = renderWithHooks(() => WorkerLayout());
      expect(tree.type).toBe(Stack);
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });

  describe('2. Worker Tabs Layout Architecture', () => {
    it('WorkerTabsLayout renders Tabs with exactly 5 primary tabs', () => {
      const tree = renderWithHooks(() => WorkerTabsLayout());
      expect(tree.type).toBe(Tabs);

      const tabScreens = findElements(tree, (el) => el.type === Tabs.Screen);
      const tabNames = tabScreens.map((s) => s.props.name);

      expect(tabNames).toEqual(['index', 'offers', 'jobs', 'availability', 'profile']);
      expect(tabNames).not.toContain('booking-detail');
      expect(tabNames).not.toContain('onboarding');
    });

    it('WORKER_TABS constant declares all 5 tabs with correct route bindings', () => {
      const keys = WORKER_TABS.map((t) => t.key);
      expect(keys).toEqual(['dashboard', 'offers', 'jobs', 'availability', 'profile']);

      expect(WORKER_TABS.find((t) => t.key === 'dashboard')?.route).toBe('/(worker)/(tabs)');
      expect(WORKER_TABS.find((t) => t.key === 'offers')?.route).toBe('/(worker)/(tabs)/offers');
      expect(WORKER_TABS.find((t) => t.key === 'jobs')?.route).toBe('/(worker)/(tabs)/jobs');
      expect(WORKER_TABS.find((t) => t.key === 'availability')?.route).toBe('/(worker)/(tabs)/availability');
      expect(WORKER_TABS.find((t) => t.key === 'profile')?.route).toBe('/(worker)/(tabs)/profile');
    });

    it('WorkerTabsLayout tabBar delegates navigation without stack recreation', () => {
      const tree = renderWithHooks(() => WorkerTabsLayout());
      const navMock = { navigate: jest.fn() };
      const tabBarElement = tree.props.tabBar({
        state: {
          index: 0,
          routes: [
            { name: 'index' },
            { name: 'offers' },
            { name: 'jobs' },
            { name: 'availability' },
            { name: 'profile' },
          ],
        },
        navigation: navMock,
      });

      expect(tabBarElement.props.activeTab).toBe('index');
      expect(tabBarElement.props.offersBadgeCount).toBe(2);

      // Verify each tab switches correctly
      WORKER_TABS.forEach((tab) => {
        tabBarElement.props.onTabPress(tab);
        const expectedRoute = tab.key === 'dashboard' ? 'index' : tab.key;
        expect(navMock.navigate).toHaveBeenCalledWith(expectedRoute);
      });
    });

    it('tab switching falls back to router.navigate when navigation prop is not provided', () => {
      const tree = renderWithHooks(() => WorkerTabsLayout());
      const tabBarElement = tree.props.tabBar({
        state: {
          index: 1,
          routes: [
            { name: 'index' },
            { name: 'offers' },
            { name: 'jobs' },
            { name: 'availability' },
            { name: 'profile' },
          ],
        },
      });

      const offersTab = WORKER_TABS.find((t) => t.key === 'offers')!;
      tabBarElement.props.onTabPress(offersTab);
      expect(mockNavigate).toHaveBeenCalledWith(offersTab.route);
    });
  });
});
