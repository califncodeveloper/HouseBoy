import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

/* Customer-facing progress: Booked -> Confirmed -> Professional assigned -> In progress -> Completed. */
const STEPS = ['Booked', 'Confirmed', 'Professional assigned', 'In progress', 'Completed'] as const;
const STEP_INDEX: Record<string, number> = {
  pending: 0,
  confirmed: 1,
  assigned: 2,
  accepted: 2,
  in_progress: 3,
  completed: 4,
};

export const BookingTimeline: React.FC<{ status: string; testID?: string }> = ({
  status,
  testID = 'booking-timeline',
}) => {
  if (status === 'cancelled') return null;
  const current = STEP_INDEX[status] ?? 0;
  return (
    <View style={styles.wrap} testID={testID}>
      {STEPS.map((label, i) => {
        const done = i <= current;
        return (
          <View key={label} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, done && styles.dotDone]} />
              {i < STEPS.length - 1 ? <View style={[styles.line, i < current && styles.lineDone]} /> : null}
            </View>
            <Text style={[styles.label, done && styles.labelDone, i === current && styles.labelCurrent]}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginTop: 14, marginBottom: 4 },
  row: { flexDirection: 'row', minHeight: 30 },
  rail: { width: 22, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.border },
  dotDone: { backgroundColor: colors.primary.DEFAULT },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 2 },
  lineDone: { backgroundColor: colors.primary.DEFAULT },
  label: { fontFamily: typography.fonts.body, fontSize: typography.sizes.sm, color: colors.text.secondary, marginLeft: 8, marginTop: -3 },
  labelDone: { color: colors.text.primary },
  labelCurrent: { fontWeight: typography.weights.bold },
});
