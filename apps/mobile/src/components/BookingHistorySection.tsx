import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export interface BookingHistoryItem {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  createdAt: string;
}

export interface BookingHistorySectionProps {
  history: BookingHistoryItem[];
  testID?: string;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString();
}

export function BookingHistorySection({
  history,
  testID = 'booking-history-section',
}: BookingHistorySectionProps) {
  return (
    <View style={styles.card} testID={testID}>
      <Text style={styles.title}>Status History</Text>
      {history.length === 0 ? (
        <Text style={styles.emptyText}>No status transitions recorded yet.</Text>
      ) : (
        <View style={styles.timeline}>
          {history.map((item, idx) => {
            const isLast = idx === history.length - 1;
            return (
              <View
                key={item.id}
                style={[styles.row, !isLast && styles.rowBorder]}
                testID={`booking-history-item-${item.id}`}
              >
                <View style={styles.dot} />
                <View style={styles.content}>
                  <Text style={styles.transitionText}>
                    {item.fromStatus
                      ? `${formatStatusLabel(item.fromStatus)} → ${formatStatusLabel(item.toStatus)}`
                      : formatStatusLabel(item.toStatus)}
                  </Text>
                  {item.reason ? <Text style={styles.reasonText}>{item.reason}</Text> : null}
                  <Text style={styles.timeText}>{formatTimestamp(item.createdAt)}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 10,
  },
  emptyText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  timeline: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 8,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary.DEFAULT,
    marginTop: 5,
  },
  content: {
    flex: 1,
  },
  transitionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    textTransform: 'capitalize',
  },
  reasonText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  timeText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    color: colors.text.muted,
    marginTop: 2,
  },
});
