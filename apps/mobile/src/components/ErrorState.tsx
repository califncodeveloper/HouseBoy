import React from 'react';
import { View, Text, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBButton } from './HBButton';
import { Glyph } from './Glyph';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message = 'Unable to load content at this moment. Please check your connection and try again.',
  onRetry,
  style,
  testID = 'error-state',
}) => {
  return (
    <View style={[styles.container, style]} testID={testID} accessibilityRole="alert">
      <View style={styles.iconCircle}>
        <Glyph style={styles.iconText}>⚠️</Glyph>
      </View>
      <Text style={styles.title} testID={`${testID}-title`}>{title}</Text>
      <Text style={styles.message} testID={`${testID}-message`}>{message}</Text>
      {onRetry ? (
        <HBButton
          title="Try Again"
          variant="primary"
          size="sm"
          onPress={onRetry}
          style={styles.retryButton}
          testID={`${testID}-retry`}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginVertical: 8,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  iconText: {
    fontSize: 22,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.status.error,
    textAlign: 'center',
    marginBottom: 4,
  },
  message: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.charcoal[600],
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  retryButton: {
    marginTop: 14,
  },
});
