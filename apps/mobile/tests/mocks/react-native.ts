import React from 'react';

export const Platform = {
  OS: 'ios' as 'ios' | 'android' | 'web',
  select: (obj: any) => obj[Platform.OS] ?? obj.default,
};

export const StyleSheet = {
  create: <T extends Record<string, any>>(styles: T): T => styles,
};

export const View = ({ children, ...props }: any) => React.createElement('View', props, children);
export const Text = ({ children, ...props }: any) => React.createElement('Text', props, children);
export const TouchableOpacity = ({ children, ...props }: any) => React.createElement('TouchableOpacity', props, children);
export const TextInput = React.forwardRef<any, any>(({ children, ...props }: any, ref: any) => {
  const [isFocused, setIsFocused] = React.useState(false);
  React.useImperativeHandle(ref, () => ({
    focus: jest.fn(() => setIsFocused(true)),
    blur: jest.fn(() => setIsFocused(false)),
    clear: jest.fn(),
    isFocused: jest.fn().mockImplementation(() => isFocused),
  }));
  return React.createElement('TextInput', { ...props, ref }, children);
});
TextInput.displayName = 'TextInput';
export const ActivityIndicator = (props: any) => React.createElement('ActivityIndicator', props);
export const ScrollView = ({ children, ...props }: any) => React.createElement('ScrollView', props, children);
export const Modal = ({ children, ...props }: any) => React.createElement('Modal', props, children);
export const Image = (props: any) => React.createElement('Image', props);
export const KeyboardAvoidingView = ({ children, ...props }: any) => React.createElement('KeyboardAvoidingView', props, children);
export const RefreshControl = (props: any) => React.createElement('RefreshControl', props);

export const Alert = {
  alert: jest.fn(),
};

export const Animated = {
  Value: jest.fn().mockImplementation((val) => ({
    setValue: jest.fn(),
    interpolate: jest.fn(),
    value: val,
  })),
  timing: jest.fn().mockReturnValue({
    start: jest.fn((cb) => cb?.({ finished: true })),
    stop: jest.fn(),
  }),
  sequence: jest.fn().mockReturnValue({
    start: jest.fn((cb) => cb?.({ finished: true })),
    stop: jest.fn(),
  }),
  loop: jest.fn().mockReturnValue({
    start: jest.fn(),
    stop: jest.fn(),
  }),
  View: ({ children, ...props }: any) => React.createElement('Animated.View', props, children),
};

export default {
  Platform,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Modal,
  Image,
  KeyboardAvoidingView,
  RefreshControl,
  Alert,
  Animated,
};
