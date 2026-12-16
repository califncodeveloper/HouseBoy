import { formatIstTime } from '../../src/utils/time';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookingStatus } from '@house-boy/shared';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import {
  BookingDatePicker,
  BookingHistorySection,
  BookingStatusBadge,
  BookingTimeline,
  BookingTimeSlotSelector,
  EmptyState,
  ErrorState,
  HBAlert,
  HBButton,
  HBTextInput,
  LoadingSkeleton,
} from '../../src/components';
import {
  useAvailableDatesQuery,
  useAvailableSlotsQuery,
  useBookingDetailQuery,
  useCancelBookingMutation,
  useProcessDemoPaymentMutation,
  usePaymentConfigQuery,
  useRescheduleBookingMutation,
  useSubmitReviewMutation,
} from '../../src/hooks/useCustomerQueries';
import { useOnlinePayment } from '../../src/hooks/useOnlinePayment';
import { extractApiErrorMessage } from '../../src/services/booking.service';
import type { SimulatedPaymentOutcome } from '../../src/types/customer.types';

function formatTime(iso: string): string {
  if (!iso) return '';
  return formatIstTime(iso);
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString();
}

export default function BookingDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const bookingId = params.id;

  const {
    data: booking,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useBookingDetailQuery(bookingId);

  // Cancellation state
  const cancelMutation = useCancelBookingMutation();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Reschedule state
  const rescheduleMutation = useRescheduleBookingMutation();
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [selectedRescheduleDate, setSelectedRescheduleDate] = useState<string | null>(null);
  const [selectedRescheduleSlot, setSelectedRescheduleSlot] = useState<string | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Payment state: real checkout when the server runs Razorpay, otherwise the demo simulator
  const { data: paymentConfig } = usePaymentConfigQuery();
  const isRealPayment = paymentConfig?.isDemo === false;
  const onlinePayment = useOnlinePayment();
  const processDemoPaymentMutation = useProcessDemoPaymentMutation();
  const [demoOutcome, setDemoOutcome] = useState<SimulatedPaymentOutcome>('success');
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  // Review & Rating state
  const submitReviewMutation = useSubmitReviewMutation();
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const handleSubmitReview = async () => {
    if (!booking) return;
    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError('Please select a rating between 1 and 5 stars.');
      return;
    }
    setReviewError(null);
    try {
      await submitReviewMutation.mutateAsync({
        bookingId: booking.id,
        rating: reviewRating,
        comment: reviewComment.trim() || undefined,
      });
      setShowReviewModal(false);
      setReviewComment('');
      Alert.alert('Review Submitted', 'Thank you! Your feedback has been recorded.');
      void refetch();
    } catch (err) {
      setReviewError(extractApiErrorMessage(err, 'Failed to submit review. Please try again.'));
    }
  };

  const handlePayOnline = async () => {
    if (!booking) return;
    setPayError(null);
    setPaySuccess(null);
    const outcome = await onlinePayment.pay(booking.id, booking.serviceName);
    if (outcome.status === 'paid') {
      setPaySuccess('Payment successful! Your booking is confirmed.');
      void refetch();
    } else if (outcome.status === 'failed') {
      setPayError(outcome.message);
    }
  };

  const handlePayDemo = async () => {
    if (!booking) return;
    setPayError(null);
    setPaySuccess(null);
    try {
      const idempotencyKey = `demo_pay_detail_${booking.id}_${Date.now()}`;
      const res = await processDemoPaymentMutation.mutateAsync({
        bookingId: booking.id,
        simulatedOutcome: demoOutcome,
        idempotencyKey,
      });

      if (res.success && res.paymentStatus === 'paid') {
        setPaySuccess('Demo payment successful! Booking is confirmed.');
        void refetch();
      } else if (res.paymentStatus === 'processing' || demoOutcome === 'pending') {
        setPayError('Demo payment is pending. Booking remains unconfirmed.');
      } else {
        setPayError(res.errorDescription || 'Demo payment declined. You can retry safely.');
      }
    } catch (err) {
      setPayError(extractApiErrorMessage(err, 'Failed to process demo payment.'));
    }
  };

  // Queries for rescheduling slots
  const {
    data: datesData,
    isLoading: isLoadingDates,
    isError: isDatesError,
    refetch: refetchDates,
  } = useAvailableDatesQuery(
    showRescheduleModal ? booking?.serviceId : undefined,
    14
  );

  const {
    data: slotsData,
    isLoading: isLoadingSlots,
    isError: isSlotsError,
    refetch: refetchSlots,
  } = useAvailableSlotsQuery(
    showRescheduleModal ? booking?.serviceId : undefined,
    selectedRescheduleDate ?? undefined
  );

  const handleConfirmCancel = async () => {
    if (!booking) return;
    setCancelError(null);
    try {
      await cancelMutation.mutateAsync({
        bookingId: booking.id,
        reason: cancelReason.trim() || undefined,
      });
      setShowCancelModal(false);
      setCancelReason('');
      Alert.alert('Booking Cancelled', 'Your booking has been cancelled successfully.');
    } catch (err) {
      setCancelError(extractApiErrorMessage(err, 'Could not cancel booking. Please try again.'));
    }
  };

  const handleOpenReschedule = () => {
    setRescheduleError(null);
    setSelectedRescheduleDate(null);
    setSelectedRescheduleSlot(null);
    setRescheduleReason('');
    setShowRescheduleModal(true);
  };

  const handleConfirmReschedule = async () => {
    if (!booking || !selectedRescheduleDate || !selectedRescheduleSlot) return;
    setRescheduleError(null);
    try {
      await rescheduleMutation.mutateAsync({
        bookingId: booking.id,
        payload: {
          scheduledDate: selectedRescheduleDate,
          scheduledTimeSlot: selectedRescheduleSlot,
          reason: rescheduleReason.trim() || undefined,
        },
      });
      setShowRescheduleModal(false);
      Alert.alert(
        'Booking Rescheduled',
        `Your booking has been rescheduled to ${selectedRescheduleDate} at ${selectedRescheduleSlot}.`
      );
    } catch (err) {
      setRescheduleError(extractApiErrorMessage(err, 'Could not reschedule booking. Please try again.'));
    }
  };

  const handleRebook = () => {
    if (!booking) return;
    router.push({
      pathname: '/(customer)/book' as never,
      params: {
        serviceId: booking.serviceSlug || booking.serviceId,
      },
    } as never);
  };

  const handleBookingSupport = () => {
    if (!booking) return;
    Alert.alert(
      `Support for #${booking.bookingReference}`,
      `Our care team is ready to assist you regarding your ${booking.serviceName} booking.\n\nBooking ID: ${booking.bookingReference}\nDate: ${booking.scheduledDate}\n\nEmail: support@houseboy.app\nPhone: 1800-HB-CARE (Mon-Sat 8AM-8PM IST)`,
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Visit Help Center',
          onPress: () => router.push('/(customer)/(tabs)/help'),
        },
      ]
    );
  };

  const isCompleted = booking?.status === BookingStatus.COMPLETED;
  const isCancellable = Boolean(booking?.canCancel);
  const isReschedulable = Boolean(booking?.canReschedule ?? booking?.canCancel);

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(customer)/(tabs)/bookings'))}
          style={styles.backButton}
          testID="booking-detail-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>Booking Details</Text>
          <Text style={styles.headerSubtitle}>
            {booking ? `#${booking.bookingReference}` : 'Appointment information'}
          </Text>
        </View>
        {booking ? (
          <TouchableOpacity
            onPress={handleBookingSupport}
            style={styles.supportHeaderButton}
            testID="booking-detail-support-header-btn"
          >
            <Text style={styles.supportHeaderText}>Help</Text>
          </TouchableOpacity>
        ) : null}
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
        testID="booking-detail-screen"
      >
        {!bookingId ? (
          <EmptyState
            icon="📋"
            title="No Booking Selected"
            description="Select a booking from your history to view its details."
            actionTitle="View Bookings"
            onAction={() => router.replace('/(customer)/(tabs)/bookings')}
          />
        ) : isLoading ? (
          <LoadingSkeleton height={220} testID="booking-detail-loading" />
        ) : isError || !booking ? (
          <ErrorState
            title="Could not load booking"
            message="We encountered an error retrieving this booking."
            onRetry={() => refetch()}
            testID="booking-detail-error"
          />
        ) : (
          <View>
            {/* Real payment (Razorpay) for a pending booking */}
            {isRealPayment && (booking.status === 'pending' || booking.status === BookingStatus.PENDING) ? (
              <View style={styles.demoPaymentCard} testID="booking-detail-payment-card">
                <Text style={styles.demoPaymentTitle}>Complete your payment</Text>
                <Text style={styles.demoPaymentDesc}>
                  Your booking is held until payment is received. Pay securely with UPI, card or net banking.
                </Text>
                {payError ? <HBAlert type="error" message={payError} style={styles.alertGap} /> : null}
                {paySuccess ? <HBAlert type="success" message={paySuccess} style={styles.alertGap} /> : null}
                <HBButton
                  title={`Pay ${booking.currency === 'INR' ? '₹' : `${booking.currency} `}${booking.pricing.totalAmount.toFixed(2)}`}
                  variant="primary"
                  size="md"
                  loading={onlinePayment.isVerifying}
                  onPress={handlePayOnline}
                  testID="booking-detail-pay-btn"
                />
              </View>
            ) : null}

            {/* Demo Payment Card (if booking is pending) */}
            {!isRealPayment && (booking.status === 'pending' || booking.status === BookingStatus.PENDING) ? (
              <View style={styles.demoPaymentCard} testID="booking-detail-demo-payment-card">
                <View style={styles.demoPaymentHeaderRow}>
                  <View style={styles.demoPill}>
                    <Text style={styles.demoPillText}>DEMO PAYMENT</Text>
                  </View>
                  <Text style={styles.demoPaymentTitle}>Action: Complete Demo Payment</Text>
                </View>
                <Text style={styles.demoPaymentDesc}>
                  This booking is awaiting simulated payment confirmation. Select a simulation outcome and click Pay Demo Amount to confirm.
                </Text>

                {payError ? (
                  <HBAlert type="error" message={payError} style={styles.alertGap} />
                ) : null}
                {paySuccess ? (
                  <HBAlert type="success" message={paySuccess} style={styles.alertGap} />
                ) : null}

                <View style={styles.outcomeSelectorRow}>
                  <TouchableOpacity
                    style={[styles.miniChip, demoOutcome === 'success' && styles.miniChipActive]}
                    onPress={() => setDemoOutcome('success')}
                  >
                    <Text style={demoOutcome === 'success' ? styles.miniChipTextActive : styles.miniChipText}>
                      ✓ Success
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.miniChip, demoOutcome === 'failure' && styles.miniChipActiveFailure]}
                    onPress={() => setDemoOutcome('failure')}
                  >
                    <Text style={demoOutcome === 'failure' ? styles.miniChipTextActive : styles.miniChipText}>
                      ✕ Failure
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.miniChip, demoOutcome === 'pending' && styles.miniChipActivePending]}
                    onPress={() => setDemoOutcome('pending')}
                  >
                    <Text style={demoOutcome === 'pending' ? styles.miniChipTextActive : styles.miniChipText}>
                      Pending
                    </Text>
                  </TouchableOpacity>
                </View>

                <HBButton
                  title={`Pay Demo Amount (${booking.currency === 'INR' ? '₹' : `${booking.currency} `}${booking.pricing.totalAmount.toFixed(2)})`}
                  variant="primary"
                  size="md"
                  loading={processDemoPaymentMutation.isPending}
                  onPress={handlePayDemo}
                  testID="booking-detail-pay-demo-btn"
                />
              </View>
            ) : null}

            {/* Booking Information */}
            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.refText}>#{booking.bookingReference}</Text>
                <BookingStatusBadge status={booking.status} testID="booking-detail-status" />
              </View>
              <BookingTimeline status={booking.status} />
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
                {booking.scheduledDate} • {formatTime(booking.scheduledStartTime)}
                {booking.scheduledEndTime ? ` - ${formatTime(booking.scheduledEndTime)}` : ''}
              </Text>
              {booking.estimatedDurationMinutes ? (
                <Text style={styles.metaText}>
                  Estimated Duration: {booking.estimatedDurationMinutes} minutes
                </Text>
              ) : null}
              {booking.createdAt ? (
                <Text style={styles.metaText}>
                  Created: {formatDateTime(booking.createdAt)}
                </Text>
              ) : null}
            </View>

            {/* Service Progress */}
            <View style={styles.card} testID="customer-service-progress-card">
              <Text style={styles.sectionTitle}>Service Progress</Text>
              <Text style={styles.metaText} testID="customer-service-start-status">
                Service Start:{' '}
                {booking.actualStartTime
                  ? `Started at ${formatDateTime(booking.actualStartTime)}`
                  : 'Not started yet'}
              </Text>
              <Text style={styles.metaText} testID="customer-service-completion-status">
                Service Completion:{' '}
                {booking.actualEndTime
                  ? `Completed at ${formatDateTime(booking.actualEndTime)}`
                  : booking.status === BookingStatus.IN_PROGRESS
                    ? 'Service in progress'
                    : booking.status === BookingStatus.CANCELLED
                      ? 'Cancelled'
                      : 'Pending completion'}
              </Text>
            </View>

            {/* Completion Summary */}
            {isCompleted ? (
              <View style={styles.card} testID="customer-completion-summary-card">
                <View style={styles.topRow}>
                  <Text style={styles.sectionTitle}>Completion Summary</Text>
                  <View style={styles.workerCompletedBadge}>
                    <Text style={styles.workerCompletedBadgeText}>Completed by Worker</Text>
                  </View>
                </View>
                <Text style={styles.metaText} testID="customer-completed-at-text">
                  Completed Date & Time:{' '}
                  {booking.actualEndTime
                    ? formatDateTime(booking.actualEndTime)
                    : 'Recorded'}
                </Text>
                <View style={styles.ackNoticeBox} testID="customer-acknowledgement-notice">
                  <Text style={styles.boldSub}>Customer Acknowledgement</Text>
                  <Text style={styles.metaText}>
                    Worker completion is recorded. Customer completion acknowledgement is pending
                    backend schema approval and will be enabled once approved.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Service Address (Immutable Snapshot) */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Service Address</Text>
              <Text style={styles.boldSub}>
                {booking.address.label} — {booking.address.recipientName}
              </Text>
              <Text style={styles.metaText}>
                {booking.address.addressLine1}
                {booking.address.addressLine2 ? `, ${booking.address.addressLine2}` : ''}
              </Text>
              <Text style={styles.metaText}>
                {booking.address.city}, {booking.address.state} - {booking.address.postalCode}
              </Text>
              <Text style={styles.metaText}>Phone: {booking.address.recipientPhone}</Text>
            </View>

            {/* Worker Information */}
            {booking.assignedWorker ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Assigned Professional</Text>
                <View style={styles.workerProfileHeader}>
                  <View style={styles.workerAvatar}>
                    <Text style={styles.workerAvatarText}>
                      {booking.assignedWorker.fullName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.boldSub}>{booking.assignedWorker.fullName}</Text>
                    <Text style={styles.metaText}>
                      Rating:{' '}
                      {booking.assignedWorker.averageRating > 0
                        ? `${booking.assignedWorker.averageRating.toFixed(1)} ★`
                        : 'No reviews yet'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.metaText}>
                  Assignment Status: {booking.assignedWorker.assignmentStatus}
                </Text>
              </View>
            ) : (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Assigned Professional</Text>
                <Text style={styles.metaText}>
                  Worker assignment in progress. You will receive an alert as soon as a qualified professional is dispatched.
                </Text>
              </View>
            )}

            {/* Customer Review Section (Stage 9.2) */}
            {isCompleted && booking.assignedWorker ? (
              booking.review ? (
                <View style={styles.card} testID="customer-submitted-review-card">
                  <View style={styles.topRow}>
                    <Text style={styles.sectionTitle}>Your Review & Rating</Text>
                    <View style={styles.reviewSubmittedBadge}>
                      <Text style={styles.reviewSubmittedBadgeText}>✓ Submitted</Text>
                    </View>
                  </View>
                  <View style={styles.reviewStarsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Text
                        key={star}
                        style={
                          star <= booking.review!.rating
                            ? styles.starFilled
                            : styles.starEmpty
                        }
                      >
                        ★
                      </Text>
                    ))}
                    <Text style={styles.reviewRatingNumber}>
                      {booking.review.rating}.0 / 5.0
                    </Text>
                  </View>
                  {booking.review.comment ? (
                    <Text style={styles.reviewCommentText}>
                      &ldquo;{booking.review.comment}&rdquo;
                    </Text>
                  ) : null}
                  <Text style={styles.reviewDateText}>
                    Reviewed on {formatDateTime(booking.review.createdAt)}
                  </Text>
                </View>
              ) : (
                <View style={styles.card} testID="customer-leave-review-card">
                  <View style={styles.topRow}>
                    <Text style={styles.sectionTitle}>Rate Your Professional</Text>
                    <View style={styles.workerCompletedBadge}>
                      <Text style={styles.workerCompletedBadgeText}>Review Pending</Text>
                    </View>
                  </View>
                  <Text style={styles.metaText}>
                    How was your experience with {booking.assignedWorker.fullName}? Share your feedback to help improve service quality.
                  </Text>
                  <HBButton
                    title="★ Write a Review"
                    variant="primary"
                    size="md"
                    onPress={() => {
                      setReviewError(null);
                      setReviewRating(5);
                      setReviewComment('');
                      setShowReviewModal(true);
                    }}
                    style={{ marginTop: 12 }}
                    testID="booking-open-review-modal-btn"
                  />
                </View>
              )
            ) : null}

            {/* Pricing Summary */}
            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.sectionTitle}>Pricing Summary</Text>
                <View
                  style={
                    booking.status === 'pending' || booking.status === BookingStatus.PENDING
                      ? styles.paymentPendingBadge
                      : styles.paymentPaidBadge
                  }
                >
                  <Text
                    style={
                      booking.status === 'pending' || booking.status === BookingStatus.PENDING
                        ? styles.paymentPendingBadgeText
                        : styles.paymentPaidBadgeText
                    }
                  >
                    {booking.status === 'pending' || booking.status === BookingStatus.PENDING
                      ? 'Payment Pending'
                      : '✓ Demo Paid'}
                  </Text>
                </View>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.metaText}>Base Demo Price ({booking.pricing.pricingModel})</Text>
                <Text style={styles.priceVal}>
                  {booking.currency === 'INR' ? '₹' : `${booking.currency} `}
                  {booking.pricing.basePrice.toFixed(2)}
                </Text>
              </View>
              <View style={styles.priceRow}>
                <Text style={styles.metaText}>Tax</Text>
                <Text style={styles.priceVal}>
                  {booking.currency === 'INR' ? '₹' : `${booking.currency} `}
                  {booking.pricing.taxAmount.toFixed(2)}
                </Text>
              </View>
              <View style={[styles.priceRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total Demo Amount</Text>
                <Text style={styles.totalValue}>
                  {booking.currency === 'INR' ? '₹' : `${booking.currency} `}
                  {booking.pricing.totalAmount.toFixed(2)}
                </Text>
              </View>
            </View>

            {/* Instructions */}
            {booking.customerInstructions ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Your Instructions</Text>
                <Text style={styles.metaText}>{booking.customerInstructions}</Text>
              </View>
            ) : null}

            {/* Cancellation Reason */}
            {booking.cancellationReason ? (
              <View style={[styles.card, styles.cancelReasonCard]}>
                <Text style={styles.cancelReasonTitle}>Cancellation Reason</Text>
                <Text style={styles.cancelReasonText}>{booking.cancellationReason}</Text>
                {booking.cancelledAt ? (
                  <Text style={styles.cancelTimestamp}>
                    Cancelled at: {formatDateTime(booking.cancelledAt)}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Booking Status Timeline */}
            <BookingHistorySection history={booking.statusHistory ?? []} />

            {/* Actions Card: Reschedule, Rebook, Cancel, Support */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Booking Actions</Text>

              {/* Rebook previous service */}
              {isCompleted ? (
                <HBButton
                  title="Rebook This Service"
                  variant="primary"
                  size="md"
                  onPress={handleRebook}
                  style={styles.actionBtnGap}
                  testID="booking-rebook-button"
                />
              ) : null}

              {/* Rate & Review button */}
              {isCompleted && booking.assignedWorker && !booking.review ? (
                <HBButton
                  title="★ Rate & Review Professional"
                  variant="outline"
                  size="md"
                  onPress={() => {
                    setReviewError(null);
                    setReviewRating(5);
                    setReviewComment('');
                    setShowReviewModal(true);
                  }}
                  style={styles.actionBtnGap}
                  testID="booking-actions-review-button"
                />
              ) : null}

              {/* Reschedule */}
              {isReschedulable ? (
                <HBButton
                  title="Reschedule Booking"
                  variant="outline"
                  size="md"
                  onPress={handleOpenReschedule}
                  style={styles.actionBtnGap}
                  testID="booking-reschedule-button"
                />
              ) : null}

              {/* Cancel Booking */}
              {isCancellable ? (
                <HBButton
                  title="✕ Cancel Booking"
                  variant="outline"
                  size="md"
                  onPress={() => {
                    setCancelError(null);
                    setCancelReason('');
                    setShowCancelModal(true);
                  }}
                  style={styles.cancelBtn}
                  testID="booking-cancel-button"
                />
              ) : null}

              {/* Booking-specific Support */}
              <HBButton
                title="Get Help with Booking"
                variant="outline"
                size="md"
                onPress={handleBookingSupport}
                testID="booking-support-button"
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Cancellation Confirmation Modal */}
      <Modal
        visible={showCancelModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCancelModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent} testID="booking-cancel-modal">
            <Text style={styles.modalTitle}>Cancel Booking</Text>
            <Text style={styles.modalSubtitle}>
              Are you sure you want to cancel booking #{booking?.bookingReference}?
            </Text>

            {cancelError ? (
              <HBAlert type="error" message={cancelError} style={styles.alertGap} />
            ) : null}

            <HBTextInput
              label="Cancellation Reason (Optional)"
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="e.g. Schedule conflict, plan changed..."
              testID="booking-cancel-reason-input"
            />

            <View style={styles.modalBtnRow}>
              <HBButton
                title="Keep Booking"
                variant="outline"
                size="md"
                onPress={() => setShowCancelModal(false)}
                style={styles.modalBtnHalf}
                testID="booking-cancel-keep-button"
              />
              <HBButton
                title="Confirm Cancel"
                variant="primary"
                size="md"
                loading={cancelMutation.isPending}
                onPress={handleConfirmCancel}
                style={styles.modalBtnHalf}
                testID="booking-confirm-cancel-button"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Rescheduling Modal */}
      <Modal
        visible={showRescheduleModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRescheduleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalScrollContent} testID="booking-reschedule-modal">
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Reschedule Booking</Text>
              <Text style={styles.modalSubtitle}>
                Select a new available date and time slot for #{booking?.bookingReference}.
              </Text>

              {rescheduleError ? (
                <HBAlert type="error" message={rescheduleError} style={styles.alertGap} />
              ) : null}

              {/* Date Picker */}
              <BookingDatePicker
                dates={datesData?.dates ?? []}
                selectedDate={selectedRescheduleDate}
                onSelectDate={(date) => {
                  setSelectedRescheduleDate(date);
                  setSelectedRescheduleSlot(null);
                }}
                isLoading={isLoadingDates}
                isError={isDatesError}
                onRetry={refetchDates}
                testID="reschedule-date-picker"
              />

              {/* Slot Selector */}
              {selectedRescheduleDate ? (
                <BookingTimeSlotSelector
                  slotsData={slotsData}
                  selectedTimeSlot={selectedRescheduleSlot}
                  onSelectTimeSlot={setSelectedRescheduleSlot}
                  isLoading={isLoadingSlots}
                  isError={isSlotsError}
                  onRetry={refetchSlots}
                  testID="reschedule-slot-selector"
                />
              ) : null}

              <HBTextInput
                label="Reason for Rescheduling (Optional)"
                value={rescheduleReason}
                onChangeText={setRescheduleReason}
                placeholder="e.g. Need service earlier/later..."
                testID="reschedule-reason-input"
              />

              <View style={styles.modalBtnRow}>
                <HBButton
                  title="Close"
                  variant="outline"
                  size="md"
                  onPress={() => setShowRescheduleModal(false)}
                  style={styles.modalBtnHalf}
                  testID="reschedule-cancel-button"
                />
                <HBButton
                  title="Confirm Reschedule"
                  variant="primary"
                  size="md"
                  disabled={!selectedRescheduleDate || !selectedRescheduleSlot}
                  loading={rescheduleMutation.isPending}
                  onPress={handleConfirmReschedule}
                  style={styles.modalBtnHalf}
                  testID="reschedule-confirm-button"
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Customer Review Modal (Stage 9.2) */}
      <Modal
        visible={showReviewModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submitReviewMutation.isPending) {
            setShowReviewModal(false);
          }
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent} testID="customer-review-modal">
            <Text style={styles.modalTitle}>Rate Your Professional</Text>
            <Text style={styles.modalSubtitle}>
              {booking?.assignedWorker?.fullName} • {booking?.serviceName}
            </Text>

            {reviewError ? (
              <HBAlert
                type="error"
                message={reviewError}
                style={styles.alertGap}
                testID="review-error-alert"
              />
            ) : null}

            {/* Interactive Star Selector */}
            <View style={styles.starSelectorContainer}>
              <Text style={styles.starSelectorLabel}>Select Star Rating</Text>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setReviewRating(star)}
                    disabled={submitReviewMutation.isPending}
                    style={styles.starTouchTarget}
                    testID={`star-rating-${star}`}
                  >
                    <Text
                      style={
                        star <= reviewRating
                          ? styles.starInteractiveFilled
                          : styles.starInteractiveEmpty
                      }
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.ratingDescriptor}>
                {reviewRating === 5
                  ? '5.0 — Excellent service'
                  : reviewRating === 4
                    ? '4.0 — Very good experience'
                    : reviewRating === 3
                      ? '3.0 — Average'
                      : reviewRating === 2
                        ? '2.0 — Below expectations'
                        : '1.0 — Poor service'}
              </Text>
            </View>

            {/* Written Review Feedback */}
            <HBTextInput
              label="Written Review (Optional)"
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share details of your experience, quality of work, punctuality..."
              multiline
              numberOfLines={3}
              maxLength={1000}
              editable={!submitReviewMutation.isPending}
              testID="review-comment-input"
            />
            <Text style={styles.charCountText}>
              {reviewComment.length} / 1000 characters
            </Text>

            {/* Modal Actions */}
            <View style={styles.modalBtnRow}>
              <HBButton
                title="Cancel"
                variant="outline"
                size="md"
                disabled={submitReviewMutation.isPending}
                onPress={() => setShowReviewModal(false)}
                style={styles.halfBtn}
                testID="cancel-review-btn"
              />
              <HBButton
                title="Submit Review"
                variant="primary"
                size="md"
                loading={submitReviewMutation.isPending}
                disabled={submitReviewMutation.isPending || reviewRating < 1}
                onPress={handleSubmitReview}
                style={styles.halfBtn}
                testID="submit-review-btn"
              />
            </View>
          </View>
        </View>
      </Modal>
      {onlinePayment.checkoutElement}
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
  supportHeaderButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.primary[50],
  },
  supportHeaderText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  refText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
    fontWeight: typography.weights.semibold,
  },
  serviceTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 4,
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
  serviceDescriptionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  boldSub: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  metaText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  priceVal: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    marginTop: 4,
  },
  totalLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  totalValue: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  alertGap: {
    marginBottom: 10,
  },
  actionBtnGap: {
    marginBottom: 10,
  },
  cancelBtn: {
    marginBottom: 10,
    borderColor: '#FCA5A5',
  },
  workerProfileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  workerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
  },
  workerAvatarText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  cancelReasonCard: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
  cancelReasonTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: '#991B1B',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  cancelReasonText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#7F1D1D',
    lineHeight: 18,
  },
  cancelTimestamp: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: '#991B1B',
    marginTop: 4,
  },
  workerCompletedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  workerCompletedBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#166534',
    textTransform: 'uppercase',
  },
  ackNoticeBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  modalScrollContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '88%',
    paddingBottom: 36,
  },
  modalTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 16,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  modalBtnHalf: {
    flex: 1,
  },
  demoPaymentCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  demoPaymentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  demoPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  demoPillText: {
    color: '#FFFFFF',
    fontFamily: typography.fonts.heading,
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  demoPaymentTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: '#92400E',
  },
  demoPaymentDesc: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#78350F',
    lineHeight: 18,
    marginBottom: 12,
  },
  outcomeSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  miniChip: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  miniChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  miniChipActiveFailure: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
  },
  miniChipActivePending: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  miniChipText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
  },
  miniChipTextActive: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  paymentPendingBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  paymentPendingBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#B45309',
  },
  paymentPaidBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  paymentPaidBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#065F46',
  },
  reviewSubmittedBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reviewSubmittedBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#047857',
  },
  reviewStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 6,
    gap: 4,
  },
  starFilled: {
    fontSize: 18,
    color: '#F59E0B',
  },
  starEmpty: {
    fontSize: 18,
    color: '#D1D5DB',
  },
  reviewRatingNumber: {
    fontFamily: typography.fonts.body,
    fontSize: 13,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginLeft: 6,
  },
  reviewCommentText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
    fontStyle: 'italic',
    marginVertical: 4,
  },
  reviewDateText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 4,
  },
  starSelectorContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  starSelectorLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text.primary,
    marginBottom: 8,
  },
  starRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  starTouchTarget: {
    padding: 6,
  },
  starInteractiveFilled: {
    fontSize: 34,
    color: '#F59E0B',
  },
  starInteractiveEmpty: {
    fontSize: 34,
    color: '#E2E8F0',
  },
  ratingDescriptor: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginTop: 8,
  },
  charCountText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    textAlign: 'right',
    marginTop: -8,
    marginBottom: 12,
  },
  halfBtn: {
    flex: 1,
  },
});
