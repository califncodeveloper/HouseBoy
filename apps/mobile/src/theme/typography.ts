import { Platform } from 'react-native';

export const typography = {
  fonts: {
    heading: Platform.select({
      ios: 'Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      android: 'Plus Jakarta Sans, Roboto, sans-serif',
      default: 'Plus Jakarta Sans, sans-serif',
    }),
    body: Platform.select({
      ios: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      android: 'Inter, Roboto, sans-serif',
      default: 'Inter, sans-serif',
    }),
  },
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  lineHeights: {
    tight: 1.15,
    heading: 1.25,
    snug: 1.35,
    body: 1.5,
  },
} as const;

export type Typography = typeof typography;
