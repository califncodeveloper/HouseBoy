import React, { useMemo } from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { AddressSelector } from './AddressSelector';
import type { CustomerAddress } from '../types/customer.types';

export interface BookingAddressSelectorProps {
  addresses: CustomerAddress[];
  selectedAddressId?: string | null;
  onSelectAddress: (address: CustomerAddress) => void;
  onAddNewAddress: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  style?: ViewStyle;
  testID?: string;
}

/**
 * Wraps the completed AddressSelector module for booking scheduling,
 * ensuring the customer's default address is always presented first.
 */
export const BookingAddressSelector: React.FC<BookingAddressSelectorProps> = ({
  addresses,
  selectedAddressId,
  onSelectAddress,
  onAddNewAddress,
  isLoading = false,
  isError = false,
  onRetry,
  style,
  testID = 'booking-address-selector',
}) => {
  const sortedAddresses = useMemo(() => {
    return [...addresses].sort((a, b) => {
      if (a.isDefault === b.isDefault) return 0;
      return a.isDefault ? -1 : 1;
    });
  }, [addresses]);

  return (
    <View style={[styles.card, style]} testID={testID}>
      <AddressSelector
        addresses={sortedAddresses}
        selectedAddressId={selectedAddressId}
        onSelectAddress={onSelectAddress}
        onAddNewAddress={onAddNewAddress}
        isLoading={isLoading}
        isError={isError}
        onRetry={onRetry}
        testID={testID}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
