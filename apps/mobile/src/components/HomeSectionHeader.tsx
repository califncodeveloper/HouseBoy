import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export interface HomeSectionHeaderProps {
  title: string;
  subtitle?: string;
  actionText?: string;
  onAction?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const HomeSectionHeader: React.FC<HomeSectionHeaderProps> = ({
  title,
  subtitle,
  actionText,
  onAction,
  style,
  testID = 'home-section-header',
}) => {
  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.titleColumn}>
        <Text style={styles.title} testID={`${testID}-title`}>{title}</Text>
        {subtitle ? (
          <Text style={styles.subtitle} testID={`${testID}-subtitle`}>{subtitle}</Text>
        ) : null}
      </View>
      {actionText && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          style={styles.actionTouchable}
          activeOpacity={0.7}
          testID={`${testID}-action`}
          accessibilityRole="button"
          accessibilityLabel={actionText}
        >
          <Text style={styles.actionText}>{actionText}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 20,
  },
  titleColumn: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  subtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  actionTouchable: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
});
