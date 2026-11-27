import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { WorkerAvailabilityStatus } from '@house-boy/shared';
import { colors } from '../theme/colors';

interface WorkerAvailabilityBannerProps {
  status: WorkerAvailabilityStatus;
  message?: string | null;
  onManageSchedulePress?: () => void;
  testID?: string;
}

const STATUS_CONFIG: Record<
  WorkerAvailabilityStatus,
  { label: string; bg: string; text: string; dot: string; icon: string }
> = {
  available: {
    label: 'Available',
    bg: '#DCFCE7',
    text: '#15803D',
    dot: '#22C55E',
    icon: '🟢',
  },
  currently_working: {
    label: 'Currently Working',
    bg: '#DBEAFE',
    text: '#1E40AF',
    dot: '#3B82F6',
    icon: '🔵',
  },
  on_break: {
    label: 'On Break',
    bg: '#FEF3C7',
    text: '#B45309',
    dot: '#F59E0B',
    icon: '☕',
  },
  unavailable: {
    label: 'Unavailable',
    bg: '#F1F5F9',
    text: '#475569',
    dot: '#94A3B8',
    icon: '⚪',
  },
  not_approved: {
    label: 'Not Approved',
    bg: '#FFEDD5',
    text: '#C2410C',
    dot: '#F97316',
    icon: '⏳',
  },
  suspended: {
    label: 'Suspended',
    bg: '#FEE2E2',
    text: '#B91C1C',
    dot: '#EF4444',
    icon: '🚫',
  },
};

export const WorkerAvailabilityBanner: React.FC<WorkerAvailabilityBannerProps> = ({
  status,
  message,
  onManageSchedulePress,
  testID = 'worker-availability-banner',
}) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.unavailable;

  return (
    <View style={[styles.container, { backgroundColor: config.bg }]} testID={testID}>
      <View style={styles.contentRow}>
        <View style={styles.badgeRow}>
          <View style={[styles.dot, { backgroundColor: config.dot }]} />
          <Text style={[styles.statusText, { color: config.text }]}>{config.label}</Text>
        </View>

        {onManageSchedulePress && status !== 'suspended' && status !== 'not_approved' && (
          <TouchableOpacity
            onPress={onManageSchedulePress}
            style={styles.manageButton}
            activeOpacity={0.7}
            testID={`${testID}-manage-btn`}
          >
            <Text style={styles.manageButtonText}>Manage Hours</Text>
          </TouchableOpacity>
        )}
      </View>

      {message ? (
        <Text style={[styles.messageText, { color: config.text }]} numberOfLines={2}>
          {message}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  messageText: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
    opacity: 0.9,
  },
  manageButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  manageButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
});
