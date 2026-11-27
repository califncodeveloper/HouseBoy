import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  type ViewStyle,
} from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { LoadingSkeleton } from './LoadingSkeleton';
import { BookingAvailabilityState } from './BookingAvailabilityState';
import type { AvailableDateItem } from '../types/customer.types';

export interface BookingDatePickerProps {
  dates: AvailableDateItem[];
  selectedDate: string | null;
  onSelectDate: (dateStr: string) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  timezone?: string;
  style?: ViewStyle;
  testID?: string;
}

const CHENNAI_OFFSET_MS = 330 * 60_000;

function getChennaiTodayStr(): string {
  const ist = new Date(Date.now() + CHENNAI_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function formatDisplayDate(dateStr: string, todayStr: string): {
  topLabel: string;
  dayNum: string;
  monthLabel: string;
  fullLabel: string;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const tomorrowStr = addDays(todayStr, 1);

  const weekday = utcDate.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
  const monthLabel = utcDate.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
  const fullLabel = utcDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const topLabel = dateStr === todayStr ? 'Today' : dateStr === tomorrowStr ? 'Tomorrow' : weekday;
  return {
    topLabel,
    dayNum: String(d),
    monthLabel,
    fullLabel,
  };
}

export const BookingDatePicker: React.FC<BookingDatePickerProps> = ({
  dates,
  selectedDate,
  onSelectDate,
  isLoading = false,
  isError = false,
  onRetry,
  timezone = 'Asia/Kolkata',
  style,
  testID = 'booking-date-picker',
}) => {
  const todayStr = useMemo(() => getChennaiTodayStr(), []);

  const selectedDateDisplay = useMemo(() => {
    if (!selectedDate) return null;
    return formatDisplayDate(selectedDate, todayStr).fullLabel;
  }, [selectedDate, todayStr]);

  const anyDateAvailable = dates.some((d) => d.available);

  return (
    <View style={[styles.card, style]} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Select Booking Date</Text>
        <Text style={styles.tzBadge} testID={`${testID}-timezone`}>
          IST ({timezone})
        </Text>
      </View>

      {selectedDateDisplay ? (
        <View style={styles.selectedBanner} testID={`${testID}-selected-display`}>
          <Text style={styles.selectedLabel}>Selected Date: </Text>
          <Text style={styles.selectedValue}>{selectedDateDisplay}</Text>
        </View>
      ) : null}

      {isLoading ? (
        <LoadingSkeleton height={84} testID={`${testID}-loading`} />
      ) : isError ? (
        <BookingAvailabilityState
          kind="error"
          title="Could not load available dates"
          message="Unable to fetch service availability for Chennai. Please try again."
          onRetry={onRetry}
          testID={`${testID}-error`}
        />
      ) : dates.length === 0 ? (
        <BookingAvailabilityState
          kind="unavailable"
          title="No Dates Available"
          message="No scheduling dates are currently available for this service."
          testID={`${testID}-empty`}
        />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateList}
            testID={`${testID}-list`}
          >
            {dates.map((item) => {
              const isPast = item.date < todayStr;
              const isDisabled = isPast || !item.available;
              const isSelected = item.date === selectedDate;
              const formatted = formatDisplayDate(item.date, todayStr);

              return (
                <TouchableOpacity
                  key={item.date}
                  disabled={isDisabled}
                  onPress={() => onSelectDate(item.date)}
                  style={[
                    styles.dateChip,
                    isDisabled && styles.dateChipDisabled,
                    isSelected && styles.dateChipSelected,
                  ]}
                  testID={`date-option-${item.date}`}
                >
                  <Text
                    style={[
                      styles.dateLabel,
                      isDisabled && styles.dateTextDisabled,
                      isSelected && styles.dateTextSelected,
                    ]}
                  >
                    {formatted.topLabel}
                  </Text>
                  <Text
                    style={[
                      styles.dateDayNum,
                      isDisabled && styles.dateTextDisabled,
                      isSelected && styles.dateTextSelected,
                    ]}
                  >
                    {formatted.dayNum} {formatted.monthLabel}
                  </Text>
                  <Text
                    style={[
                      styles.slotCountText,
                      isDisabled && styles.dateTextDisabled,
                      isSelected && styles.dateTextSelected,
                    ]}
                  >
                    {isDisabled
                      ? 'Unavailable'
                      : `${item.availableSlotsCount} slot${item.availableSlotsCount === 1 ? '' : 's'}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!anyDateAvailable ? (
            <BookingAvailabilityState
              kind="unavailable"
              title="No Workers Available"
              message={
                dates[0]?.reason ||
                'No qualified verified workers are currently scheduled for this service in the upcoming window.'
              }
              testID={`${testID}-all-unavailable`}
            />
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
  tzBadge: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.secondary,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  selectedBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  selectedLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  selectedValue: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  dateList: {
    gap: 8,
    paddingVertical: 4,
  },
  dateChip: {
    minWidth: 88,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  dateChipSelected: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  dateChipDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.65,
  },
  dateLabel: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
  },
  dateDayNum: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginTop: 2,
  },
  slotCountText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: colors.text.secondary,
    marginTop: 3,
  },
  dateTextSelected: {
    color: colors.white,
  },
  dateTextDisabled: {
    color: colors.text.muted,
  },
});
