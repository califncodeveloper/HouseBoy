import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { typography } from '../theme/typography';

export interface BookingStatusBadgeProps {
  status: string;
  testID?: string;
}

const STATUS_STYLE_MAP: Record<string, { bg: string; text: string; border: string; label: string }> = {
  pending: { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A', label: 'Pending' },
  confirmed: { bg: '#EEF3FD', text: '#1746A2', border: '#D7E3FA', label: 'Confirmed' },
  assigned: { bg: '#E0E7FF', text: '#3730A3', border: '#C7D2FE', label: 'Assigned' },
  accepted: { bg: '#CFFAFE', text: '#155E75', border: '#A5F3FC', label: 'Accepted' },
  in_progress: { bg: '#FFF7ED', text: '#C2410C', border: '#FFEDD5', label: 'In Progress' },
  completed: { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0', label: 'Completed' },
  cancelled: { bg: '#FEF2F2', text: '#991B1B', border: '#FECACA', label: 'Cancelled' },
};

export function BookingStatusBadge({ status, testID }: BookingStatusBadgeProps) {
  const normalizedKey = status.toLowerCase();
  const config = STATUS_STYLE_MAP[normalizedKey] ?? {
    bg: '#F8F9FA',
    text: '#5D6A7A',
    border: '#E1E5EA',
    label: status.replace(/_/g, ' '),
  };

  return (
    <View style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}>
      <View style={[styles.dot, { backgroundColor: config.text }]} />
      <Text style={[styles.text, { color: config.text }]} testID={testID}>
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 9999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  text: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    textTransform: 'capitalize',
    letterSpacing: 0.2,
  },
});
