import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBButton } from './HBButton';
import { Glyph } from './Glyph';

export type AvailabilityStateKind =
  | 'loading'
  | 'unavailable'
  | 'error'
  | 'pricing_pending'
  | 'ready';

export interface BookingAvailabilityStateProps {
  kind: AvailabilityStateKind;
  title: string;
  message: string;
  suggestedItems?: string[];
  onSelectSuggestion?: (item: string) => void;
  onRetry?: () => void;
  retryLabel?: string;
  style?: ViewStyle;
  testID?: string;
}

export const BookingAvailabilityState: React.FC<BookingAvailabilityStateProps> = ({
  kind,
  title,
  message,
  suggestedItems = [],
  onSelectSuggestion,
  onRetry,
  retryLabel = 'Retry',
  style,
  testID = 'booking-availability-state',
}) => {
  const palette =
    kind === 'error'
      ? { bg: '#FEF2F2', border: '#FCA5A5', title: '#991B1B', text: '#7F1D1D', icon: '⚠️' }
      : kind === 'pricing_pending'
        ? { bg: '#FFFBEB', border: '#FDE68A', title: '#92400E', text: '#78350F', icon: '⏳' }
        : kind === 'unavailable'
          ? { bg: '#F8FAFC', border: '#CBD5E1', title: '#334155', text: '#475569', icon: '📅' }
          : kind === 'ready'
            ? { bg: '#ECFDF5', border: '#A7F3D0', title: '#065F46', text: '#047857', icon: '✅' }
            : { bg: '#EFF6FF', border: '#BFDBFE', title: '#1E40AF', text: '#1D4ED8', icon: '⏳' };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
      testID={testID}
    >
      <View style={styles.headerRow}>
        <Glyph style={styles.icon}>{palette.icon}</Glyph>
        <Text style={[styles.title, { color: palette.title }]} testID={`${testID}-title`}>
          {title}
        </Text>
      </View>
      <Text style={[styles.message, { color: palette.text }]} testID={`${testID}-message`}>
        {message}
      </Text>

      {suggestedItems.length > 0 ? (
        <View style={styles.suggestionsWrap} testID={`${testID}-suggestions`}>
          <Text style={[styles.suggestionsLabel, { color: palette.title }]}>
            Suggested options:
          </Text>
          <View style={styles.suggestionsRow}>
            {suggestedItems.map((item) => (
              <TouchableOpacity
                key={item}
                onPress={() => onSelectSuggestion?.(item)}
                disabled={!onSelectSuggestion}
                style={styles.suggestionChip}
                testID={`${testID}-suggestion-${item}`}
              >
                <Text style={styles.suggestionText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {onRetry ? (
        <HBButton
          title={retryLabel}
          variant="outline"
          size="sm"
          onPress={onRetry}
          style={styles.retryBtn}
          testID={`${testID}-retry`}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginVertical: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    flex: 1,
  },
  message: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    lineHeight: 18,
  },
  suggestionsWrap: {
    marginTop: 10,
  },
  suggestionsLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    marginBottom: 6,
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary.DEFAULT,
  },
  suggestionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  retryBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
});
