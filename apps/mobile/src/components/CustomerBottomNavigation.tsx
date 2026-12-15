import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { Glyph } from './Glyph';

export type CustomerTabKey = 'index' | 'bookings' | 'help' | 'profile';

export interface TabItem {
  key: CustomerTabKey;
  label: string;
  icon: string;
  route: string;
}

export const CUSTOMER_TABS: TabItem[] = [
  { key: 'index', label: 'Home', icon: '🏠', route: '/(customer)/(tabs)' },
  { key: 'bookings', label: 'Bookings', icon: '📅', route: '/(customer)/(tabs)/bookings' },
  { key: 'help', label: 'Help', icon: '💬', route: '/(customer)/(tabs)/help' },
  { key: 'profile', label: 'Profile', icon: '👤', route: '/(customer)/(tabs)/profile' },
];

export interface CustomerBottomNavigationProps {
  activeTab: CustomerTabKey;
  onTabPress: (tab: TabItem) => void;
  style?: ViewStyle;
  testID?: string;
}

export const CustomerBottomNavigation: React.FC<CustomerBottomNavigationProps> = ({
  activeTab,
  onTabPress,
  style,
  testID = 'customer-bottom-navigation',
}) => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <View
      style={[styles.container, { paddingBottom: bottomPadding }, style]}
      testID={testID}
      accessibilityRole="tablist"
    >
      {CUSTOMER_TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            onPress={() => onTabPress(tab)}
            style={styles.tabButton}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${tab.label} tab`}
            testID={`${testID}-tab-${tab.key}`}
          >
            <View style={[styles.iconWrapper, isActive && styles.activeIconWrapper]}>
              <Glyph size={22} style={[styles.iconText, isActive && styles.activeIconText]}>{tab.icon}</Glyph>
            </View>
            <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
              {tab.label}
            </Text>
            {isActive && <View style={styles.activeDot} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  activeIconWrapper: {
    backgroundColor: colors.primary[50],
  },
  iconText: {
    fontSize: 18,
    color: colors.text.muted,
  },
  activeIconText: {
    color: colors.primary.DEFAULT,
  },
  tabLabel: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.medium,
    color: colors.text.muted,
  },
  activeTabLabel: {
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary.DEFAULT,
    marginTop: 2,
  },
});
