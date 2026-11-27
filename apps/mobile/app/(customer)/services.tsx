import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PopularServiceCard,
  ServiceSearchBar,
  HBButton,
} from '../../src/components';
import {
  useServicesQuery,
  useServiceDetailQuery,
  useServiceCategoriesQuery,
} from '../../src/hooks/useCustomerQueries';
import type { ServiceItem } from '../../src/types/customer.types';

export default function CustomerServicesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    category?: string;
    name?: string;
    service?: string;
    q?: string;
  }>();

  const paramsKey = `${params.q ?? ''}|${params.category ?? ''}|${params.service ?? ''}`;
  const [prevParamsKey, setPrevParamsKey] = useState(paramsKey);
  const [searchInput, setSearchInput] = useState(params.q ?? '');
  const [activeQuery, setActiveQuery] = useState(params.q ?? '');
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(params.category);
  const [selectedServiceSlug, setSelectedServiceSlug] = useState<string | undefined>(params.service);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (paramsKey !== prevParamsKey) {
    setPrevParamsKey(paramsKey);
    setSearchInput(params.q ?? '');
    setActiveQuery(params.q ?? '');
    setSelectedCategory(params.category);
    setSelectedServiceSlug(params.service);
  }

  const { data: categories = [] } = useServiceCategoriesQuery();

  const {
    data: servicesResult,
    isLoading: isListLoading,
    isError: isListError,
    refetch: refetchList,
  } = useServicesQuery(
    {
      category: selectedCategory,
      q: activeQuery.trim() || undefined,
      limit: 50,
    },
    !selectedServiceSlug
  );

  const {
    data: serviceDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useServiceDetailQuery(selectedServiceSlug);

  const services = servicesResult?.items ?? [];

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    if (selectedServiceSlug) {
      await refetchDetail();
    } else {
      await refetchList();
    }
    setIsRefreshing(false);
  }, [selectedServiceSlug, refetchDetail, refetchList]);

  const handleSearchSubmit = (query: string) => {
    setSelectedServiceSlug(undefined);
    setActiveQuery(query.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveQuery('');
  };

  const handleSelectService = (svc: ServiceItem) => {
    const target = svc.slug || svc.id;
    console.log(`[NAV] services list -> /(customer)/services/[id]`, { id: target, name: svc.name });
    router.push({
      pathname: '/(customer)/services/[id]' as never,
      params: { id: target },
    } as never);
  };

  const handleBack = () => {
    if (selectedServiceSlug && !params.service) {
      setSelectedServiceSlug(undefined);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)');
    }
  };

  const activeCategoryName =
    categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory)?.name ||
    params.name;

  const title = selectedServiceSlug
    ? serviceDetail?.name || params.name || 'Service Details'
    : activeCategoryName ||
    (activeQuery ? `Search: "${activeQuery}"` : 'All Services');

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back"
          testID="services-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.headerSubtitle}>
            {selectedServiceSlug ? 'Service Details' : 'Service Catalogue'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary.DEFAULT]}
            tintColor={colors.primary.DEFAULT}
          />
        }
        testID="customer-services-screen"
      >
        {selectedServiceSlug ? (
          isDetailLoading ? (
            <View testID="service-detail-skeleton">
              <LoadingSkeleton height={24} width="70%" style={styles.skeletonGap} />
              <LoadingSkeleton height={16} width="100%" style={styles.skeletonGap} />
              <LoadingSkeleton height={120} width="100%" style={styles.skeletonGap} />
            </View>
          ) : isDetailError ? (
            <ErrorState
              title="Could not load service details"
              message="We encountered an issue fetching this service. Please try again."
              onRetry={() => refetchDetail()}
              testID="service-detail-error"
            />
          ) : !serviceDetail ? (
            <EmptyState
              icon="🔍"
              title="Service Not Found"
              description="This service is currently unavailable or inactive."
              actionTitle="Browse All Services"
              onAction={() => setSelectedServiceSlug(undefined)}
              testID="service-detail-empty"
            />
          ) : (
            <View style={styles.detailCard} testID="service-detail-card">
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{serviceDetail.category.name}</Text>
              </View>
              <Text style={styles.detailTitle}>{serviceDetail.name}</Text>
              {serviceDetail.shortDescription ? (
                <Text style={styles.detailShortDesc}>{serviceDetail.shortDescription}</Text>
              ) : null}

              <View style={styles.metaRow}>
                <View style={styles.metaBox}>
                  <Text style={styles.metaLabel}>Estimated Duration</Text>
                  <Text style={styles.metaValue}>
                    {serviceDetail.estimatedDurationMinutes} mins
                  </Text>
                </View>
                <View style={styles.metaBox}>
                  <Text style={styles.metaLabel}>Pricing</Text>
                  <Text style={styles.metaValue}>
                    {serviceDetail.currentPricing
                      ? `${serviceDetail.currentPricing.currency === 'INR' ? '₹' : `${serviceDetail.currentPricing.currency} `}${serviceDetail.currentPricing.basePrice}${serviceDetail.currentPricing.pricingModel === 'hourly'
                        ? ' / hr'
                        : serviceDetail.currentPricing.pricingModel === 'unit_based'
                          ? ' / unit'
                          : ''
                      }`
                      : 'Rate pending'}
                  </Text>
                </View>
              </View>

              {serviceDetail.description ? (
                <View style={styles.descriptionSection}>
                  <Text style={styles.sectionLabel}>Scope of Work</Text>
                  <Text style={styles.descriptionText}>{serviceDetail.description}</Text>
                </View>
              ) : null}

              {serviceDetail.currentPricing ? (
                <HBButton
                  title="Book This Service"
                  variant="primary"
                  size="lg"
                  onPress={() =>
                    router.push({
                      pathname: '/(customer)/book' as never,
                      params: {
                        serviceId: serviceDetail.id,
                        serviceSlug: serviceDetail.slug,
                      },
                    } as never)
                  }
                  style={styles.returnButton}
                  testID="service-book-now-button"
                />
              ) : (
                <View style={styles.ratePendingBanner} testID="service-rate-pending-banner">
                  <Text style={styles.ratePendingTitle}>Rate Pending</Text>
                  <Text style={styles.ratePendingText}>
                    Pricing for this service has not been published yet. Booking will be enabled once the rate is confirmed.
                  </Text>
                </View>
              )}

              <HBButton
                title="Browse All Services"
                variant="outline"
                size="md"
                onPress={() => setSelectedServiceSlug(undefined)}
                style={styles.returnButton}
              />
            </View>
          )
        ) : (
          <>
            <View style={styles.searchWrap}>
              <ServiceSearchBar
                value={searchInput}
                onChangeText={setSearchInput}
                onSearch={handleSearchSubmit}
                onClear={handleClearSearch}
                testID="services-search-bar"
              />
            </View>

            {categories.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChips}
                testID="services-category-filters"
              >
                <TouchableOpacity
                  onPress={() => setSelectedCategory(undefined)}
                  style={[styles.chip, !selectedCategory && styles.chipActive]}
                >
                  <Text style={[styles.chipText, !selectedCategory && styles.chipTextActive]}>
                    All
                  </Text>
                </TouchableOpacity>
                {categories.map((cat) => {
                  const isActive = selectedCategory === cat.slug || selectedCategory === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setSelectedCategory(isActive ? undefined : cat.slug)}
                      style={[styles.chip, isActive && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            {isListLoading ? (
              <View testID="services-list-skeleton">
                {[1, 2, 3].map((i) => (
                  <LoadingSkeleton key={i} height={110} width="100%" style={styles.skeletonGap} />
                ))}
              </View>
            ) : isListError ? (
              <ErrorState
                title="Could not load services"
                message="We encountered an issue fetching the service catalogue. Please try again."
                onRetry={() => refetchList()}
                testID="services-list-error"
              />
            ) : services.length === 0 ? (
              <EmptyState
                icon="🛠️"
                title={activeQuery || selectedCategory ? 'No Matching Services' : 'Catalog Launching Soon'}
                description={
                  activeQuery || selectedCategory
                    ? 'Try clearing your search or selecting a different category.'
                    : 'The approved House Boy service catalogue will appear here once published.'
                }
                actionTitle={activeQuery || selectedCategory ? 'Clear Filters' : 'Back to Home'}
                onAction={() => {
                  if (activeQuery || selectedCategory) {
                    setSearchInput('');
                    setActiveQuery('');
                    setSelectedCategory(undefined);
                  } else {
                    router.push('/(customer)/(tabs)');
                  }
                }}
                testID="services-empty-state"
              />
            ) : (
              <View testID="services-list">
                {services.map((svc) => (
                  <PopularServiceCard
                    key={svc.id}
                    service={svc}
                    onPress={handleSelectService}
                    testID={`service-card-${svc.id}`}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  backIcon: {
    fontSize: 22,
    color: colors.text.primary,
  },
  headerTitles: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  searchWrap: {
    marginBottom: 12,
  },
  filterChips: {
    paddingBottom: 12,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  chipText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
  },
  chipTextActive: {
    color: colors.white,
  },
  skeletonGap: {
    marginBottom: 12,
    borderRadius: 16,
  },
  detailCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary[50],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  categoryBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  detailTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  detailShortDesc: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  metaBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 12,
  },
  metaLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  metaValue: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  descriptionSection: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
  },
  sectionLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 6,
  },
  descriptionText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  returnButton: {
    marginTop: 12,
  },
  ratePendingBanner: {
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  ratePendingTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: '#92400E',
    marginBottom: 4,
  },
  ratePendingText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#92400E',
    lineHeight: 18,
  },
});
