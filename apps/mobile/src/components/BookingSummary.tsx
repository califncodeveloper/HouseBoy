import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { BookingAvailabilityState } from './BookingAvailabilityState';
import { HBButton } from './HBButton';
import type { BookingReviewData, SimulatedPaymentOutcome } from '../types/customer.types';

export interface BookingSummaryProps {
  reviewData: BookingReviewData;
  instructions?: string;
  onEditDetails: () => void;
  onConfirmBooking?: (simulatedOutcome?: SimulatedPaymentOutcome) => void;
  isConfirming?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export const BookingSummary: React.FC<BookingSummaryProps> = ({
  reviewData,
  instructions,
  onEditDetails,
  onConfirmBooking,
  isConfirming = false,
  style,
  testID = 'booking-summary',
}) => {
  const {
    service,
    address,
    schedule,
    pricingAvailable,
    pricing,
    canConfirm,
    confirmationBlockedReason,
    paymentPolicy,
  } = reviewData;

  const [simulatedOutcome, setSimulatedOutcome] = useState<SimulatedPaymentOutcome>('success');
  const currencySymbol = pricing?.currency === 'INR' ? '₹' : `${pricing?.currency ?? 'INR'} `;
  const isDemoMode = paymentPolicy?.isDemoPayment ?? paymentPolicy?.paymentIntegrationReady ?? true;

  const handlePayPress = () => {
    onConfirmBooking?.(simulatedOutcome);
  };

  return (
    <View style={style} testID={testID}>
      {/* DEMO PAYMENT MODE ALERT BANNER */}
      {isDemoMode ? (
        <View style={styles.demoBanner} testID={`${testID}-demo-mode-indicator`}>
          <View style={styles.demoBadgeRow}>
            <View style={styles.demoPill}>
              <Text style={styles.demoPillText}>DEMO PAYMENT MODE</Text>
            </View>
            <Text style={styles.demoNoticeText}>Simulated Environment • No Real Money</Text>
          </View>
          <Text style={styles.demoDesc}>
            Test the complete booking & payment flow without real payment credentials.
            Choose a simulated outcome below to verify success, decline, or pending states.
          </Text>

          {/* Outcome Selector */}
          <View style={styles.outcomeSelectorContainer} testID={`${testID}-outcome-selector`}>
            <Text style={styles.outcomeLabel}>Select Demo Payment Outcome:</Text>
            <View style={styles.outcomeButtonRow}>
              <TouchableOpacity
                style={[
                  styles.outcomeChip,
                  simulatedOutcome === 'success' && styles.outcomeChipSelectedSuccess,
                ]}
                onPress={() => setSimulatedOutcome('success')}
                testID="demo-outcome-success-chip"
              >
                <Text
                  style={[
                    styles.outcomeChipText,
                    simulatedOutcome === 'success' && styles.outcomeChipTextSelected,
                  ]}
                >
                  ✓ Success
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.outcomeChip,
                  simulatedOutcome === 'failure' && styles.outcomeChipSelectedFailure,
                ]}
                onPress={() => setSimulatedOutcome('failure')}
                testID="demo-outcome-failure-chip"
              >
                <Text
                  style={[
                    styles.outcomeChipText,
                    simulatedOutcome === 'failure' && styles.outcomeChipTextSelected,
                  ]}
                >
                  ✕ Failure
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.outcomeChip,
                  simulatedOutcome === 'pending' && styles.outcomeChipSelectedPending,
                ]}
                onPress={() => setSimulatedOutcome('pending')}
                testID="demo-outcome-pending-chip"
              >
                <Text
                  style={[
                    styles.outcomeChipText,
                    simulatedOutcome === 'pending' && styles.outcomeChipTextSelected,
                  ]}
                >
                  Pending
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}

      {/* Service & Category Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Service & Category</Text>
        <Text style={styles.boldValue} testID={`${testID}-service-name`}>
          {service.name}
        </Text>
        <Text style={styles.mutedText} testID={`${testID}-category-name`}>
          {service.categoryName}
        </Text>
        <Text style={styles.mutedText} testID={`${testID}-duration`}>
          Estimated Duration: {schedule.estimatedDurationMinutes} mins (Travel buffer: {schedule.bufferMinutes} mins)
        </Text>
      </View>

      {/* Selected Address Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Selected Address</Text>
        <Text style={styles.boldValue} testID={`${testID}-address-label`}>
          {address.label} — {address.recipientName}
        </Text>
        <Text style={styles.mutedText}>
          {address.addressLine1}
          {address.addressLine2 ? `, ${address.addressLine2}` : ''}
        </Text>
        <Text style={styles.mutedText}>
          {address.city}, {address.state} - {address.postalCode}
        </Text>
      </View>

      {/* Booking Date & Time Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Booking Date & Time</Text>
        <Text style={styles.boldValue} testID={`${testID}-datetime`}>
          {schedule.scheduledDate} • {schedule.scheduledTimeSlot} – {schedule.scheduledEndTime} ({schedule.timezone})
        </Text>
        {instructions?.trim() ? (
          <Text style={styles.mutedText} testID={`${testID}-instructions`}>
            Instructions: {instructions.trim()}
          </Text>
        ) : null}
      </View>

      {/* Pricing Information Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.sectionTitle}>Pricing Information</Text>
          {isDemoMode ? (
            <View style={styles.demoPricePill}>
              <Text style={styles.demoPricePillText}>DEMO PRICE</Text>
            </View>
          ) : null}
        </View>

        {pricingAvailable && pricing ? (
          <View testID={`${testID}-approved-pricing`}>
            <View style={styles.priceRow}>
              <Text style={styles.mutedText}>
                {isDemoMode ? 'Demo Service Price' : 'Service Price'} ({pricing.pricingModel} × {pricing.quantity})
              </Text>
              <Text style={styles.priceValue}>
                {currencySymbol}
                {pricing.basePrice.toFixed(2)}
              </Text>
            </View>
            <View style={styles.priceRow}>
              <Text style={styles.mutedText}>Tax ({pricing.taxRatePercent}%)</Text>
              <Text style={styles.priceValue}>
                {currencySymbol}
                {pricing.taxAmount.toFixed(2)}
              </Text>
            </View>
            <View style={[styles.priceRow, styles.totalRow]}>
              <View>
                <Text style={styles.totalLabel}>{isDemoMode ? 'Total Demo Amount' : 'Total'}</Text>
                <Text style={styles.paymentMethodNotice}>
                  {isDemoMode
                    ? 'Payment Method: Simulated Online Payment (Prepaid)'
                    : 'Pay online: UPI, cards or net banking (prepaid)'}
                </Text>
              </View>
              <Text style={styles.totalValue} testID={`${testID}-total-amount`}>
                {currencySymbol}
                {pricing.totalAmount.toFixed(2)}
              </Text>
            </View>
          </View>
        ) : (
          <BookingAvailabilityState
            kind="pricing_pending"
            title="Pricing Pending Approval"
            message="Approved pricing has not been published for this service yet. House Boy never displays estimated or fabricated prices."
            testID={`${testID}-pricing-unavailable`}
          />
        )}
      </View>

      {!canConfirm && confirmationBlockedReason ? (
        <BookingAvailabilityState
          kind={!schedule.scheduleValid ? 'error' : 'pricing_pending'}
          title="Booking Confirmation Unavailable"
          message={confirmationBlockedReason}
          testID={`${testID}-confirmation-blocked`}
        />
      ) : null}

      {/* PAY BUTTON */}
      <HBButton
        title={
          canConfirm
            ? pricing
              ? `${isDemoMode ? 'Pay Demo Amount' : 'Pay'} (${currencySymbol}${pricing.totalAmount.toFixed(2)})`
              : 'Proceed to Confirm'
            : 'Confirmation Unavailable'
        }
        variant="primary"
        size="lg"
        disabled={!canConfirm}
        loading={isConfirming}
        onPress={handlePayPress}
        testID="pay-demo-amount-button"
        style={styles.confirmBtn}
      />

      <HBButton
        title="Edit Scheduling Details"
        variant="outline"
        size="md"
        onPress={onEditDetails}
        testID="edit-booking-details-button"
        style={styles.secondaryBtn}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  demoBanner: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  demoBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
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
    letterSpacing: 0.5,
  },
  demoPricePill: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoPricePillText: {
    color: '#B45309',
    fontFamily: typography.fonts.heading,
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  demoNoticeText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#92400E',
    fontWeight: typography.weights.medium,
  },
  demoDesc: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#78350F',
    lineHeight: 18,
    marginTop: 2,
    marginBottom: 12,
  },
  outcomeSelectorContainer: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  outcomeLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  outcomeButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  outcomeChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  outcomeChipSelectedSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  outcomeChipSelectedFailure: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
  },
  outcomeChipSelectedPending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
  },
  outcomeChipText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.medium,
    color: colors.text.secondary,
  },
  outcomeChipTextSelected: {
    color: colors.text.primary,
    fontWeight: typography.weights.bold,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  boldValue: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 2,
  },
  mutedText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  priceValue: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
    fontWeight: typography.weights.medium,
  },
  totalRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'flex-start',
  },
  totalLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  paymentMethodNotice: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 2,
  },
  totalValue: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  confirmBtn: {
    marginTop: 6,
  },
  secondaryBtn: {
    marginTop: 10,
  },
});
