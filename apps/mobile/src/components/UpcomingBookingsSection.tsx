import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HomeSectionHeader } from './HomeSectionHeader';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { useUpcomingBookingsQuery } from '../hooks/useCustomerQueries';
import type { BookingSummary } from '../types/customer.types';
import { Glyph } from './Glyph';

export interface UpcomingBookingsSectionProps {
  onViewAllBookings: () => void;
  onSelectBooking?: (booking: BookingSummary) => void;
  onExploreServices?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const UpcomingBookingsSection: React.FC<UpcomingBookingsSectionProps> = ({
  onViewAllBookings,
  onSelectBooking,
  onExploreServices,
  style,
  testID = 'upcoming-bookings-section',
}) => {
  const { data: bookings = [], isLoading } = useUpcomingBookingsQuery();

  return (
    <View style={[styles.container, style]} testID={testID}>
      <HomeSectionHeader
        title="Upcoming Bookings"
        subtitle="Track your scheduled appointments"
        actionText="View All"
        onAction={onViewAllBookings}
        testID={`${testID}-header`}
      />

      {isLoading ? (
        <View style={styles.skeletonContainer} testID={`${testID}-skeleton`}>
          <LoadingSkeleton height={72} borderRadius={14} />
        </View>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="📅"
          title="No Upcoming Bookings"
          description="You don't have any appointments scheduled right now."
          actionTitle={onExploreServices ? "Book a Service" : undefined}
          onAction={onExploreServices}
          testID={`${testID}-empty`}
        />
      ) : (
        <View testID={`${testID}-list`}>
          {bookings.map((booking) => (
            <TouchableOpacity
              key={booking.id}
              onPress={() => onSelectBooking?.(booking)}
              activeOpacity={0.7}
              style={styles.bookingCard}
              testID={`${testID}-item-${booking.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Booking ${booking.bookingReference} for ${booking.serviceName}`}
            >
              <View style={styles.bookingIcon}>
                <Glyph style={styles.bookingIconText}>📋</Glyph>
              </View>
              <View style={styles.bookingDetails}>
                <Text style={styles.bookingTitle} numberOfLines={1}>
                  {booking.serviceName}
                </Text>
                <Text style={styles.bookingMeta}>
                  {booking.scheduledDate} • {booking.scheduledStartTime}
                </Text>
                <Text style={styles.bookingRef}>Ref: #{booking.bookingReference}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{booking.status}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  skeletonContainer: {
    paddingVertical: 6,
  },
  bookingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  bookingIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bookingIconText: {
    fontSize: 18,
  },
  bookingDetails: {
    flex: 1,
  },
  bookingTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  bookingMeta: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  bookingRef: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: colors.text.muted,
    marginTop: 2,
  },
  statusBadge: {
    backgroundColor: colors.secondary[50],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.semibold,
    color: colors.secondary[600],
    textTransform: 'uppercase',
  },
});
