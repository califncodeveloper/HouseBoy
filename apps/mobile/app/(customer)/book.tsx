import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import {
  BookingAddressSelector,
  BookingDatePicker,
  BookingServiceSummary,
  BookingSummary,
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
  useCreateBookingMutation,
  useCustomerAddressesQuery,
  useProcessDemoPaymentMutation,
  useServiceDetailQuery,
  useValidateBookingScheduleMutation,
} from '../../src/hooks/useCustomerQueries';
import { extractApiErrorMessage } from '../../src/services/booking.service';
import { useOnlinePayment } from '../../src/hooks/useOnlinePayment';
import type { BookingReviewData, SimulatedPaymentOutcome } from '../../src/types/customer.types';

export default function BookServiceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    serviceId?: string;
    serviceSlug?: string;
    selectedAddressId?: string;
  }>();
  const serviceIdentifier = params.serviceSlug || params.serviceId;

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    params.selectedAddressId ?? null
  );
  const [prevParamAddressId, setPrevParamAddressId] = useState(params.selectedAddressId);

  if (params.selectedAddressId !== prevParamAddressId) {
    setPrevParamAddressId(params.selectedAddressId);
    if (params.selectedAddressId) {
      setSelectedAddressId(params.selectedAddressId);
    }
  }

  const [quantity, setQuantity] = useState<number>(1);
  const [instructions, setInstructions] = useState('');
  const [step, setStep] = useState<'configure' | 'review' | 'confirmed'>('configure');
  const [reviewData, setReviewData] = useState<BookingReviewData | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitWarning, setSubmitWarning] = useState<string | null>(null);
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    id: string;
    reference: string;
    date: string;
    time: string;
    amount: number;
    currency: string;
  } | null>(null);

  const {
    data: service,
    isLoading: isServiceLoading,
    isError: isServiceError,
    refetch: refetchService,
  } = useServiceDetailQuery(serviceIdentifier);

  const {
    data: addresses = [],
    isLoading: isAddressesLoading,
    isError: isAddressesError,
    refetch: refetchAddresses,
  } = useCustomerAddressesQuery();

  const sortedAddresses = useMemo(() => {
    return [...addresses].sort((a, b) => {
      if (a.isDefault === b.isDefault) return 0;
      return a.isDefault ? -1 : 1;
    });
  }, [addresses]);

  const effectiveAddressId =
    selectedAddressId ??
    sortedAddresses.find((a) => a.isDefault)?.id ??
    sortedAddresses[0]?.id ??
    null;

  const {
    data: availabilityDatesData,
    isLoading: isDatesLoading,
    isError: isDatesError,
    refetch: refetchDates,
  } = useAvailableDatesQuery(service?.id, 14, effectiveAddressId ?? undefined);

  const availableDates = useMemo(
    () => availabilityDatesData?.dates ?? [],
    [availabilityDatesData]
  );

  const effectiveSelectedDate = useMemo(() => {
    if (selectedDate) return selectedDate;
    if (availableDates.length === 0) return null;
    return (availableDates.find((d) => d.available) ?? availableDates[0]).date;
  }, [availableDates, selectedDate]);

  const pricing = service?.currentPricing ?? null;
  const minHours = service
    ? Math.max(1, Math.ceil((service.minimumDurationMinutes || 60) / 60))
    : 1;
  const effectiveQuantity =
    pricing?.pricingModel === 'hourly'
      ? Math.max(minHours, quantity)
      : pricing?.pricingModel === 'unit_based'
        ? Math.max(1, quantity)
        : 1;

  const {
    data: slotsData,
    isLoading: isSlotsLoading,
    isError: isSlotsError,
    refetch: refetchSlots,
  } = useAvailableSlotsQuery(
    service?.id,
    effectiveSelectedDate ?? undefined,
    effectiveAddressId ?? undefined,
    pricing?.pricingModel === 'hourly' ? effectiveQuantity : undefined
  );

  const validateScheduleMutation = useValidateBookingScheduleMutation();
  const createBookingMutation = useCreateBookingMutation();
  const processDemoPaymentMutation = useProcessDemoPaymentMutation();
  const onlinePayment = useOnlinePayment();

  const isPaying =
    createBookingMutation.isPending || processDemoPaymentMutation.isPending || onlinePayment.isVerifying;
  const isDemoPayment = reviewData?.paymentPolicy?.isDemoPayment ?? true;

  const suggestedAlternativeDates = useMemo(() => {
    return availableDates
      .filter((d) => d.available && d.date !== effectiveSelectedDate)
      .slice(0, 3)
      .map((d) => d.date);
  }, [availableDates, effectiveSelectedDate]);

  const selectedSlotAvailable = Boolean(
    selectedTimeSlot && slotsData?.slots.some((s) => s.time === selectedTimeSlot && s.available)
  );

  const canProceedToReview = Boolean(
    service && effectiveAddressId && effectiveSelectedDate && selectedSlotAvailable
  );

  const handleReviewBooking = async () => {
    if (!service || !effectiveAddressId || !effectiveSelectedDate || !selectedTimeSlot) {
      setValidationError('Please select a service address, booking date, and available time slot.');
      return;
    }

    setValidationError(null);
    setSubmitError(null);

    try {
      const validated = await validateScheduleMutation.mutateAsync({
        serviceId: service.id,
        addressId: effectiveAddressId,
        scheduledDate: effectiveSelectedDate,
        scheduledTimeSlot: selectedTimeSlot,
        ...(pricing?.pricingModel === 'hourly' || pricing?.pricingModel === 'unit_based'
          ? { quantity: effectiveQuantity }
          : {}),
      });
      setReviewData(validated);
      setStep('review');
    } catch (err) {
      setValidationError(
        extractApiErrorMessage(err, 'Could not validate booking schedule. Please try again.')
      );
    }
  };

  const handleConfirmBooking = async (simulatedOutcome: SimulatedPaymentOutcome = 'success') => {
    if (!service || !effectiveAddressId || !effectiveSelectedDate || !selectedTimeSlot) return;
    if (!reviewData?.canConfirm) return;
    setSubmitError(null);
    setSubmitWarning(null);

    try {
      // 1. Create/reserve the booking in pending state if not already created
      let bookingId = pendingBookingId;
      let bookingRef = '';

      if (!bookingId) {
        const created = await createBookingMutation.mutateAsync({
          serviceId: service.id,
          addressId: effectiveAddressId,
          scheduledDate: effectiveSelectedDate,
          scheduledTimeSlot: selectedTimeSlot,
          ...(pricing?.pricingModel === 'hourly' || pricing?.pricingModel === 'unit_based'
            ? { quantity: effectiveQuantity }
            : {}),
          ...(instructions.trim() ? { customerInstructions: instructions.trim() } : {}),
        });
        bookingId = created.id;
        bookingRef = created.bookingReference;
        setPendingBookingId(created.id);
      }

      if (!isDemoPayment) {
        // Real payment: Razorpay checkout, then server-side verification.
        const outcome = await onlinePayment.pay(bookingId, service.name);
        if (outcome.status === 'paid') {
          setConfirmedBooking({
            id: bookingId,
            reference: outcome.result.bookingReference || bookingRef,
            date: effectiveSelectedDate,
            time: selectedTimeSlot,
            amount: outcome.result.amount,
            currency: outcome.result.currency || 'INR',
          });
          setStep('confirmed');
        } else if (outcome.status === 'cancelled') {
          setSubmitWarning('Payment was not completed. Your booking is held as pending - tap Pay to try again.');
        } else {
          setSubmitError(outcome.message);
        }
        return;
      }

      // 2. Generate deterministic idempotency key for this payment simulation attempt
      const idempotencyKey = `demo_pay_${bookingId}_${Date.now()}`;

      // 3. Process demo payment
      const paymentResult = await processDemoPaymentMutation.mutateAsync({
        bookingId,
        simulatedOutcome,
        idempotencyKey,
      });

      if (paymentResult.success && paymentResult.paymentStatus === 'paid') {
        setConfirmedBooking({
          id: bookingId,
          reference: paymentResult.bookingReference || bookingRef,
          date: effectiveSelectedDate,
          time: selectedTimeSlot,
          amount: paymentResult.amount,
          currency: paymentResult.currency || 'INR',
        });
        setStep('confirmed');
      } else if (simulatedOutcome === 'pending' || paymentResult.paymentStatus === 'processing') {
        setSubmitWarning(
          paymentResult.errorDescription ||
            'Demo payment simulation pending. Your booking is held in pending status and is not confirmed until verified.'
        );
      } else {
        setSubmitError(
          paymentResult.errorDescription ||
            'Demo payment simulation failed: The test card was declined. Your booking remains in pending status. You can retry payment.'
        );
      }
    } catch (err) {
      setSubmitError(extractApiErrorMessage(err, 'Could not complete demo payment. Please try again.'));
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (step === 'confirmed') {
              router.replace('/(customer)/(tabs)/bookings');
            } else if (step === 'review') {
              setStep('configure');
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(customer)/(tabs)');
            }
          }}
          style={styles.backButton}
          testID="book-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>
            {step === 'confirmed'
              ? 'Booking Confirmed'
              : step === 'review'
                ? isDemoPayment
                  ? 'Review & Pay Demo'
                  : 'Review & Pay'
                : 'Schedule Service'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {step === 'confirmed'
              ? `Reference #${confirmedBooking?.reference ?? ''}`
              : service?.name || 'Select address, date & time slot'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.container} testID="book-service-screen">
        {!serviceIdentifier ? (
          <EmptyState
            icon="🛠️"
            title="No Service Selected"
            description="Please choose a service from the catalogue first."
            actionTitle="Browse Services"
            onAction={() => router.replace('/(customer)/services')}
            testID="book-no-service"
          />
        ) : isServiceLoading ? (
          <LoadingSkeleton height={160} testID="book-service-loading" />
        ) : isServiceError ? (
          <ErrorState
            title="Could not load service"
            message="Please retry loading the selected service."
            onRetry={() => refetchService()}
            testID="book-service-error"
          />
        ) : !service ? (
          <EmptyState
            icon="🔍"
            title="Service Unavailable"
            description="This service is currently inactive or unavailable."
            actionTitle="Browse Services"
            onAction={() => router.replace('/(customer)/services')}
            testID="book-service-not-found"
          />
        ) : step === 'confirmed' && confirmedBooking ? (
          <View style={styles.confirmedContainer} testID="booking-success-view">
            <View style={styles.successIconBadge}>
              <Text style={styles.successIconText}>✓</Text>
            </View>
            <Text style={styles.successTitle} testID="booking-confirmed-title">
              Payment Successful!
            </Text>
            <Text style={styles.successSubtitle} testID="booking-confirmed-subtitle">
              Booking Confirmed
            </Text>

            <View style={styles.confirmedCard}>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmRowLabel}>Booking Reference</Text>
                <Text style={styles.confirmRowValBold} testID="confirmed-booking-reference">
                  #{confirmedBooking.reference}
                </Text>
              </View>

              <View style={styles.confirmRow}>
                <Text style={styles.confirmRowLabel}>Service</Text>
                <Text style={styles.confirmRowVal} testID="confirmed-service-name">
                  {service.name}
                </Text>
              </View>

              <View style={styles.confirmRow}>
                <Text style={styles.confirmRowLabel}>Scheduled Date & Time</Text>
                <Text style={styles.confirmRowVal} testID="confirmed-datetime">
                  {confirmedBooking.date} • {confirmedBooking.time}
                </Text>
              </View>

              <View style={[styles.confirmRow, styles.confirmRowTotal]}>
                <Text style={styles.confirmRowTotalLabel}>Demo Total Amount</Text>
                <Text style={styles.confirmRowTotalVal} testID="confirmed-paid-amount">
                  {confirmedBooking.currency === 'INR' ? '₹' : `${confirmedBooking.currency} `}
                  {confirmedBooking.amount.toFixed(2)} (Demo)
                </Text>
              </View>

              <View style={styles.demoVerifiedTag}>
                <Text style={styles.demoVerifiedTagText}>DEMO TRANSACTION VERIFIED</Text>
              </View>
            </View>

            <HBButton
              title="View Booking Details"
              variant="primary"
              size="lg"
              onPress={() => {
                router.replace({
                  pathname: '/(customer)/booking-detail' as never,
                  params: { id: confirmedBooking.id },
                } as never);
              }}
              testID="view-booking-button"
              style={styles.confirmActionBtn}
            />

            <HBButton
              title="View All Bookings"
              variant="outline"
              size="md"
              onPress={() => {
                router.replace('/(customer)/(tabs)/bookings');
              }}
              testID="view-all-bookings-button"
              style={styles.confirmSecondaryBtn}
            />
          </View>
        ) : step === 'review' && reviewData ? (
          <View testID="booking-confirmation-step">
            {submitError ? (
              <HBAlert type="error" message={submitError} style={styles.alertGap} />
            ) : null}
            {submitWarning ? (
              <HBAlert type="info" message={submitWarning} style={styles.alertGap} />
            ) : null}

            <BookingSummary
              reviewData={reviewData}
              instructions={instructions}
              onEditDetails={() => setStep('configure')}
              onConfirmBooking={handleConfirmBooking}
              isConfirming={isPaying}
              testID="booking-summary"
            />
          </View>
        ) : (
          <View testID="booking-configure-step">
            <BookingServiceSummary
              service={service}
              bufferMinutes={availabilityDatesData?.bufferMinutes}
              quantity={effectiveQuantity}
              onChangeQuantity={(nextQty) => {
                setQuantity(nextQty);
                setSelectedTimeSlot(null);
              }}
              testID="booking-service-summary"
            />

            <BookingAddressSelector
              addresses={sortedAddresses}
              selectedAddressId={effectiveAddressId}
              onSelectAddress={(addr) => {
                setSelectedAddressId(addr.id);
                setValidationError(null);
              }}
              onAddNewAddress={() =>
                router.push({
                  pathname: '/(customer)/address-form' as never,
                  params: { returnTo: 'book', serviceSlug: service.slug },
                } as never)
              }
              isLoading={isAddressesLoading}
              isError={isAddressesError}
              onRetry={() => refetchAddresses()}
              testID="booking-address-selector"
            />

            <BookingDatePicker
              dates={availableDates}
              selectedDate={effectiveSelectedDate}
              onSelectDate={(dateStr) => {
                setSelectedDate(dateStr);
                setSelectedTimeSlot(null);
                setValidationError(null);
              }}
              isLoading={isDatesLoading}
              isError={isDatesError}
              onRetry={() => refetchDates()}
              timezone={availabilityDatesData?.timezone ?? 'Asia/Kolkata'}
              testID="booking-date-picker"
            />

            <BookingTimeSlotSelector
              slotsData={slotsData}
              selectedTimeSlot={selectedTimeSlot}
              onSelectTimeSlot={(time) => {
                setSelectedTimeSlot(time);
                setValidationError(null);
              }}
              suggestedAlternativeDates={suggestedAlternativeDates}
              onSelectSuggestedDate={(dateStr) => {
                setSelectedDate(dateStr);
                setSelectedTimeSlot(null);
              }}
              isLoading={isSlotsLoading}
              isError={isSlotsError}
              onRetry={() => refetchSlots()}
              testID="booking-time-slot-selector"
            />

            <View style={styles.card}>
              <HBTextInput
                label="Special Instructions (Optional)"
                value={instructions}
                onChangeText={setInstructions}
                placeholder="Gate code, pets at home, specific focus areas..."
                multiline
                testID="booking-instructions-input"
              />
            </View>

            {validationError ? (
              <HBAlert type="error" message={validationError} style={styles.alertGap} />
            ) : null}

            {!effectiveAddressId && !isAddressesLoading ? (
              <Text style={styles.validationHint} testID="validation-address-required">
                Select or add a service address to continue.
              </Text>
            ) : !selectedTimeSlot ? (
              <Text style={styles.validationHint} testID="validation-slot-required">
                Select an available time slot to review your booking details.
              </Text>
            ) : null}

            <HBButton
              title="Review Booking Details"
              variant="primary"
              size="lg"
              disabled={!canProceedToReview}
              loading={validateScheduleMutation.isPending}
              onPress={handleReviewBooking}
              testID="review-booking-button"
            />
          </View>
        )}
      </ScrollView>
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
    marginTop: 2,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  alertGap: {
    marginBottom: 12,
  },
  validationHint: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 10,
  },
  confirmedContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  successIconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  successIconText: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: 'bold',
  },
  successTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.bold,
    color: '#065F46',
    textAlign: 'center',
  },
  successSubtitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginTop: 4,
    marginBottom: 20,
    textAlign: 'center',
  },
  confirmedCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  confirmRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  confirmRowLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  confirmRowVal: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.text.primary,
    maxWidth: '60%',
    textAlign: 'right',
  },
  confirmRowValBold: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  confirmRowTotal: {
    marginTop: 6,
    paddingTop: 10,
    borderBottomWidth: 0,
  },
  confirmRowTotalLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  confirmRowTotalVal: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: '#059669',
  },
  demoVerifiedTag: {
    marginTop: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  demoVerifiedTagText: {
    fontFamily: typography.fonts.heading,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: '#92400E',
    letterSpacing: 0.5,
  },
  confirmActionBtn: {
    width: '100%',
    marginBottom: 10,
  },
  confirmSecondaryBtn: {
    width: '100%',
  },
});
