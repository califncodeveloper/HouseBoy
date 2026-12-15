import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../theme/colors';
import { Glyph } from './Glyph';

interface DashboardSummaryCardProps {
  title: string;
  count: number;
  icon: string;
  accentColor?: string;
  onPress?: () => void;
  testID?: string;
}

export const DashboardSummaryCard: React.FC<DashboardSummaryCardProps> = ({
  title,
  count,
  icon,
  accentColor = colors.primary.DEFAULT,
  onPress,
  testID = 'dashboard-summary-card',
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={onPress ? 0.75 : 1}
      disabled={!onPress}
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${title}: ${count}`}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconContainer, { backgroundColor: `${accentColor}18` }]}>
          <Glyph style={styles.icon}>{icon}</Glyph>
        </View>
        <Text style={[styles.count, { color: count > 0 ? accentColor : '#64748B' }]}>
          {count}
        </Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flex: 1,
    minWidth: 140,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
  },
  count: {
    fontSize: 22,
    fontWeight: '800',
  },
  title: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
});
