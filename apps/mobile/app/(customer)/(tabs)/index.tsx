import React, { useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  CustomerHeader,
  ServiceSearchBar,
  ServiceCategorySection,
  PopularServicesSection,
  UpcomingBookingsSection,
  NotificationCenterModal,
} from '../../../src/components';
import { useCustomerAddressesQuery } from '../../../src/hooks/useCustomerQueries';
import { useUnreadNotificationCountQuery } from '../../../src/hooks/useNotificationQueries';
import { colors } from '../../../src/theme/colors';
import type { ServiceCategory, ServiceItem } from '../../../src/types/customer.types';

export default function CustomerHomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { userProfile } = useAuth();
  const { data: addresses = [] } = useCustomerAddressesQuery();
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();

  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);


  // Active default address or first address
  const selectedAddress = addresses.find((a) => a.isDefault) || addresses[0] || null;

  // Diagnostic logging for home screen data
  React.useEffect(() => {
    console.log(`[HOME] addresses=${addresses.length}, selectedAddress=${selectedAddress?.label ?? 'none'}`);
  }, [addresses, selectedAddress]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['customer'] });
    setIsRefreshing(false);
  }, [queryClient]);

  const handleSearchSubmit = (query: string) => {
    if (query.trim()) {
      router.push({
        pathname: '/(customer)/services',
        params: { q: query.trim() },
      });
    }
  };

  const handleSelectCategory = (category: ServiceCategory) => {
    console.log(`[NAV] handleSelectCategory -> /(customer)/services`, { slug: category.slug, name: category.name });
    router.push({
      pathname: '/(customer)/services',
      params: { category: category.slug, name: category.name },
    });
  };

  const handleSelectService = (service: ServiceItem) => {
    const target = service.slug || service.id;
    console.log(`[NAV] handleSelectService -> /(customer)/services/[id]`, { id: target, serviceId: service.id, slug: service.slug, name: service.name });
    router.push({
      pathname: '/(customer)/services/[id]' as never,
      params: { id: target },
    } as never);
  };

  const handleNotificationsPress = () => {
    setShowNotifications(true);
  };

  const handleNavigateToBooking = (bookingId: string) => {
    router.push({
      pathname: '/(customer)/booking-detail' as never,
      params: { id: bookingId },
    } as never);
  };


  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        }
        testID="customer-home-scroll-view"
      >
        {/* Header Section */}
        <CustomerHeader
          userName={userProfile?.fullName}
          selectedAddress={selectedAddress}
          unreadNotificationsCount={unreadCount}
          onPressProfile={() => router.push('/(customer)/(tabs)/profile')}
          onPressNotifications={handleNotificationsPress}
          onPressLocation={() => router.push('/(customer)/addresses')}
          testID="customer-home-header"
        />


        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <ServiceSearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSearch={handleSearchSubmit}
            testID="customer-home-search-bar"
          />
        </View>

        {/* Service Categories Section */}
        <ServiceCategorySection
          onSelectCategory={handleSelectCategory}
          onViewAll={() => router.push('/(customer)/services')}
          testID="customer-home-categories-section"
        />

        {/* Popular Services Section */}
        <PopularServicesSection
          onSelectService={handleSelectService}
          onViewAll={() => router.push('/(customer)/services')}
          testID="customer-home-popular-services-section"
        />

        {/* Upcoming Bookings Shortcut Section */}
        <UpcomingBookingsSection
          onViewAllBookings={() => router.push('/(customer)/(tabs)/bookings')}
          onSelectBooking={(booking) =>
            router.push({
              pathname: '/(customer)/booking-detail' as never,
              params: { id: booking.id },
            } as never)
          }
          onExploreServices={() => router.push('/(customer)/services')}
          testID="customer-home-bookings-section"
        />
      </ScrollView>

      {/* Notification Center Modal */}
      <NotificationCenterModal
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        onNavigateToBooking={handleNavigateToBooking}
        testID="customer-notification-center-modal"
      />
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  searchContainer: {
    marginVertical: 12,
  },
});
