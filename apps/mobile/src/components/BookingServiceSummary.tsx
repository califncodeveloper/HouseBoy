import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { ServiceDetailItem } from '../types/customer.types';

export interface BookingServiceSummaryProps {
  service: ServiceDetailItem;
  bufferMinutes?: number;
  quantity?: number;
  onChangeQuantity?: (nextQuantity: number) => void;
  style?: ViewStyle;
  testID?: string;
}

export const BookingServiceSummary: React.FC<BookingServiceSummaryProps> = ({
  service,
  bufferMinutes,
  quantity = 1,
  onChangeQuantity,
  style,
  testID = 'booking-service-summary',
}) => {
  const pricing = service.currentPricing;
  const minHours = Math.max(1, Math.ceil((service.minimumDurationMinutes || 60) / 60));
  const effectiveQty =
    pricing?.pricingModel === 'hourly'
      ? Math.max(minHours, quantity)
      : pricing?.pricingModel === 'unit_based'
        ? Math.max(1, quantity)
        : 1;

  const currencySymbol = pricing?.currency === 'INR' ? '₹' : `${pricing?.currency ?? 'INR'} `;

  return (
    <View style={[styles.card, style]} testID={testID}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Selected Service</Text>
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>{service.category?.name ?? 'Service'}</Text>
        </View>
      </View>

      <Text style={styles.serviceName} testID={`${testID}-name`}>
        {service.name}
      </Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaText} testID={`${testID}-duration`}>
          ⏱️ Est. {service.estimatedDurationMinutes} mins
        </Text>
        {typeof bufferMinutes === 'number' ? (
          <Text style={styles.metaText} testID={`${testID}-buffer`}>
            • Buffer: {bufferMinutes} mins
          </Text>
        ) : null}
      </View>

      {pricing ? (
        <Text style={styles.priceText} testID={`${testID}-price`}>
          {currencySymbol}
          {pricing.basePrice}
          {pricing.pricingModel === 'hourly'
            ? ' / hr'
            : pricing.pricingModel === 'unit_based'
              ? ' / unit'
              : ' (Fixed Rate)'}
        </Text>
      ) : (
        <View style={styles.pendingBadge} testID={`${testID}-pricing-pending`}>
          <Text style={styles.pendingText}>
            ⏳ Pricing pending approval — you can still check availability and review scheduling.
          </Text>
        </View>
      )}

      {pricing &&
      (pricing.pricingModel === 'hourly' || pricing.pricingModel === 'unit_based') &&
      onChangeQuantity ? (
        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>
            {pricing.pricingModel === 'hourly' ? 'Hours:' : 'Units:'}
          </Text>
          <View style={styles.qtyControls}>
            <TouchableOpacity
              onPress={() =>
                onChangeQuantity(
                  Math.max(pricing.pricingModel === 'hourly' ? minHours : 1, effectiveQty - 1)
                )
              }
              style={styles.qtyBtn}
              testID="qty-decrease-button"
            >
              <Text style={styles.qtyBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.qtyValue} testID="qty-value">
              {effectiveQty}
            </Text>
            <TouchableOpacity
              onPress={() => onChangeQuantity(Math.min(24, effectiveQty + 1))}
              style={styles.qtyBtn}
              testID="qty-increase-button"
            >
              <Text style={styles.qtyBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  categoryBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryText: {
    fontFamily: typography.fonts.body,
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
  },
  serviceName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  metaText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  priceText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
    marginTop: 8,
  },
  pendingBadge: {
    marginTop: 10,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  pendingText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#92400E',
    lineHeight: 17,
  },
  qtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  qtyLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
    fontWeight: typography.weights.medium,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    fontSize: 18,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  qtyValue: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    minWidth: 24,
    textAlign: 'center',
  },
});
