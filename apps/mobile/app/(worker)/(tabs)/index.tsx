import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useMarkWorkerNotificationReadMutation,
  useWorkerDashboardSummaryQuery,
  useWorkerNotificationsQuery,
  useWorkerTodayScheduleQuery,
  useWorkerUpcomingJobsQuery,
} from '../../../src/hooks/useWorkerQueries';
import {
  DashboardSummaryCard,
  EarningsSummaryCard,
  EmptyState,
  HBButton,
  LoadingSkeleton,
  WorkerAvailabilityBanner,
  WorkerJobCard,
} from '../../../src/components';
import { colors } from '../../../src/theme/colors';
import { Glyph } from '../../../src/components/Glyph';

export default function WorkerHomeScreen() {
  const router = useRouter();
  const { userProfile, isWorkerApproved, isWorkerPending } = useAuth();

  const [showNotifications, setShowNotifications] = useState(false);

  // Authoritative Dashboard Summary
  const {
    data: summary,
    refetch: refetchSummary,
    isRefetching: isSummaryRefetching,
  } = useWorkerDashboardSummaryQuery(isWorkerApproved);

  // Today's Schedule
  const {
    data: todayBookings = [],
    isLoading: isTodayLoading,
    refetch: refetchToday,
    isRefetching: isTodayRefetching,
  } = useWorkerTodayScheduleQuery(isWorkerApproved);

  // Upcoming Jobs
  const {
    data: upcomingBookings = [],
    isLoading: isUpcomingLoading,
    refetch: refetchUpcoming,
    isRefetching: isUpcomingRefetching,
  } = useWorkerUpcomingJobsQuery(5, isWorkerApproved);

  // Notifications
  const { data: notifications = [], refetch: refetchNotifications } =
    useWorkerNotificationsQuery(isWorkerApproved);
  const markReadMutation = useMarkWorkerNotificationReadMutation();

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const isRefreshing =
    isSummaryRefetching || isTodayRefetching || isUpcomingRefetching;

  const handleRefresh = async () => {
    await Promise.all([
      refetchSummary(),
      refetchToday(),
      refetchUpcoming(),
      refetchNotifications(),
    ]);
  };

  const handleJobPress = (bookingId: string) => {
    router.push(`/(worker)/booking-detail?id=${encodeURIComponent(bookingId)}`);
  };

  // Derive display availability status
  const availabilityStatus = summary?.availabilityStatus ?? (
    isWorkerApproved ? 'available' : 'not_approved'
  );
  const availabilityMessage = summary?.availabilityMessage;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      {/* Header */}
      <View style={styles.topBar}>
        <View style={styles.profileSection}>
          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.navigate('/(worker)/(tabs)/profile' as never)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="View Profile"
          >
            {userProfile?.avatarUrl ? (
              <Image source={{ uri: userProfile.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>
                  {userProfile?.fullName
                    ? userProfile.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()
                    : 'SP'}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.nameContainer}>
            <Text style={styles.partnerName} numberOfLines={1}>
              {userProfile?.fullName || 'Service Professional'}
            </Text>
            <View style={styles.verificationBadge}>
              <Text style={styles.verificationBadgeText}>
                {isWorkerApproved
                  ? '✓ Verified Partner'
                  : isWorkerPending
                    ? 'Verification Pending'
                    : 'Partner'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.topActions}>
          {isWorkerApproved && (
            <TouchableOpacity
              onPress={() => setShowNotifications((v) => !v)}
              style={styles.notifButton}
              testID="worker-notifications-button"
              accessibilityRole="button"
              accessibilityLabel={`Notifications (${unreadNotifications.length} unread)`}
            >
              <Glyph style={styles.notifIcon}>🔔</Glyph>
              {unreadNotifications.length > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadNotifications.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => router.navigate('/(worker)/(tabs)/profile' as never)}
            style={styles.profileNavButton}
            testID="worker-profile-nav-button"
          >
            <Text style={styles.profileNavButtonText}>Profile</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notifications Drawer */}
      {showNotifications && isWorkerApproved && (
        <View style={styles.notificationsBox} testID="worker-notifications-panel">
          <View style={styles.notificationsHeader}>
            <Text style={styles.notificationsTitle}>
              Notifications ({unreadNotifications.length} unread)
            </Text>
            <TouchableOpacity onPress={() => setShowNotifications(false)}>
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
          {notifications.length === 0 ? (
            <Text style={styles.emptyNotifText}>No notifications yet.</Text>
          ) : (
            notifications.slice(0, 5).map((n) => {
              const bookingId =
                typeof n.metadata?.bookingId === 'string' ? n.metadata.bookingId : null;
              return (
                <TouchableOpacity
                  key={n.id}
                  style={[styles.notifItem, !n.isRead && styles.unreadNotifItem]}
                  onPress={() => {
                    if (!n.isRead) {
                      markReadMutation.mutate(n.id);
                    }
                    if (bookingId) {
                      setShowNotifications(false);
                      handleJobPress(bookingId);
                    }
                  }}
                >
                  <Text style={styles.notifItemTitle}>{n.title}</Text>
                  <Text style={styles.notifItemBody}>{n.message}</Text>
                  <Text style={styles.notifItemTime}>
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}

      {/* Main Dashboard Scrollable Content */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        }
      >
        {/* Availability Banner */}
        <WorkerAvailabilityBanner
          status={availabilityStatus}
          message={availabilityMessage}
          onManageSchedulePress={() => router.navigate('/(worker)/(tabs)/availability' as never)}
        />

        {/* If Worker Not Approved, Show Onboarding CTA */}
        {!isWorkerApproved ? (
          <View style={styles.pendingCard}>
            <Text style={styles.pendingTitle}>
              {isWorkerPending ? 'Profile Under Review' : 'Complete Verification'}
            </Text>
            <Text style={styles.pendingDesc}>
              {isWorkerPending
                ? 'Your onboarding documents have been submitted and are being reviewed by the House Boy administration team. Job dispatching will activate once approved.'
                : 'Please complete your worker registration profile and upload government ID documents to start receiving customer service offers.'}
            </Text>
            <HBButton
              title="View Onboarding Status"
              variant="primary"
              onPress={() => router.push('/(worker)/onboarding' as never)}
              style={styles.onboardingBtn}
            />
          </View>
        ) : (
          <>
            {/* Dashboard Summary Cards Grid */}
            <View style={styles.summaryGrid}>
              <View style={styles.summaryRow}>
                <DashboardSummaryCard
                  title="New Offers"
                  count={summary?.counts.newOffers ?? 0}
                  icon="⚡"
                  accentColor="#2563EB"
                  onPress={() => router.navigate('/(worker)/(tabs)/offers' as never)}
                  testID="summary-new-offers"
                />
                <DashboardSummaryCard
                  title="Upcoming Jobs"
                  count={summary?.counts.upcomingJobs ?? 0}
                  icon="📅"
                  accentColor="#059669"
                  onPress={() => router.navigate('/(worker)/(tabs)/jobs?filter=upcoming' as never)}
                  testID="summary-upcoming-jobs"
                />
              </View>
              <View style={styles.summaryRow}>
                <DashboardSummaryCard
                  title="In Progress"
                  count={summary?.counts.inProgressJobs ?? 0}
                  icon="🛠️"
                  accentColor="#D97706"
                  onPress={() => router.navigate('/(worker)/(tabs)/jobs?filter=in_progress' as never)}
                  testID="summary-in-progress"
                />
                <DashboardSummaryCard
                  title="Completed Jobs"
                  count={summary?.counts.completedJobs ?? 0}
                  icon="✅"
                  accentColor="#7C3AED"
                  onPress={() => router.navigate('/(worker)/(tabs)/jobs?filter=completed' as never)}
                  testID="summary-completed"
                />
              </View>
            </View>

            {/* Today's Schedule Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Today&apos;s Schedule</Text>
                <Text style={styles.sectionSubtitle}>
                  {todayBookings.length === 1
                    ? '1 job today'
                    : `${todayBookings.length} jobs today`}
                </Text>
              </View>

              {isTodayLoading ? (
                <View>
                  <LoadingSkeleton height={80} style={{ marginBottom: 10 }} />
                  <LoadingSkeleton height={80} />
                </View>
              ) : todayBookings.length === 0 ? (
                <EmptyState
                  icon="☕"
                  title="No Bookings Today"
                  description="You have no accepted jobs scheduled for today. Check incoming offers to fill your schedule."
                  actionTitle="View Offers"
                  onAction={() => router.navigate('/(worker)/(tabs)/offers' as never)}
                />
              ) : (
                todayBookings.map((job) => (
                  <WorkerJobCard key={job.id} job={job} onPress={handleJobPress} />
                ))
              )}
            </View>

            {/* Upcoming Jobs Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Upcoming Jobs</Text>
                <TouchableOpacity
                  onPress={() => router.navigate('/(worker)/(tabs)/jobs?filter=upcoming' as never)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.viewAllText}>View All ›</Text>
                </TouchableOpacity>
              </View>

              {isUpcomingLoading ? (
                <View>
                  <LoadingSkeleton height={80} style={{ marginBottom: 10 }} />
                  <LoadingSkeleton height={80} />
                </View>
              ) : upcomingBookings.length === 0 ? (
                <EmptyState
                  icon="📅"
                  title="No Upcoming Jobs"
                  description="You have no upcoming jobs in the queue."
                />
              ) : (
                upcomingBookings.map((job) => (
                  <WorkerJobCard key={job.id} job={job} onPress={handleJobPress} />
                ))
              )}
            </View>

            {/* Earnings Summary Card */}
            <EarningsSummaryCard
              message={summary?.earnings.message || 'Earnings not available yet'}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  nameContainer: {
    flex: 1,
  },
  partnerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  verificationBadge: {
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  verificationBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifButton: {
    position: 'relative',
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  notifIcon: {
    fontSize: 18,
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  profileNavButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  profileNavButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  summaryGrid: {
    gap: 10,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
  pendingCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 20,
  },
  pendingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 6,
  },
  pendingDesc: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
    marginBottom: 14,
  },
  onboardingBtn: {
    alignSelf: 'flex-start',
  },
  notificationsBox: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    padding: 14,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  notificationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notificationsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  closeText: {
    fontSize: 12,
    color: colors.primary.DEFAULT,
    fontWeight: '600',
  },
  emptyNotifText: {
    fontSize: 12,
    color: '#64748B',
    paddingVertical: 8,
  },
  notifItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  unreadNotifItem: {
    backgroundColor: '#F8FAFC',
  },
  notifItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  notifItemBody: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  notifItemTime: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
});
