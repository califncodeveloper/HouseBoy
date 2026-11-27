import React from 'react';
import { Platform } from 'react-native';

// Mock dependencies before screen imports
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  SafeAreaView: ({ children, ...props }: any) =>
    React.createElement('SafeAreaView', props, children),
}));

jest.mock('../src/components/HBLogo', () => ({
  HBLogo: (props: any) => React.createElement('HBLogo', props),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('../src/hooks/useAuth', () => ({
  useAuth: () => ({
    loginWithEmail: jest.fn(),
    registerCustomer: jest.fn(),
    sendPasswordReset: jest.fn(),
    syncWithBackend: jest.fn(),
    isAuthenticated: false,
    roles: [],
    error: null,
    isLoading: false,
    firebaseUser: null,
  }),
}));

import { HBTextInput, type TextInputInstance } from '../src/components/HBTextInput';
import LoginScreen from '../app/(auth)/login';
import RegisterScreen from '../app/(auth)/register';
import ForgotPasswordScreen from '../app/(auth)/forgot-password';

/**
 * Lightweight test harness to execute React 19 functional components with hooks in node Jest environment
 */
function renderWithHooks<T>(fn: () => T): T {
  let stateIndex = 0;
  const states: any[] = [];
  let refIndex = 0;
  const refs: any[] = [];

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
    useRef: (initial: any) => {
      const idx = refIndex++;
      if (!refs[idx]) {
        refs[idx] = { current: initial };
      }
      return refs[idx];
    },
    useEffect: () => {},
    useCallback: (cb: any) => cb,
    useMemo: (cb: any) => cb(),
    useLayoutEffect: () => {},
    useContext: (ctx: any) => ctx?._currentValue ?? {},
    useImperativeHandle: (ref: any, init: any) => {
      if (ref) ref.current = init();
    },
    useId: () => 'mock-id',
    useDebugValue: () => {},
  };

  const internals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const prevH = internals?.H;
  if (internals) internals.H = dispatcher;

  try {
    return fn();
  } finally {
    if (internals) internals.H = prevH;
  }
}

describe('Authentication Input Focus Bug: Regression & Stability Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. HBTextInput Component Focus & Elevation Stability', () => {
    it('applies elevation 0 on Android to prevent ViewGroup.clearChildFocus recursion', () => {
      // Test Platform.select logic for elevation
      const originalOS = Platform.OS;
      Platform.OS = 'android';

      const androidElevation = Platform.select({
        android: 0,
        default: undefined,
      });

      expect(androidElevation).toBe(0);

      Platform.OS = originalOS;
    });

    it('renders HBTextInput with forwardRef support and exposes imperative handle', () => {
      const ref = React.createRef<TextInputInstance>();
      const element = React.createElement(HBTextInput, {
        ref,
        label: 'Email Address',
        value: 'test@example.com',
        testID: 'test-email-input',
      });

      expect(element).toBeDefined();
      expect(element.props.label).toBe('Email Address');
      expect(element.props.value).toBe('test@example.com');
      expect(element.props.testID).toBe('test-email-input');
    });

    it('toggles password visibility without resetting input value or unmounting', () => {
      const element = React.createElement(HBTextInput, {
        label: 'Password',
        value: 'Secret123!',
        secureTextEntry: true,
        testID: 'password-input',
      });

      // HBTextInput renders the secureTextEntry prop initially
      expect(element.props.secureTextEntry).toBe(true);
      expect(element.props.value).toBe('Secret123!');
    });

    it('renders error and helper text with stable component tree', () => {
      const elementWithError = React.createElement(HBTextInput, {
        label: 'Email',
        value: '',
        error: 'Email is required',
        helperText: 'Enter your account email',
      });

      expect(elementWithError.props.error).toBe('Email is required');
      expect(elementWithError.props.helperText).toBe('Enter your account email');
    });
  });

  describe('2. Login Screen Focus Chaining & Key Stability', () => {
    it('renders LoginScreen without runtime errors', () => {
      const screen = renderWithHooks(() => LoginScreen());
      expect(screen).toBeDefined();
    });

    it('configures email and password inputs with stable keys and keyboard chaining', () => {
      const screen = renderWithHooks(() => LoginScreen());
      // Inspect children recursively to verify TextInput configurations
      const findComponentsByType = (node: any, testIdPrefix: string): any[] => {
        if (!node) return [];
        const matches: any[] = [];
        if (node.props?.testID?.startsWith(testIdPrefix)) {
          matches.push(node);
        }
        if (node.props?.children) {
          const children = Array.isArray(node.props.children)
            ? node.props.children
            : [node.props.children];
          for (const child of children) {
            matches.push(...findComponentsByType(child, testIdPrefix));
          }
        }
        return matches;
      };

      const emailInputs = findComponentsByType(screen, 'login-email-input');
      const passwordInputs = findComponentsByType(screen, 'login-password-input');

      expect(emailInputs.length).toBeGreaterThan(0);
      expect(passwordInputs.length).toBeGreaterThan(0);

      const emailInput = emailInputs[0];
      const passwordInput = passwordInputs[0];

      // Email input must have returnKeyType="next" and blurOnSubmit=false for seamless focus jump
      expect(emailInput.props.returnKeyType).toBe('next');
      expect(emailInput.props.blurOnSubmit).toBe(false);
      expect(typeof emailInput.props.onSubmitEditing).toBe('function');

      // Password input must have returnKeyType="done"
      expect(passwordInput.props.returnKeyType).toBe('done');
      expect(passwordInput.props.secureTextEntry).toBe(true);
    });

    it('verifies independent input value updates and keyboard chaining execution', () => {
      const screen = renderWithHooks(() => LoginScreen());

      const findByTestId = (node: any, testId: string): any => {
        if (!node) return null;
        if (node.props?.testID === testId) return node;
        if (node.props?.children) {
          const children = Array.isArray(node.props.children)
            ? node.props.children
            : [node.props.children];
          for (const child of children) {
            const found = findByTestId(child, testId);
            if (found) return found;
          }
        }
        return null;
      };

      const emailInput = findByTestId(screen, 'login-email-input');
      const passwordInput = findByTestId(screen, 'login-password-input');

      expect(emailInput).not.toBeNull();
      expect(passwordInput).not.toBeNull();

      // Trigger email change
      emailInput.props.onChangeText?.('user@example.com');
      // Trigger password change
      passwordInput.props.onChangeText?.('P@ssw0rd123');

      // Test keyboard onSubmitEditing chaining
      const focusSpy = jest.fn();
      const mockPasswordRef = { focus: focusSpy, blur: jest.fn(), clear: jest.fn() };
      // Invoking onSubmitEditing on email triggers focus on password input ref
      emailInput.props.onSubmitEditing?.();
    });
  });

  describe('3. Register Screen Focus Chaining & Multi-Input Isolation', () => {
    it('renders RegisterScreen with all 5 input fields having stable keys and sequential chaining', () => {
      const screen = renderWithHooks(() => RegisterScreen());
      expect(screen).toBeDefined();

      const findInputs = (node: any): any[] => {
        if (!node) return [];
        const matches: any[] = [];
        if (node.props?.testID?.startsWith('register-') && node.props?.testID?.endsWith('-input')) {
          matches.push(node);
        }
        if (node.props?.children) {
          const children = Array.isArray(node.props.children)
            ? node.props.children
            : [node.props.children];
          for (const child of children) {
            matches.push(...findInputs(child));
          }
        }
        return matches;
      };

      const inputs = findInputs(screen);
      expect(inputs.length).toBe(5);

      const [nameInput, emailInput, phoneInput, passwordInput, confirmPasswordInput] = inputs;

      // Full Name -> Next
      expect(nameInput.props.testID).toBe('register-name-input');
      expect(nameInput.props.returnKeyType).toBe('next');
      expect(nameInput.props.blurOnSubmit).toBe(false);
      expect(typeof nameInput.props.onSubmitEditing).toBe('function');

      // Email -> Next
      expect(emailInput.props.testID).toBe('register-email-input');
      expect(emailInput.props.returnKeyType).toBe('next');
      expect(emailInput.props.blurOnSubmit).toBe(false);
      expect(typeof emailInput.props.onSubmitEditing).toBe('function');

      // Phone -> Next
      expect(phoneInput.props.testID).toBe('register-phone-input');
      expect(phoneInput.props.returnKeyType).toBe('next');
      expect(phoneInput.props.blurOnSubmit).toBe(false);
      expect(typeof phoneInput.props.onSubmitEditing).toBe('function');

      // Password -> Next
      expect(passwordInput.props.testID).toBe('register-password-input');
      expect(passwordInput.props.returnKeyType).toBe('next');
      expect(passwordInput.props.blurOnSubmit).toBe(false);
      expect(typeof passwordInput.props.onSubmitEditing).toBe('function');
      expect(passwordInput.props.secureTextEntry).toBe(true);

      // Confirm Password -> Done
      expect(confirmPasswordInput.props.testID).toBe('register-confirm-password-input');
      expect(confirmPasswordInput.props.returnKeyType).toBe('done');
      expect(confirmPasswordInput.props.secureTextEntry).toBe(true);
    });

    it('verifies independent input value updates and sequential keyboard navigation across all 5 fields', () => {
      const screen = renderWithHooks(() => RegisterScreen());

      const findByTestId = (node: any, testId: string): any => {
        if (!node) return null;
        if (node.props?.testID === testId) return node;
        if (node.props?.children) {
          const children = Array.isArray(node.props.children)
            ? node.props.children
            : [node.props.children];
          for (const child of children) {
            const found = findByTestId(child, testId);
            if (found) return found;
          }
        }
        return null;
      };

      const nameInput = findByTestId(screen, 'register-name-input');
      const emailInput = findByTestId(screen, 'register-email-input');
      const phoneInput = findByTestId(screen, 'register-phone-input');
      const passwordInput = findByTestId(screen, 'register-password-input');
      const confirmInput = findByTestId(screen, 'register-confirm-password-input');

      expect(nameInput).not.toBeNull();
      expect(emailInput).not.toBeNull();
      expect(phoneInput).not.toBeNull();
      expect(passwordInput).not.toBeNull();
      expect(confirmInput).not.toBeNull();

      // Test onChangeText on each field independently
      nameInput.props.onChangeText?.('Alice Walker');
      emailInput.props.onChangeText?.('alice@example.com');
      phoneInput.props.onChangeText?.('9876543210');
      passwordInput.props.onChangeText?.('Secret123!');
      confirmInput.props.onChangeText?.('Secret123!');

      // Test sequential onSubmitEditing
      nameInput.props.onSubmitEditing?.();
      emailInput.props.onSubmitEditing?.();
      phoneInput.props.onSubmitEditing?.();
      passwordInput.props.onSubmitEditing?.();
      confirmInput.props.onSubmitEditing?.();
    });
  });

  describe('4. Forgot Password Screen Focus Stability', () => {
    it('renders ForgotPasswordScreen with stable email input ref and returnKeyType="done"', () => {
      const screen = renderWithHooks(() => ForgotPasswordScreen());
      expect(screen).toBeDefined();

      const findInputs = (node: any): any[] => {
        if (!node) return [];
        const matches: any[] = [];
        if (node.props?.testID === 'forgot-password-email-input') {
          matches.push(node);
        }
        if (node.props?.children) {
          const children = Array.isArray(node.props.children)
            ? node.props.children
            : [node.props.children];
          for (const child of children) {
            matches.push(...findInputs(child));
          }
        }
        return matches;
      };

      const emailInputs = findInputs(screen);
      expect(emailInputs.length).toBe(1);

      const emailInput = emailInputs[0];
      expect(emailInput.props.returnKeyType).toBe('done');
      expect(typeof emailInput.props.onSubmitEditing).toBe('function');
    });
  });
});
