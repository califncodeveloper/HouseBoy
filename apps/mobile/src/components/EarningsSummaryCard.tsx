import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface EarningsSummaryCardProps {
  message?: string;
  testID?: string;
}

export const EarningsSummaryCard: React.FC<EarningsSummaryCardProps> = ({
  message = 'Earnings not available yet',
  testID = 'earnings-summary-card',
}) => {
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Earnings Summary</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Pending Policy</Text>
        </View>
      </View>

      <Text style={styles.statusText}>{message}</Text>

      <Text style={styles.explanationText}>
        Worker commission rates and payout settlement integrations have not been configured yet.
        Customer booking payment records do not represent worker payouts. Razorpay payout integration
        remains pending formal administrative approval.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  badge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  statusText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  explanationText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
});
