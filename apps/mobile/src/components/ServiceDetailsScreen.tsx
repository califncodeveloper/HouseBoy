import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  RefreshControl,
  type ViewStyle,
} from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBButton } from './HBButton';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import type { ServiceDetailItem } from '../types/customer.types';
import { Glyph } from './Glyph';
import { getServiceImage } from '../constants/serviceImages';

export interface ServiceDetailsScreenProps {
  service: ServiceDetailItem | null | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onBookNow?: (service: ServiceDetailItem) => void;
  onBack?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const ServiceDetailsScreen: React.FC<ServiceDetailsScreenProps> = ({
  service,
  isLoading,
  isError,
  onRetry,
  onRefresh,
  isRefreshing = false,
  onBookNow,
  onBack,
  style,
  testID = 'service-details-screen',
}) => {
  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, style]} testID={`${testID}-skeleton`}>
        <LoadingSkeleton height={32} width="60%" style={styles.skeletonGap} />
        <LoadingSkeleton height={20} width="40%" style={styles.skeletonGap} />
        <LoadingSkeleton height={140} width="100%" style={styles.skeletonGap} />
        <LoadingSkeleton height={180} width="100%" style={styles.skeletonGap} />
      </View>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title="Could not load service details"
        message="We encountered an issue fetching this service. Please check your connection and try again."
        onRetry={onRetry}
        testID={`${testID}-error`}
      />
    );
  }

  if (!service) {
    return (
      <EmptyState
        icon="🔍"
        title="Service Not Found"
        description="This service is currently unavailable or inactive."
        actionTitle="Go Back"
        onAction={onBack}
        testID={`${testID}-empty`}
      />
    );
  }

  const currentPricing = service.currentPricing;
  const hasApprovedPricing = Boolean(currentPricing && typeof currentPricing.basePrice === 'number');

  const formatPricingDisplay = () => {
    if (!hasApprovedPricing || !currentPricing) {
      return 'Rate pending';
    }
    const currencySymbol = currentPricing.currency === 'INR' ? '₹' : `${currentPricing.currency} `;
    const rateText = `${currencySymbol}${currentPricing.basePrice}`;
    if (currentPricing.pricingModel === 'hourly') {
      return `${rateText} / hr`;
    }
    if (currentPricing.pricingModel === 'unit_based') {
      return `${rateText} / unit`;
    }
    return `${rateText} (fixed)`;
  };

  const getPricingModelLabel = () => {
    if (!currentPricing?.pricingModel) return 'Standard';
    if (currentPricing.pricingModel === 'hourly') return 'Hourly Rate';
    if (currentPricing.pricingModel === 'fixed') return 'Fixed Price';
    if (currentPricing.pricingModel === 'unit_based') return 'Unit Based';
    return currentPricing.pricingModel;
  };

  const heroImage = getServiceImage(service.slug, service.category?.slug);

  return (
    <View style={styles.screen}>
    <ScrollView
      contentContainerStyle={[styles.container, style]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        ) : undefined
      }
      testID={testID}
    >
      {heroImage ? (
        <View style={styles.hero} testID={`${testID}-hero`}>
          <Image source={heroImage} style={styles.heroImage} resizeMode="contain" accessibilityLabel={service.name} />
        </View>
      ) : null}
      <View style={styles.contentCard} testID={`${testID}-card`}>
        {/* Category Pill */}
        {service.category?.name ? (
          <View style={styles.categoryPill} testID={`${testID}-category-badge`}>
            <Text style={styles.categoryText}>{service.category.name}</Text>
          </View>
        ) : null}

        {/* Service Name */}
        <Text style={styles.serviceName} testID={`${testID}-name`}>
          {service.name}
        </Text>

        {/* Short Description */}
        {service.shortDescription ? (
          <Text style={styles.shortDescription} testID={`${testID}-short-desc`}>
            {service.shortDescription}
          </Text>
        ) : null}

        {/* Key Metrics Row: Duration, Min Duration, Pricing Model */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Estimated Duration</Text>
            <Text style={styles.metricValue} testID={`${testID}-estimated-duration`}>
              {service.estimatedDurationMinutes ?? '—'} mins
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Minimum Duration</Text>
            <Text style={styles.metricValue} testID={`${testID}-minimum-duration`}>
              {service.minimumDurationMinutes ?? service.estimatedDurationMinutes ?? '—'} mins
            </Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Pricing Model</Text>
            <Text style={styles.metricValue} testID={`${testID}-pricing-model`}>
              {getPricingModelLabel()}
            </Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Pricing</Text>
            <Text
              style={[
                styles.metricValue,
                hasApprovedPricing ? styles.priceHighlighted : styles.pricePending,
              ]}
              testID={`${testID}-price`}
            >
              {formatPricingDisplay()}
            </Text>
          </View>
        </View>

        {/* Scope of Work / Full Description */}
        <View style={styles.sectionDivider} />
        <View style={styles.sectionContainer} testID={`${testID}-scope-section`}>
          <Text style={styles.sectionHeading}>Service Scope & Included Work</Text>
          <Text style={styles.descriptionText} testID={`${testID}-full-description`}>
            {service.description ||
              service.shortDescription ||
              'Standard service checklist delivered by vetted, professional home care personnel.'}
          </Text>
        </View>

        {/* Pricing-pending notice (approved pricing uses the sticky bar below) */}
        {!hasApprovedPricing ? (
          <View style={styles.pricingUnavailableBanner} testID="service-rate-pending-banner">
            <View style={styles.bannerHeaderRow}>
              <Glyph style={styles.bannerIcon}>⚠️</Glyph>
              <Text style={styles.bannerTitle}>Pricing Pending Approval</Text>
            </View>
            <Text style={styles.bannerMessage}>
              Approved pricing for this service has not been published yet. You can explore
              available dates and time slots, though final booking confirmation requires
              approved pricing and online prepaid payment.
            </Text>
            <HBButton
              title="Book Service (Check Availability)"
              variant="primary"
              size="lg"
              onPress={() => onBookNow?.(service)}
              style={styles.disabledBookButton}
              testID="service-book-now-button"
            />
          </View>
        ) : null}

        {/* Back Button */}
        {onBack ? (
          <HBButton
            title="← Back to Services"
            variant="outline"
            size="md"
            onPress={onBack}
            style={styles.backButton}
            testID="service-detail-back-button"
          />
        ) : null}
      </View>
    </ScrollView>
    {hasApprovedPricing ? (
      <View style={styles.stickyBar} testID="service-sticky-bar">
        <View>
          <Text style={styles.stickyLabel}>Total</Text>
          <Text style={styles.stickyPrice}>{formatPricingDisplay()}</Text>
        </View>
        <HBButton
          title="Book Service"
          variant="primary"
          size="lg"
          onPress={() => onBookNow?.(service)}
          style={styles.stickyButton}
          testID="service-book-now-button"
        />
      </View>
    ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { borderRadius: 16, marginBottom: 12, overflow: 'hidden', backgroundColor: '#EAEAEA' },
  heroImage: { width: '100%', height: 280 },
  stickyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stickyLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  stickyPrice: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  stickyButton: { flex: 1 },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    padding: 16,
  },
  skeletonGap: {
    marginBottom: 14,
    borderRadius: 12,
  },
  contentCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  categoryPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary[50],
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  categoryText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  serviceName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  shortDescription: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  metricCard: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  metricValue: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  priceHighlighted: {
    color: colors.primary.DEFAULT,
  },
  pricePending: {
    color: '#92400E',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 14,
  },
  sectionContainer: {
    marginBottom: 16,
  },
  sectionHeading: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  descriptionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 22,
  },
  bookingActionContainer: {
    marginTop: 12,
  },
  pricingUnavailableBanner: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  bannerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  bannerIcon: {
    fontSize: 16,
  },
  bannerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: '#92400E',
  },
  bannerMessage: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#92400E',
    lineHeight: 18,
    marginBottom: 12,
  },
  disabledBookButton: {
    opacity: 0.6,
  },
  backButton: {
    marginTop: 14,
  },
});
