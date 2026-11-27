import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { LoadingSkeleton } from './LoadingSkeleton';
import { BookingAvailabilityState } from './BookingAvailabilityState';
import type { AvailableSlotsResult } from '../types/customer.types';

export interface BookingTimeSlotSelectorProps {
  slotsData: AvailableSlotsResult | undefined;
  selectedTimeSlot: string | null;
  onSelectTimeSlot: (time: string) => void;
  suggestedAlternativeDates?: string[];
  onSelectSuggestedDate?: (dateStr: string) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const BookingTimeSlotSelector: React.FC<BookingTimeSlotSelectorProps> = ({
  slotsData,
  selectedTimeSlot,
  onSelectTimeSlot,
  suggestedAlternativeDates = [],
  onSelectSuggestedDate,
  isLoading = false,
  isError = false,
  onRetry,
  style,
  testID = 'booking-time-slot-selector',
}) => {
  const slots = slotsData?.slots ?? [];
  const availableSlots = slots.filter((s) => s.available);
  const hasAvailableSlots = availableSlots.length > 0;

  return (
    <View style={[styles.card, style]} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Select Time Slot</Text>
        {slotsData?.estimatedDurationMinutes ? (
          <Text style={styles.durationNote} testID={`${testID}-duration`}>
            {slotsData.estimatedDurationMinutes} mins
            {slotsData.bufferMinutes ? ` (+${slotsData.bufferMinutes}m buffer)` : ''}
          </Text>
        ) : null}
      </View>

      {isLoading ? (
        <LoadingSkeleton height={96} testID="slots-loading-skeleton" />
      ) : isError ? (
        <BookingAvailabilityState
          kind="error"
          title="Could not load time slots"
          message="We could not verify worker availability for this date. Please retry."
          onRetry={onRetry}
          testID="slots-error-state"
        />
      ) : !slotsData || slots.length === 0 ? (
        <BookingAvailabilityState
          kind="unavailable"
          title="No Time Slots Available"
          message="No time slots are available for the selected date."
          suggestedItems={suggestedAlternativeDates}
          onSelectSuggestion={onSelectSuggestedDate}
          testID="slots-empty-state"
        />
      ) : (
        <>
          {!hasAvailableSlots ? (
            <BookingAvailabilityState
              kind="unavailable"
              title="No Qualified Worker Available"
              message={
                slotsData.unavailableReason ||
                'No qualified verified worker is available on this date. Please choose another date.'
              }
              suggestedItems={suggestedAlternativeDates}
              onSelectSuggestion={onSelectSuggestedDate}
              testID="slots-unavailable-state"
            />
          ) : null}

          <View style={styles.slotsGrid} testID="slots-grid">
            {slots.map((slot) => {
              const isSelected = selectedTimeSlot === slot.time;
              return (
                <TouchableOpacity
                  key={slot.time}
                  disabled={!slot.available}
                  onPress={() => onSelectTimeSlot(slot.time)}
                  style={[
                    styles.slotChip,
                    !slot.available && styles.slotChipDisabled,
                    isSelected && styles.slotChipSelected,
                  ]}
                  testID={`slot-option-${slot.time}`}
                >
                  <Text
                    style={[
                      styles.slotText,
                      !slot.available && styles.slotTextDisabled,
                      isSelected && styles.slotTextSelected,
                    ]}
                  >
                    {slot.time}
                  </Text>
                  <Text
                    style={[
                      styles.slotEndText,
                      !slot.available && styles.slotTextDisabled,
                      isSelected && styles.slotTextSelected,
                    ]}
                  >
                    to {slot.endTime}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedTimeSlot ? (
            <Text style={styles.provisionalNote} testID={`${testID}-provisional-note`}>
              Selected slot ({selectedTimeSlot} IST) is subject to final server-side validation before confirmation.
            </Text>
          ) : null}
        </>
      )}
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  durationNote: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  slotChip: {
    minWidth: '22%',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  slotChipSelected: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  slotChipDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.55,
  },
  slotText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  slotEndText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: colors.text.secondary,
    marginTop: 2,
  },
  slotTextSelected: {
    color: colors.white,
  },
  slotTextDisabled: {
    color: colors.text.muted,
  },
  provisionalNote: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 10,
  },
});
