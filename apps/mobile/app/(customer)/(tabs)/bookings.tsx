import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '../../../src/theme/colors';
import { typography } from '../../../src/theme/typography';
import {
  BookingStatusBadge,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../src/components';
import { useBookingsListQuery } from '../../../src/hooks/useCustomerQueries';
import type { BookingFilterTab, BookingSummary } from '../../../src/types/customer.types';
import { Glyph } from '../../../src/components/Glyph';

const FILTER_TABS: { key: BookingFilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

function formatSlotTime(isoOrTime: string): string {
  if (!isoOrTime) return '';
  if (/^\d{2}:\d{2}/.test(isoOrTime)) return isoOrTime.slice(0, 5);
  const dt = new Date(isoOrTime);
  if (Number.isNaN(dt.getTime())) return isoOrTime;
  return `${dt.getUTCHours().toString().padStart(2, '0')}:${dt
    .getUTCMinutes()
    .toString()
    .padStart(2, '0')}`;
}

function formatDisplayDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CustomerBookingsScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<BookingFilterTab>('upcoming');
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    data,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useBookingsListQuery(activeTab, page, 20);

  const bookings = data?.items ?? [];
  const pagination = data?.pagination;

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  }, [refetch]);

  const handleTabChange = (newTab: BookingFilterTab) => {
    setActiveTab(newTab);
    setPage(1);
  };

  const handleSelectBooking = (booking: BookingSummary) => {
    router.push({
      pathname: '/(customer)/booking-detail' as never,
      params: { id: booking.id },
    } as never);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Bookings</Text>
        <Text style={styles.headerSubtitle}>Track and manage your service appointments</Text>
      </View>

      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
          testID="bookings-filter-tabs"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => handleTabChange(tab.key)}
                style={[styles.tabButton, isActive && styles.tabButtonActive]}
                testID={`bookings-tab-${tab.key}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        }
        testID="customer-bookings-screen"
      >
        {isLoading ? (
          <View testID="bookings-loading-skeleton">
            {[1, 2, 3].map((i) => (
              <LoadingSkeleton key={i} height={130} style={styles.skeletonGap} />
            ))}
          </View>
        ) : isError ? (
          <ErrorState
            title="Could not load bookings"
            message="We encountered an issue fetching your bookings. Please try again."
            onRetry={() => refetch()}
            testID="bookings-error-state"
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon="📅"
            title={
              activeTab === 'upcoming'
                ? 'No Upcoming Bookings'
                : activeTab === 'in_progress'
                  ? 'No Bookings In Progress'
                  : activeTab === 'completed'
                    ? 'No Completed Bookings'
                    : activeTab === 'cancelled'
                      ? 'No Cancelled Bookings'
                      : 'No Bookings Found'
            }
            description={
              activeTab === 'upcoming' || activeTab === 'all'
                ? 'Ready to book a home service? Browse our verified catalogue to get started.'
                : `You have no ${activeTab.replace('_', ' ')} bookings right now.`
            }
            actionTitle={activeTab === 'upcoming' || activeTab === 'all' ? 'Browse Services' : undefined}
            onAction={
              activeTab === 'upcoming' || activeTab === 'all'
                ? () => router.push('/(customer)/services')
                : undefined
            }
            testID="bookings-empty-state"
          />
        ) : (
          <View testID="bookings-list">
            {bookings.map((booking) => (
              <TouchableOpacity
                key={booking.id}
                onPress={() => handleSelectBooking(booking)}
                activeOpacity={0.7}
                style={styles.bookingCard}
                testID={`booking-card-${booking.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Booking ${booking.bookingReference} for ${booking.serviceName}`}
              >
                <View style={styles.cardTopRow}>
                  <Text style={styles.bookingRef}>#{booking.bookingReference}</Text>
                  <BookingStatusBadge status={booking.status} />
                </View>

                <Text style={styles.serviceName} numberOfLines={1}>
                  {booking.serviceName}
                </Text>

                {booking.categoryName ? (
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{booking.categoryName}</Text>
                  </View>
                ) : null}

                <Text style={styles.scheduleText}>
                  {booking.scheduledDate} • {formatSlotTime(booking.scheduledStartTime)}
                  {booking.scheduledEndTime ? ` - ${formatSlotTime(booking.scheduledEndTime)}` : ''}
                </Text>

                {booking.assignedWorker ? (
                  <View style={styles.workerRow}>
                    <Glyph style={styles.workerIcon}>👷</Glyph>
                    <Text style={styles.workerText}>
                      Assigned: {booking.assignedWorker.fullName} (
                      {booking.assignedWorker.averageRating.toFixed(1)} ★)
                    </Text>
                  </View>
                ) : null}

                {booking.actualStartTime || booking.actualEndTime ? (
                  <View style={styles.timestampsBox}>
                    {booking.actualStartTime ? (
                      <Text style={styles.timestampText}>
                        Started: {formatDisplayDateTime(booking.actualStartTime)}
                      </Text>
                    ) : null}
                    {booking.actualEndTime ? (
                      <Text style={styles.timestampText}>
                        Completed: {formatDisplayDateTime(booking.actualEndTime)}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {booking.addressSummary ? (
                  <Text style={styles.addressText} numberOfLines={1}>
                    {booking.addressSummary}
                  </Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <Text style={styles.amountText}>
                    {booking.currency === 'INR' ? '₹' : `${booking.currency} `}
                    {booking.totalAmount.toFixed(2)}
                  </Text>
                  <Text style={styles.viewDetailsText}>View Details →</Text>
                </View>
              </TouchableOpacity>
            ))}

            {/* Pagination Controls */}
            {pagination && pagination.totalPages > 1 ? (
              <View style={styles.paginationRow} testID="bookings-pagination">
                <TouchableOpacity
                  disabled={!pagination.hasPrevPage || isFetching}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={[
                    styles.pageButton,
                    (!pagination.hasPrevPage || isFetching) && styles.pageButtonDisabled,
                  ]}
                  testID="bookings-prev-page"
                >
                  <Text
                    style={[
                      styles.pageButtonText,
                      (!pagination.hasPrevPage || isFetching) && styles.pageButtonTextDisabled,
                    ]}
                  >
                    ← Previous
                  </Text>
                </TouchableOpacity>

                <Text style={styles.pageIndicator}>
                  Page {pagination.page} of {pagination.totalPages}
                </Text>

                <TouchableOpacity
                  disabled={!pagination.hasNextPage || isFetching}
                  onPress={() => setPage((p) => p + 1)}
                  style={[
                    styles.pageButton,
                    (!pagination.hasNextPage || isFetching) && styles.pageButtonDisabled,
                  ]}
                  testID="bookings-next-page"
                >
                  <Text
                    style={[
                      styles.pageButtonText,
                      (!pagination.hasNextPage || isFetching) && styles.pageButtonTextDisabled,
                    ]}
                  >
                    Next →
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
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
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  tabsWrapper: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  tabText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
  },
  tabTextActive: {
    color: colors.white,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  skeletonGap: {
    marginBottom: 12,
  },
  bookingCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  bookingRef: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
    fontWeight: typography.weights.semibold,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 6,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
  },
  serviceName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  scheduleText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 6,
  },
  workerIcon: {
    fontSize: 12,
  },
  workerText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.primary,
    fontWeight: typography.weights.medium,
  },
  timestampsBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#22C55E',
  },
  timestampText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: '#166534',
  },
  addressText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    marginTop: 4,
  },
  amountText: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  viewDetailsText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  pageButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pageButtonDisabled: {
    opacity: 0.5,
  },
  pageButtonText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  pageButtonTextDisabled: {
    color: colors.text.muted,
  },
  pageIndicator: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
});
