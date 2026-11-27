import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import { AddressForm } from '../../src/components/AddressForm';
import { LoadingSkeleton } from '../../src/components/LoadingSkeleton';
import {
  useCustomerAddressesQuery,
  useCreateAddressMutation,
  useUpdateAddressMutation,
} from '../../src/hooks/useCustomerQueries';
import { extractApiErrorMessage } from '../../src/services/booking.service';
import type { CreateCustomerAddressPayload } from '../../src/types/customer.types';

export default function AddressFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const addressId = Array.isArray(params.id) ? params.id[0] : params.id;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/addresses');
    }
  };

  const { data: addresses = [], isLoading: isLoadingAddresses } = useCustomerAddressesQuery();
  const createAddressMutation = useCreateAddressMutation();
  const updateAddressMutation = useUpdateAddressMutation();

  const [serverError, setServerError] = useState<string | null>(null);

  const existingAddress = addressId ? addresses.find((a) => a.id === addressId) : null;
  const isEditMode = Boolean(addressId);

  const handleSubmit = async (values: CreateCustomerAddressPayload) => {
    setServerError(null);
    try {
      if (isEditMode && addressId) {
        await updateAddressMutation.mutateAsync({
          addressId,
          payload: values,
        });
        Alert.alert('Success', 'Address updated successfully.', [
          { text: 'OK', onPress: handleBack },
        ]);
      } else {
        await createAddressMutation.mutateAsync({
          ...values,
          isDefault: values.isDefault || addresses.length === 0,
        });
        Alert.alert('Success', 'Address added successfully.', [
          { text: 'OK', onPress: handleBack },
        ]);
      }
    } catch (err) {
      setServerError(
        extractApiErrorMessage(
          err,
          isEditMode
            ? 'Failed to update address. Please try again.'
            : 'Failed to create address. Please try again.'
        )
      );
    }
  };

  const isSubmitting = createAddressMutation.isPending || updateAddressMutation.isPending;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          testID="address-form-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} testID="address-form-screen-title">
            {isEditMode ? 'Edit Address' : 'Add New Address'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {isEditMode ? 'Update service location details' : 'Save a new service location'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        testID="address-form-scroll-view"
      >
        {isLoadingAddresses && isEditMode ? (
          <View testID="address-form-skeleton">
            <LoadingSkeleton height={50} style={styles.skeletonGap} />
            <LoadingSkeleton height={50} style={styles.skeletonGap} />
            <LoadingSkeleton height={50} style={styles.skeletonGap} />
          </View>
        ) : (
          <AddressForm
            key={existingAddress?.id ?? 'new'}
            initialValues={existingAddress}
            onSubmit={handleSubmit}
            onCancel={handleBack}
            isLoading={isSubmitting}
            serverError={serverError}
            submitButtonText={isEditMode ? 'Update Address' : 'Save Address'}
            testID="customer-address-form"
          />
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
    padding: 16,
    paddingBottom: 40,
  },
  skeletonGap: {
    marginBottom: 12,
  },
});
