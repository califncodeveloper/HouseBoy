import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { CustomerAddress } from '../types/customer.types';

export interface LocationSelectorProps {
  selectedAddress?: CustomerAddress | null;
  onPressManage?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  selectedAddress,
  onPressManage,
  style,
  testID = 'location-selector',
}) => {
  const hasAddress = !!selectedAddress;
  const addressLabel = selectedAddress?.label || 'Home';
  const addressSummary = selectedAddress
    ? `${selectedAddress.addressLine1}${selectedAddress.city ? `, ${selectedAddress.city}` : ''}`
    : 'Add address to check availability';

  return (
    <TouchableOpacity
      onPress={onPressManage}
      activeOpacity={0.7}
      style={[styles.container, style]}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Delivery location: ${hasAddress ? `${addressLabel}, ${addressSummary}` : 'No address set'}`}
    >
      <View style={styles.pinIconContainer}>
        <Text style={styles.pinIcon}>📍</Text>
      </View>
      <View style={styles.textContainer}>
        <View style={styles.labelRow}>
          <Text style={styles.prefixText}>Deliver to </Text>
          <Text style={styles.labelText} numberOfLines={1}>
            {hasAddress ? addressLabel : 'Select Location'}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </View>
        <Text style={styles.summaryText} numberOfLines={1}>
          {addressSummary}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  pinIconContainer: {
    marginRight: 6,
  },
  pinIcon: {
    fontSize: 16,
  },
  textContainer: {
    flexShrink: 1,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  prefixText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
  },
  labelText: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    maxWidth: 120,
  },
  chevron: {
    fontSize: 12,
    color: colors.text.muted,
    marginLeft: 3,
  },
  summaryText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    maxWidth: 220,
  },
});
