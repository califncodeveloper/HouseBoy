import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { ServiceItem } from '../types/customer.types';
import { getServiceImage } from '../constants/serviceImages';

export interface PopularServiceCardProps {
  service: ServiceItem;
  onPress: (service: ServiceItem) => void;
  style?: ViewStyle;
  testID?: string;
}

export const PopularServiceCard: React.FC<PopularServiceCardProps> = ({
  service,
  onPress,
  style,
  testID = 'popular-service-card',
}) => {
  const image = getServiceImage(service.slug, service.categorySlug);
  const hasPrice = service.basePrice !== null && service.basePrice !== undefined;
  const formattedPrice = !hasPrice
    ? 'Rate pending'
    : service.currency === 'INR'
      ? `₹${service.basePrice}`
      : `${service.currency} ${service.basePrice}`;
  const pricingUnit = !hasPrice
    ? ''
    : service.pricingModel === 'hourly'
      ? '/ hr'
      : service.pricingModel === 'unit_based'
        ? '/ unit'
        : '';

  return (
    <TouchableOpacity
      onPress={() => onPress(service)}
      activeOpacity={0.7}
      style={[styles.card, style]}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Service: ${service.name}, starting from ${formattedPrice}`}
    >
      <View style={styles.row}>
        {image ? <Image source={image} style={styles.thumb} resizeMode="cover" /> : null}
        <View style={styles.content}>
        <View style={styles.topInfo}>
          {service.categoryName ? (
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{service.categoryName}</Text>
            </View>
          ) : null}
          <Text style={styles.serviceName} numberOfLines={1} testID={`${testID}-name`}>
            {service.name}
          </Text>
          {service.shortDescription ? (
            <Text style={styles.description} numberOfLines={2}>
              {service.shortDescription}
            </Text>
          ) : null}
        </View>

        <View style={styles.footerRow}>
          <View style={styles.durationBadge}>
            <Text style={styles.durationText}>{service.estimatedDurationMinutes} mins</Text>
          </View>
          <View style={styles.priceContainer}>
            <Text style={styles.priceText} testID={`${testID}-price`}>
              {formattedPrice}
            </Text>
            {pricingUnit ? <Text style={styles.pricingUnit}>{pricingUnit}</Text> : null}
          </View>
        </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#1746A2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    backgroundColor: colors.charcoal[100],
    marginRight: 14,
  },
  content: {
    flex: 1,
  },
  topInfo: {
    marginBottom: 12,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[100],
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  categoryBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  serviceName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  description: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.charcoal[100],
    paddingTop: 10,
  },
  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  durationText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.charcoal[600],
    fontWeight: typography.weights.medium,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceText: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  pricingUnit: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginLeft: 3,
  },
});
