import React from 'react';
import { Modal, View, Text, TouchableOpacity, ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import type { BookingSummaryDto } from '@house-boy/shared';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

interface Props {
  jobs: BookingSummaryDto[];
  onAccept: (bookingId: string) => void;
  onSilence: (bookingId: string) => void;
  acceptingId: string | null;
  notice: string | null;
}

function whenText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Full-screen stack of claimable jobs (several can be open at once, first to accept wins).
 * The alarm itself is driven by useJobAlarm; a job taken by someone else simply leaves the stack.
 */
export const JobAlarmModal: React.FC<Props> = ({ jobs, onAccept, onSilence, acceptingId, notice }) => (
  <Modal visible={jobs.length > 0} animationType="fade" statusBarTranslucent onRequestClose={() => jobs[0] && onSilence(jobs[0].id)}>
    <View style={styles.screen} testID="job-alarm-modal">
      <Text style={styles.kicker}>
        {jobs.length === 1 ? 'NEW JOB REQUEST' : `${jobs.length} NEW JOB REQUESTS`}
      </Text>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <ScrollView contentContainerStyle={styles.list}>
        {jobs.map((job, index) => (
          <View key={job.id} style={[styles.card, index === 0 && styles.cardFirst]} testID={`job-alarm-card-${job.id}`}>
            <View style={styles.cardTop}>
              <Text style={styles.service} numberOfLines={2}>
                {job.serviceName}
              </Text>
              <Text style={styles.price}>
                {job.currency === 'INR' ? '₹' : `${job.currency} `}
                {job.totalAmount}
              </Text>
            </View>
            <Text style={styles.line}>{whenText(job.scheduledStartTime)}</Text>
            <Text style={styles.line} numberOfLines={2}>
              {job.addressSummary}
            </Text>
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.decline}
                onPress={() => onSilence(job.id)}
                accessibilityRole="button"
                accessibilityLabel={`Decline ${job.serviceName}`}
                testID={`job-alarm-silence-${job.id}`}
              >
                <Text style={styles.declineText}>Not now</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.accept, acceptingId === job.id && styles.disabled]}
                onPress={() => onAccept(job.id)}
                disabled={acceptingId !== null}
                accessibilityRole="button"
                accessibilityLabel={`Accept ${job.serviceName}`}
                testID={`job-alarm-accept-${job.id}`}
              >
                {acceptingId === job.id ? (
                  <ActivityIndicator color={colors.charcoal[800]} />
                ) : (
                  <Text style={styles.acceptText}>Accept</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.primary[800], paddingTop: 56, paddingHorizontal: 16 },
  kicker: { color: colors.secondary.DEFAULT, fontFamily: typography.fonts.heading, fontSize: 14, letterSpacing: 2, marginBottom: 12 },
  notice: { color: colors.secondary[200], fontFamily: typography.fonts.body, fontSize: 15, marginBottom: 12 },
  list: { paddingBottom: 32 },
  card: { backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 2, borderColor: 'transparent' },
  cardFirst: { borderColor: colors.status.success },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  service: { flex: 1, color: colors.text.primary, fontFamily: typography.fonts.heading, fontSize: 18, fontWeight: '700', marginRight: 12 },
  price: { color: colors.primary.DEFAULT, fontFamily: typography.fonts.heading, fontSize: 24, fontWeight: '700' },
  line: { color: colors.text.secondary, fontFamily: typography.fonts.body, fontSize: 14, marginBottom: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  decline: { minHeight: 52, minWidth: 92, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginRight: 10 },
  declineText: { color: colors.text.secondary, fontFamily: typography.fonts.body, fontSize: 15 },
  accept: { flex: 1, minHeight: 52, borderRadius: 12, backgroundColor: colors.secondary.DEFAULT, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  acceptText: { color: colors.charcoal[800], fontFamily: typography.fonts.heading, fontSize: 18, fontWeight: '700' },
});
