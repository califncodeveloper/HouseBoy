import React from 'react';
import { View, Text, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBButton } from './HBButton';
import { Glyph } from './Glyph';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  actionTitle?: string;
  onAction?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = '📋',
  title,
  description,
  actionTitle,
  onAction,
  style,
  testID = 'empty-state',
}) => {
  return (
    <View style={[styles.container, style]} testID={testID} accessibilityRole="alert">
      <View style={styles.iconCircle}>
        <Glyph style={styles.iconText}>{icon}</Glyph>
      </View>
      <Text style={styles.title} testID={`${testID}-title`}>{title}</Text>
      <Text style={styles.description} testID={`${testID}-description`}>{description}</Text>
      {actionTitle && onAction ? (
        <HBButton
          title={actionTitle}
          variant="outline"
          size="sm"
          onPress={onAction}
          style={styles.actionButton}
          testID={`${testID}-action`}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconText: {
    fontSize: 26,
  },
  title: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 6,
  },
  description: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 290,
  },
  actionButton: {
    marginTop: 16,
    paddingHorizontal: 20,
  },
});
