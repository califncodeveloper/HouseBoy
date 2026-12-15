import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import type { BookingSummaryDto } from '@house-boy/shared';
import { colors } from '../theme/colors';
import { Glyph } from './Glyph';

interface WorkerOfferCardProps {
  offer: BookingSummaryDto;
  onAccept: (bookingId: string) => void;
  onReject: (bookingId: string) => void;
  isAccepting?: boolean;
  isRejecting?: boolean;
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

export const WorkerOfferCard: React.FC<WorkerOfferCardProps> = ({
  offer,
  onAccept,
  onReject,
  isAccepting = false,
  isRejecting = false,
  testID = 'worker-offer-card',
}) => {
  const expiresAt = offer.assignedWorker?.expiresAt;
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    if (!expiresAt) return 0;
    const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(diff, 0);
  });

  useEffect(() => {
    if (!expiresAt) return;

    const interval = setInterval(() => {
      const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
      setSecondsRemaining(Math.max(diff, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  const isExpired = secondsRemaining <= 0;
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const countdownText = isExpired
    ? 'Expired'
    : `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  const isUrgent = secondsRemaining > 0 && secondsRemaining <= 120;

  return (
    <View style={styles.card} testID={testID}>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleArea}>
          <Text style={styles.serviceName}>{offer.serviceName}</Text>
          {offer.categoryName ? (
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{offer.categoryName}</Text>
            </View>
          ) : null}
        </View>

        {/* Expiry Countdown Badge */}
        <View
          style={[
            styles.timerBadge,
            isExpired && styles.timerExpired,
            isUrgent && styles.timerUrgent,
          ]}
          testID={`${testID}-timer`}
        >
          <Text
            style={[
              styles.timerText,
              isExpired && styles.timerExpiredText,
              isUrgent && styles.timerUrgentText,
            ]}
          >
            {countdownText}
          </Text>
        </View>
      </View>

      {/* Booking Details */}
      <View style={styles.infoSection}>
        <View style={styles.infoRow}>
          <Glyph style={styles.infoIcon}>📅</Glyph>
          <Text style={styles.infoText}>
            {offer.scheduledDate} • {formatUtcTime(offer.scheduledStartTime)} –{' '}
            {formatUtcTime(offer.scheduledEndTime)} ({offer.estimatedDurationMinutes} mins)
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Glyph style={styles.infoIcon}>📍</Glyph>
          <Text style={styles.infoText} numberOfLines={2}>
            {offer.addressSummary}
          </Text>
        </View>

        {offer.customerInstructions ? (
          <View style={styles.instructionsContainer}>
            <Text style={styles.instructionsLabel}>Instructions:</Text>
            <Text style={styles.instructionsText} numberOfLines={3}>
              {offer.customerInstructions}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.rejectButton, (isAccepting || isRejecting) && styles.disabledButton]}
          onPress={() => onReject(offer.id)}
          disabled={isAccepting || isRejecting}
          activeOpacity={0.7}
          testID={`${testID}-reject-btn`}
        >
          {isRejecting ? (
            <ActivityIndicator size="small" color="#DC2626" />
          ) : (
            <Text style={styles.rejectButtonText}>Reject</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.acceptButton,
            (isExpired || isAccepting || isRejecting) && styles.disabledButton,
          ]}
          onPress={() => onAccept(offer.id)}
          disabled={isExpired || isAccepting || isRejecting}
          activeOpacity={0.7}
          testID={`${testID}-accept-btn`}
        >
          {isAccepting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.acceptButtonText}>
              {isExpired ? 'Offer Expired' : 'Accept Offer'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  titleArea: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  timerBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  timerUrgent: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  timerExpired: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  timerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  timerUrgentText: {
    color: '#DC2626',
  },
  timerExpiredText: {
    color: '#64748B',
  },
  infoSection: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoIcon: {
    fontSize: 14,
    marginTop: 1,
  },
  infoText: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
    lineHeight: 18,
  },
  instructionsContainer: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  instructionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 2,
  },
  instructionsText: {
    fontSize: 12,
    color: '#1E293B',
    lineHeight: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  rejectButton: {
    flex: 1,
    backgroundColor: '#FEF2F2',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  rejectButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  acceptButton: {
    flex: 2,
    backgroundColor: colors.primary.DEFAULT,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledButton: {
    opacity: 0.5,
  },
});
