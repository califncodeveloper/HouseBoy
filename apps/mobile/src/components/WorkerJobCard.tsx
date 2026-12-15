import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { BookingSummaryDto } from '@house-boy/shared';
import { BookingStatusBadge } from './BookingStatusBadge';
import { Glyph } from './Glyph';

interface WorkerJobCardProps {
  job: BookingSummaryDto;
  onPress: (bookingId: string) => void;
  testID?: string;
}

function formatUtcTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.getUTCHours().toString().padStart(2, '0')}:${dt
    .getUTCMinutes()
    .toString()
    .padStart(2, '0')}`;
}

export const WorkerJobCard: React.FC<WorkerJobCardProps> = ({
  job,
  onPress,
  testID = 'worker-job-card',
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress(job.id)}
      activeOpacity={0.7}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Job ${job.bookingReference}, ${job.serviceName}, Status: ${job.status}`}
    >
      <View style={styles.topRow}>
        <View style={styles.referenceCol}>
          <Text style={styles.bookingRef}>#{job.bookingReference}</Text>
          <Text style={styles.serviceName}>{job.serviceName}</Text>
        </View>
        <BookingStatusBadge status={job.status} testID={`${testID}-status`} />
      </View>

      <View style={styles.detailsSection}>
        <View style={styles.detailRow}>
          <Glyph style={styles.icon}>📅</Glyph>
          <Text style={styles.detailText}>
            {job.scheduledDate} • {formatUtcTime(job.scheduledStartTime)} –{' '}
            {formatUtcTime(job.scheduledEndTime)}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Glyph style={styles.icon}>📍</Glyph>
          <Text style={styles.detailText} numberOfLines={1}>
            {job.addressSummary}
          </Text>
        </View>

        {job.actualStartTime ? (
          <View style={styles.executionRow}>
            <Text style={styles.executionLabel}>Started:</Text>
            <Text style={styles.executionTime}>
              {new Date(job.actualStartTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ) : null}

        {job.actualEndTime ? (
          <View style={styles.executionRow}>
            <Text style={styles.executionLabel}>Completed:</Text>
            <Text style={styles.executionTime}>
              {new Date(job.actualEndTime).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E1E5EA',
    elevation: 2,
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  referenceCol: {
    flex: 1,
    marginRight: 8,
  },
  bookingRef: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8E9AA8',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#182230',
  },
  detailsSection: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    fontSize: 14,
  },
  detailText: {
    fontSize: 13,
    color: '#5D6A7A',
    flex: 1,
  },
  executionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  executionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#10B981',
  },
  executionTime: {
    fontSize: 11,
    fontWeight: '600',
    color: '#182230',
  },
});
