import { formatIstTime } from '../../src/utils/time';
import { geocodeForMap, staticMapUrl } from '../../src/services/geoapify';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingStatus } from '@house-boy/shared';
import { useAuth } from '../../src/hooks/useAuth';
import {
  useAcceptWorkerOfferMutation,
  useCompleteWorkerServiceMutation,
  useRejectWorkerOfferMutation,
  useStartWorkerServiceMutation,
  useUpdateWorkerStatusMutation,
  useWorkerBookingDetailQuery,
} from '../../src/hooks/useWorkerQueries';
import { extractWorkerApiError } from '../../src/services/worker.service';
import {
  BookingHistorySection,
  BookingStatusBadge,
  EmptyState,
  ErrorState,
  HBAlert,
  HBButton,
  HBTextInput,
  LoadingSkeleton,
} from '../../src/components';
import { colors } from '../../src/theme/colors';


function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString();
}

const NEXT_WORKER_ACTION: Partial<
  Record<
    BookingStatus,
    {
      nextStatus: BookingStatus.ACCEPTED | BookingStatus.IN_PROGRESS | BookingStatus.COMPLETED;
      label: string;
      confirmTitle: string;
      confirmMessage: string;
    }
  >
> = {
  [BookingStatus.ASSIGNED]: {
    nextStatus: BookingStatus.ACCEPTED,
    label: 'Accept Booking',
    confirmTitle: 'Accept Assigned Job',
    confirmMessage: 'Confirm that you accept this job and will arrive at the scheduled time.',
  },
  [BookingStatus.ACCEPTED]: {
    nextStatus: BookingStatus.IN_PROGRESS,
    label: 'Start Service',
    confirmTitle: 'Start Service',
    confirmMessage: 'Confirm that you have arrived and are starting this service now.',
  },
  [BookingStatus.IN_PROGRESS]: {
    nextStatus: BookingStatus.COMPLETED,
    label: 'Mark Completed',
    confirmTitle: 'Complete Service',
    confirmMessage: 'Confirm that all service tasks are finished and mark this job Completed.',
  },
};

export default function WorkerBookingDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const bookingId = params.id;
  const { isWorkerApproved } = useAuth();

  const {
    data: booking,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useWorkerBookingDetailQuery(bookingId, isWorkerApproved);

  const statusMutation = useUpdateWorkerStatusMutation();
  const acceptOfferMutation = useAcceptWorkerOfferMutation();
  const rejectOfferMutation = useRejectWorkerOfferMutation();
  const startServiceMutation = useStartWorkerServiceMutation();
  const completeServiceMutation = useCompleteWorkerServiceMutation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const isMutating =
    statusMutation.isPending ||
    acceptOfferMutation.isPending ||
    rejectOfferMutation.isPending ||
    startServiceMutation.isPending ||
    completeServiceMutation.isPending;

  const nextAction = booking ? NEXT_WORKER_ACTION[booking.status] : undefined;

  const executeTransition = async (
    nextStatus: BookingStatus.ACCEPTED | BookingStatus.IN_PROGRESS | BookingStatus.COMPLETED
  ) => {
    if (!booking || isMutating) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      let updated;
      if (nextStatus === BookingStatus.ACCEPTED) {
        updated = await acceptOfferMutation.mutateAsync(booking.id);
      } else if (nextStatus === BookingStatus.IN_PROGRESS) {
        updated = await startServiceMutation.mutateAsync(booking.id);
      } else {
        updated = await completeServiceMutation.mutateAsync(booking.id);
      }
      setActionSuccess(`Booking status updated to ${updated.status.replace('_', ' ')}.`);
    } catch (err) {
      setActionError(extractWorkerApiError(err, 'Could not update booking status.'));
    }
  };

  const handleRejectOffer = async () => {
    if (!booking || isMutating) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setActionError('Please enter a rejection reason (at least 3 characters).');
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    try {
      await rejectOfferMutation.mutateAsync({
        bookingId: booking.id,
        reason: trimmed,
      });
      setShowRejectForm(false);
      setRejectReason('');
      setActionSuccess('Offer rejected. Booking has been returned for reassignment.');
    } catch (err) {
      setActionError(extractWorkerApiError(err, 'Could not reject booking offer.'));
    }
  };

  const handleActionPress = () => {
    if (!nextAction || isMutating) return;
    Alert.alert(nextAction.confirmTitle, nextAction.confirmMessage, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: nextAction.label,
        onPress: () => {
          void executeTransition(nextAction.nextStatus);
        },
      },
    ]);
  };

  // Map preview: look up the address once; no map is shown if the lookup fails or no key is set.
  const [mapUrl, setMapUrl] = useState<string | null>(null);
  const addressText = booking
    ? `${booking.address.addressLine1}, ${booking.address.city}, ${booking.address.state} ${booking.address.postalCode}`
    : null;
  const pin =
    booking?.address.latitude != null && booking.address.longitude != null
      ? { lat: booking.address.latitude, lon: booking.address.longitude }
      : null;
  useEffect(() => {
    if (pin) {
      setMapUrl(staticMapUrl(pin.lat, pin.lon));
      return;
    }
    if (!addressText) return;
    let stale = false;
    geocodeForMap(addressText, booking!.address)
      .then((p) => !stale && setMapUrl(p ? staticMapUrl(p.lat, p.lon) : null))
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [addressText, pin?.lat, pin?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  const openNavigation = () => {
    if (!booking) return;
    if (pin) {
      void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${pin.lat},${pin.lon}`);
      return;
    }
    const query = encodeURIComponent(
      `${booking.address.addressLine1}, ${booking.address.city}, ${booking.address.state} ${booking.address.postalCode}`
    );
    void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          testID="worker-detail-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>Job Details</Text>
          <Text style={styles.headerSubtitle}>
            {booking ? `#${booking.bookingReference}` : 'Assigned booking'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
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
        testID="worker-booking-detail-screen"
      >
        {!isWorkerApproved ? (
          <ErrorState
            title="Access Restricted"
            message="Only approved workers can view assigned booking details."
            onRetry={() => router.replace('/(worker)/(tabs)')}
            testID="worker-detail-unauthorized"
          />
        ) : !bookingId ? (
          <EmptyState
            icon="📋"
            title="No Booking Selected"
            description="Select an assigned booking from your dashboard."
            actionTitle="Back to Jobs"
            onAction={() => router.replace('/(worker)/(tabs)')}
          />
        ) : isLoading ? (
          <LoadingSkeleton height={220} testID="worker-detail-loading" />
        ) : isError || !booking ? (
          <ErrorState
            title="Could not load job details"
            message={extractWorkerApiError(error, 'We could not load this booking.')}
            onRetry={() => refetch()}
            testID="worker-detail-error"
          />
        ) : (
          <View>
            {actionSuccess ? (
              <HBAlert type="success" message={actionSuccess} style={styles.alertBox} />
            ) : null}
            {actionError ? (
              <HBAlert type="error" message={actionError} style={styles.alertBox} />
            ) : null}

            {/* Summary Card */}
            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.refText}>#{booking.bookingReference}</Text>
                <BookingStatusBadge status={booking.status} testID="worker-detail-status" />
              </View>
              <Text style={styles.serviceTitle}>{booking.serviceName}</Text>
              {booking.categoryName ? (
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>{booking.categoryName}</Text>
                </View>
              ) : null}
              {booking.serviceDescription ? (
                <Text style={styles.serviceDescriptionText}>{booking.serviceDescription}</Text>
              ) : null}
              <Text style={styles.metaText}>
                {booking.scheduledDate} • {formatIstTime(booking.scheduledStartTime)} –{' '}
                {formatIstTime(booking.scheduledEndTime)} ({booking.estimatedDurationMinutes} mins)
              </Text>
            </View>

            {/* Service Execution Card */}
            <View style={styles.card} testID="worker-execution-card">
              <Text style={styles.sectionTitle}>Service Execution</Text>
              <Text style={styles.metaText} testID="worker-execution-start-time">
                Started:{' '}
                {booking.actualStartTime
                  ? formatDateTime(booking.actualStartTime)
                  : 'Not started yet'}
              </Text>
              <Text style={styles.metaText} testID="worker-execution-end-time">
                Completed:{' '}
                {booking.actualEndTime
                  ? formatDateTime(booking.actualEndTime)
                  : booking.status === BookingStatus.IN_PROGRESS
                    ? 'In progress'
                    : 'Not completed yet'}
              </Text>
            </View>

            {/* Customer & Address Card */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Customer & Service Location</Text>
              <Text style={styles.boldSub}>
                {booking.address.recipientName} ({booking.address.label})
              </Text>
              <Text style={styles.metaText}>Phone: {booking.address.recipientPhone}</Text>
              <Text style={styles.metaText}>
                {booking.address.addressLine1}
                {booking.address.addressLine2 ? `, ${booking.address.addressLine2}` : ''}
                {booking.address.landmark ? ` (Near ${booking.address.landmark})` : ''}
              </Text>
              <Text style={styles.metaText}>
                {booking.address.city}, {booking.address.state} - {booking.address.postalCode}
              </Text>
              {mapUrl ? (
                <TouchableOpacity onPress={openNavigation} activeOpacity={0.85} testID="job-map-preview">
                  <Image source={{ uri: mapUrl }} style={{ height: 140, borderRadius: 8, marginTop: 8 }} resizeMode="cover" />
                  <Text style={[styles.metaText, { marginBottom: 8 }]}>{pin ? 'Customer-confirmed pin. Tap to open in Maps.' : 'Approximate area. Tap to open in Maps.'}</Text>
                </TouchableOpacity>
              ) : null}
              <View style={styles.navActions}>
                <TouchableOpacity
                  style={styles.linkButton}
                  onPress={() => Linking.openURL(`tel:${booking.address.recipientPhone}`)}
                >
                  <Text style={styles.linkButtonText}>Call Customer</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.linkButton} onPress={openNavigation}>
                  <Text style={styles.linkButtonText}>Open Maps</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Instructions */}
            {booking.customerInstructions ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Customer Instructions</Text>
                <Text style={styles.metaText}>{booking.customerInstructions}</Text>
              </View>
            ) : null}

            {/* Assignment Details */}
            {booking.assignedWorker ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Assignment Details</Text>
                <Text style={styles.metaText}>
                  Assigned Professional: {booking.assignedWorker.fullName}
                </Text>
                <Text style={styles.metaText}>
                  Assignment Status: {booking.assignedWorker.assignmentStatus}
                </Text>
              </View>
            ) : null}

            {/* Read-Only Pricing */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Order Summary (Read-Only)</Text>
              <View style={styles.priceRow}>
                <Text style={styles.metaText}>Total Order Amount</Text>
                <Text style={styles.totalValue}>
                  {booking.currency === 'INR' ? '₹' : `${booking.currency} `}
                  {booking.pricing.totalAmount.toFixed(2)}
                </Text>
              </View>
            </View>

            <BookingHistorySection
              history={booking.statusHistory ?? []}
              testID="worker-booking-history"
            />

            {/* Action Buttons */}
            {nextAction ? (
              <View style={styles.actionContainer}>
                <HBButton
                  title={nextAction.label}
                  variant="primary"
                  size="lg"
                  loading={
                    statusMutation.isPending ||
                    acceptOfferMutation.isPending ||
                    startServiceMutation.isPending ||
                    completeServiceMutation.isPending
                  }
                  disabled={isMutating}
                  onPress={handleActionPress}
                  testID="worker-status-action-button"
                />

                {booking.status === BookingStatus.ASSIGNED ? (
                  !showRejectForm ? (
                    <HBButton
                      title="Reject Offer"
                      variant="outline"
                      size="md"
                      disabled={isMutating}
                      onPress={() => setShowRejectForm(true)}
                      style={{ marginTop: 10 }}
                      testID="worker-reject-offer-button"
                    />
                  ) : (
                    <View style={[styles.card, { marginTop: 12 }]} testID="worker-reject-form">
                      <Text style={styles.sectionTitle}>Reject Booking Offer</Text>
                      <HBTextInput
                        label="Rejection Reason"
                        value={rejectReason}
                        onChangeText={setRejectReason}
                        placeholder="Schedule conflict or unavailable..."
                        testID="worker-reject-reason-input"
                      />
                      <HBButton
                        title="Confirm Rejection"
                        variant="primary"
                        size="md"
                        loading={rejectOfferMutation.isPending}
                        disabled={isMutating}
                        onPress={() => void handleRejectOffer()}
                        testID="worker-confirm-reject-button"
                      />
                      <HBButton
                        title="Cancel"
                        variant="outline"
                        size="sm"
                        disabled={isMutating}
                        onPress={() => {
                          setShowRejectForm(false);
                          setRejectReason('');
                        }}
                        style={{ marginTop: 8 }}
                      />
                    </View>
                  )
                ) : null}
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  backIcon: {
    fontSize: 20,
    color: colors.charcoal.DEFAULT,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.text.secondary,
  },
  container: {
    padding: 16,
    paddingBottom: 36,
  },
  alertBox: {
    marginBottom: 12,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  refText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary.DEFAULT,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 6,
  },
  categoryBadgeText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  serviceDescriptionText: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 6,
    lineHeight: 16,
  },
  statusBadge: {
    backgroundColor: colors.primary[50],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary.DEFAULT,
    textTransform: 'capitalize',
  },
  serviceTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 6,
  },
  boldSub: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.charcoal.DEFAULT,
    marginBottom: 2,
  },
  metaText: {
    fontSize: 13,
    color: colors.text.secondary,
    marginBottom: 3,
  },
  navActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  linkButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary[50],
  },
  linkButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary.DEFAULT,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary.DEFAULT,
  },
  actionContainer: {
    marginTop: 8,
  },
});
