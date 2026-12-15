import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { Glyph } from './Glyph';

export type WorkerTabKey = 'dashboard' | 'offers' | 'jobs' | 'availability' | 'profile';

export interface WorkerTabItem {
  key: WorkerTabKey;
  label: string;
  icon: string;
  route: string;
  badgeCount?: number;
}

export interface WorkerBottomNavigationProps {
  activeTab: WorkerTabKey;
  onTabPress: (tab: WorkerTabItem) => void;
  style?: ViewStyle;
  testID?: string;
  offersBadgeCount?: number;
}

export const WORKER_TABS: WorkerTabItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: '📊', route: '/(worker)/(tabs)' },
  { key: 'offers', label: 'Offers', icon: '⚡', route: '/(worker)/(tabs)/offers' },
  { key: 'jobs', label: 'My Jobs', icon: '📋', route: '/(worker)/(tabs)/jobs' },
  { key: 'availability', label: 'Availability', icon: '🗓️', route: '/(worker)/(tabs)/availability' },
  { key: 'profile', label: 'Profile', icon: '👤', route: '/(worker)/(tabs)/profile' },
];

export const WorkerBottomNavigation: React.FC<WorkerBottomNavigationProps> = ({
  activeTab,
  onTabPress,
  style,
  testID = 'worker-bottom-navigation',
  offersBadgeCount = 0,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <View
      style={[styles.container, { paddingBottom: bottomPadding }, style]}
      testID={testID}
      accessibilityRole="tablist"
    >
      {WORKER_TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const showBadge = tab.key === 'offers' && offersBadgeCount > 0;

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
              {showBadge && (
                <View style={styles.badge} testID={`${testID}-badge-${tab.key}`}>
                  <Text style={styles.badgeText}>
                    {offersBadgeCount > 99 ? '99+' : offersBadgeCount}
                  </Text>
                </View>
              )}
            </View>
            <Text
              style={[styles.tabLabel, isActive ? styles.activeTabLabel : styles.inactiveTabLabel]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    paddingHorizontal: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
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
    marginBottom: 3,
    position: 'relative',
  },
  activeIconWrapper: {
    backgroundColor: colors.primary[50] || '#EFF6FF',
  },
  iconText: {
    fontSize: 18,
  },
  activeIconText: {
    transform: [{ scale: 1.05 }],
  },
  tabLabel: {
    fontSize: typography.sizes.xs,
    fontFamily: typography.fonts.body,
  },
  activeTabLabel: {
    color: colors.primary.DEFAULT,
    fontWeight: '700',
  },
  inactiveTabLabel: {
    color: '#64748B',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
