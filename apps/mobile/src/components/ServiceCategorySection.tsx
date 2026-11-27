import React from 'react';
import { View, ScrollView, StyleSheet, type ViewStyle } from 'react-native';
import { HomeSectionHeader } from './HomeSectionHeader';
import { ServiceCategoryCard } from './ServiceCategoryCard';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { useServiceCategoriesQuery } from '../hooks/useCustomerQueries';
import type { ServiceCategory } from '../types/customer.types';

export interface ServiceCategorySectionProps {
  onSelectCategory: (category: ServiceCategory) => void;
  onViewAll?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const ServiceCategorySection: React.FC<ServiceCategorySectionProps> = ({
  onSelectCategory,
  onViewAll,
  style,
  testID = 'service-category-section',
}) => {
  const { data: categories = [], isLoading, isError, refetch } = useServiceCategoriesQuery();

  return (
    <View style={[styles.container, style]} testID={testID}>
      <HomeSectionHeader
        title="Explore Categories"
        subtitle="Professional home care services"
        actionText={categories.length > 4 ? 'See All' : undefined}
        onAction={onViewAll}
        testID={`${testID}-header`}
      />

      {isLoading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollList}
          testID={`${testID}-skeleton-list`}
        >
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <LoadingSkeleton variant="circle" height={48} width={48} style={styles.skeletonCircle} />
              <LoadingSkeleton height={14} width={70} style={styles.skeletonText} />
            </View>
          ))}
        </ScrollView>
      ) : isError ? (
        <ErrorState
          title="Could not load categories"
          message="We encountered an issue fetching available categories. Please try again."
          onRetry={() => refetch()}
          testID={`${testID}-error`}
        />
      ) : categories.length === 0 ? (
        <EmptyState
          icon="✨"
          title="Service Catalog Launching Soon"
          description="Our vetted home care service categories are being prepared. Check back shortly."
          actionTitle={onViewAll ? "Browse Services" : undefined}
          onAction={onViewAll}
          testID={`${testID}-empty`}
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollList}
          testID={`${testID}-list`}
        >
          {categories.map((cat) => (
            <ServiceCategoryCard
              key={cat.id}
              category={cat}
              onPress={onSelectCategory}
              testID={`${testID}-card-${cat.id}`}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  scrollList: {
    paddingVertical: 4,
  },
  skeletonCard: {
    width: 96,
    height: 104,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E5EA',
    marginRight: 10,
    alignItems: 'center',
    paddingVertical: 12,
    justifyContent: 'center',
  },
  skeletonCircle: {
    marginBottom: 10,
  },
  skeletonText: {
    borderRadius: 4,
  },
});
