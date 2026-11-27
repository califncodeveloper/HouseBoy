import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import {
  EmptyState,
  ErrorState,
  HBButton,
  LoadingSkeleton,
  AddressCard,
} from '../../src/components';
import {
  useDeleteAddressMutation,
  useCustomerAddressesQuery,
  useSetDefaultAddressMutation,
} from '../../src/hooks/useCustomerQueries';
import { extractApiErrorMessage } from '../../src/services/booking.service';
import type { CustomerAddress } from '../../src/types/customer.types';

export default function CustomerAddressesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ select?: string }>();
  const isSelectMode = params.select === 'true';

  const {
    data: addresses = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useCustomerAddressesQuery();

  // Diagnostic logging
  React.useEffect(() => {
    console.log(`[ADDRESSES] count=${addresses.length}, isLoading=${isLoading}, isError=${isError}, isSelectMode=${isSelectMode}`, error ? { error: (error as any)?.message } : '');
    if (addresses.length > 0) {
      console.log(`[ADDRESSES] first=${addresses[0].label} (${addresses[0].addressLine1}), default=${addresses.find(a => a.isDefault)?.label ?? 'none'}`);
    }
  }, [addresses, isLoading, isError, isSelectMode, error]);

  const deleteAddressMutation = useDeleteAddressMutation();
  const setDefaultMutation = useSetDefaultAddressMutation();

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)');
    }
  };

  const handleAddAddress = () => {
    router.push('/(customer)/address-form' as never);
  };

  const handleEditAddress = (address: CustomerAddress) => {
    router.push({
      pathname: '/(customer)/address-form' as never,
      params: { id: address.id },
    } as never);
  };

  const handleDeleteAddress = (address: CustomerAddress) => {
    Alert.alert(
      'Delete Address',
      `Are you sure you want to remove "${address.label}" (${address.addressLine1})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingId(address.id);
              await deleteAddressMutation.mutateAsync(address.id);
            } catch (err) {
              Alert.alert('Error', extractApiErrorMessage(err, 'Failed to delete address.'));
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const handleSelectAddress = (address: CustomerAddress) => {
    if (isSelectMode) {
      // In select mode, set the selected address in params and navigate back
      router.navigate({
        pathname: '/(customer)/book' as never,
        params: { selectedAddressId: address.id },
      } as never);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          testID="addresses-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>
            {isSelectMode ? 'Choose Service Address' : 'Service Addresses'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {isSelectMode ? 'Select location for your booking' : 'Manage your saved locations'}
          </Text>
        </View>
        <HBButton
          title="+ Add"
          variant="primary"
          size="sm"
          onPress={handleAddAddress}
          testID="addresses-toggle-form-button"
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        }
        testID="customer-addresses-screen"
      >
        {isLoading ? (
          <View testID="addresses-loading-skeleton">
            <LoadingSkeleton height={110} style={styles.skeletonGap} />
            <LoadingSkeleton height={110} style={styles.skeletonGap} />
          </View>
        ) : isError ? (
          <ErrorState
            title="Could not load addresses"
            message="We encountered an issue fetching your saved addresses."
            onRetry={() => refetch()}
            testID="addresses-error-state"
          />
        ) : addresses.length === 0 ? (
          <EmptyState
            icon="📍"
            title="No Saved Addresses"
            description="Add a service address so you can quickly schedule bookings."
            actionTitle="Add Address"
            onAction={handleAddAddress}
            testID="addresses-empty-state"
          />
        ) : (
          <View testID="addresses-list">
            {addresses.map((addr) => (
              <AddressCard
                key={addr.id}
                address={addr}
                selectable={isSelectMode}
                isSelected={addr.isDefault}
                onSelect={handleSelectAddress}
                onEdit={handleEditAddress}
                onDelete={handleDeleteAddress}
                onSetDefault={(a) => setDefaultMutation.mutate(a.id)}
                isSettingDefault={setDefaultMutation.isPending && setDefaultMutation.variables === addr.id}
                isDeleting={deletingId === addr.id}
                testID={`address-card-${addr.id}`}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  backIcon: {
    fontSize: 22,
    color: colors.text.primary,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  container: {
    padding: 20,
    paddingBottom: 40,
  },
  formContainer: {
    marginBottom: 20,
  },
  formHeaderTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 10,
  },
  skeletonGap: {
    marginBottom: 12,
  },
});
