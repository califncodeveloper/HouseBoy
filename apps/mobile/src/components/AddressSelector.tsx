import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { AddressCard } from './AddressCard';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import type { CustomerAddress } from '../types/customer.types';

export interface AddressSelectorProps {
  addresses: CustomerAddress[];
  selectedAddressId?: string | null;
  onSelectAddress: (address: CustomerAddress) => void;
  onAddNewAddress?: () => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const AddressSelector: React.FC<AddressSelectorProps> = ({
  addresses,
  selectedAddressId,
  onSelectAddress,
  onAddNewAddress,
  isLoading = false,
  isError = false,
  onRetry,
  style,
  testID = 'address-selector',
}) => {
  if (isLoading) {
    return (
      <View style={[styles.container, style]} testID={`${testID}-loading`}>
        <LoadingSkeleton height={110} style={styles.skeletonGap} />
        <LoadingSkeleton height={110} style={styles.skeletonGap} />
      </View>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Could not load addresses"
        message="Please check your connection and try again."
        onRetry={onRetry}
        testID={`${testID}-error`}
      />
    );
  }

  if (addresses.length === 0) {
    return (
      <EmptyState
        icon="📍"
        title="No Saved Addresses"
        description="Add a service location to proceed with your booking."
        actionTitle="+ Add Address"
        onAction={onAddNewAddress}
        testID={`${testID}-empty`}
      />
    );
  }

  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Select Service Address</Text>
        {onAddNewAddress ? (
          <TouchableOpacity
            onPress={onAddNewAddress}
            activeOpacity={0.7}
            testID={`${testID}-add-new-button`}
          >
            <Text style={styles.addNewText}>+ Add New</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.list} testID={`${testID}-list`}>
        {addresses.map((addr) => {
          const isSelected = selectedAddressId === addr.id;
          return (
            <AddressCard
              key={addr.id}
              address={addr}
              selectable
              isSelected={isSelected}
              onSelect={onSelectAddress}
              testID={`${testID}-item-${addr.id}`}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  skeletonGap: {
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  addNewText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  list: {
    gap: 2,
  },
});
