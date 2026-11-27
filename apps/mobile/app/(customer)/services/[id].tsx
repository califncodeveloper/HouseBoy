import React, { useCallback, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '../../../src/theme/colors';
import { typography } from '../../../src/theme/typography';
import { ServiceDetailsScreen } from '../../../src/components/ServiceDetailsScreen';
import { useServiceDetailQuery } from '../../../src/hooks/useCustomerQueries';
import type { ServiceDetailItem } from '../../../src/types/customer.types';

export default function CustomerServiceDetailsRoute() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    data: service,
    isLoading,
    isError,
    error,
    refetch,
  } = useServiceDetailQuery(id);

  // Diagnostic logging
  React.useEffect(() => {
    console.log(`[SERVICE DETAIL] id param="${id}", isLoading=${isLoading}, isError=${isError}, service=${service ? service.name : 'null'}`, error ? { error: (error as any)?.message } : '');
  }, [id, isLoading, isError, service, error]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  }, [refetch]);

  const handleBookNow = (svc: ServiceDetailItem) => {
    router.push({
      pathname: '/(customer)/book' as never,
      params: {
        serviceId: svc.id,
        serviceSlug: svc.slug,
      },
    } as never);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)');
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
          accessibilityLabel="Back"
          testID="service-detail-header-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {service?.name || 'Service Details'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {service?.category?.name || 'Home Care Service'}
          </Text>
        </View>
      </View>

      <ServiceDetailsScreen
        service={service}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => refetch()}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        onBookNow={handleBookNow}
        onBack={handleBack}
        testID="customer-service-details-screen"
      />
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
});
