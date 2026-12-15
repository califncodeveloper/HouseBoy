import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { ServiceCategory } from '../types/customer.types';
import { categoryImages } from '../constants/serviceImages';

export interface ServiceCategoryCardProps {
  category: ServiceCategory;
  onPress: (category: ServiceCategory) => void;
  style?: ViewStyle;
  testID?: string;
}

export const ServiceCategoryCard: React.FC<ServiceCategoryCardProps> = ({
  category,
  onPress,
  style,
  testID = 'service-category-card',
}) => {
  return (
    <TouchableOpacity
      onPress={() => onPress(category)}
      activeOpacity={0.7}
      style={[styles.card, style]}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Service category: ${category.name}`}
    >
      <View style={styles.iconContainer}>
        {categoryImages[category.slug] ? (
          <Image source={categoryImages[category.slug]} style={styles.iconImage} resizeMode="cover" />
        ) : category.iconUrl ? (
          <Image source={{ uri: category.iconUrl }} style={styles.iconImage} resizeMode="contain" />
        ) : null}
      </View>
      <Text style={styles.name} numberOfLines={2} testID={`${testID}-name`}>
        {category.name}
      </Text>
      {category.servicesCount !== undefined ? (
        <Text style={styles.countText}>{category.servicesCount} services</Text>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 124,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 12,
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 14,
    backgroundColor: colors.charcoal[100],
    overflow: 'hidden',
    marginBottom: 10,
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  name: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    textAlign: 'center',
    lineHeight: 16,
  },
  countText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: colors.text.muted,
    marginTop: 3,
    fontWeight: typography.weights.medium,
  },
});
