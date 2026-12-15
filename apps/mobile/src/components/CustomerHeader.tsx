import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBLogo } from './HBLogo';
import { LocationSelector } from './LocationSelector';
import type { CustomerAddress } from '../types/customer.types';
import { Glyph } from './Glyph';

export interface CustomerHeaderProps {
  userName?: string | null;
  selectedAddress?: CustomerAddress | null;
  unreadNotificationsCount?: number;
  onPressProfile?: () => void;
  onPressNotifications?: () => void;
  onPressLocation?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({
  userName,
  selectedAddress,
  unreadNotificationsCount = 0,
  onPressProfile,
  onPressNotifications,
  onPressLocation,
  style,
  testID = 'customer-header',
}) => {
  const displayName = userName?.trim() ? userName.trim().split(' ')[0] : 'there';

  return (
    <View style={[styles.container, style]} testID={testID}>
      {/* Top row: Brand & Action shortcuts */}
      <View style={styles.topRow}>
        <HBLogo variant="horizontal" size="sm" testID={`${testID}-logo`} />

        <View style={styles.actionsRow}>
          {/* Notification Button */}
          <TouchableOpacity
            onPress={onPressNotifications}
            style={styles.iconButton}
            activeOpacity={0.7}
            testID={`${testID}-notifications`}
            accessibilityRole="button"
            accessibilityLabel={`Notifications (${unreadNotificationsCount} unread)`}
          >
            <Glyph style={styles.iconText}>🔔</Glyph>
            {unreadNotificationsCount > 0 && <View style={styles.notificationBadge} />}
          </TouchableOpacity>


          {/* Profile Shortcut */}
          <TouchableOpacity
            onPress={onPressProfile}
            style={styles.avatarButton}
            activeOpacity={0.7}
            testID={`${testID}-profile`}
            accessibilityRole="button"
            accessibilityLabel="Profile shortcut"
          >
            <Glyph style={styles.avatarText}>👤</Glyph>
          </TouchableOpacity>
        </View>
      </View>

      {/* Middle row: Greeting */}
      <View style={styles.greetingRow}>
        <Text style={styles.greetingPrefix}>Hello,</Text>
        <Text style={styles.greetingName} testID={`${testID}-greeting-name`}>
          {' '}{displayName}
        </Text>
      </View>

      {/* Bottom row: Location selector */}
      <View style={styles.locationRow}>
        <LocationSelector
          selectedAddress={selectedAddress}
          onPressManage={onPressLocation}
          testID={`${testID}-location-selector`}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    paddingTop: 8,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  iconText: {
    fontSize: 18,
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary.DEFAULT,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[200],
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  avatarText: {
    fontSize: 20,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  greetingPrefix: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.regular,
    color: colors.text.secondary,
  },
  greetingName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  locationRow: {
    marginTop: 2,
  },
});
