import React from 'react';
import { View, StyleSheet, type ViewStyle } from 'react-native';
import { HomeSectionHeader } from './HomeSectionHeader';
import { PopularServiceCard } from './PopularServiceCard';
import { LoadingSkeleton } from './LoadingSkeleton';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { usePopularServicesQuery } from '../hooks/useCustomerQueries';
import type { ServiceItem } from '../types/customer.types';

export interface PopularServicesSectionProps {
  onSelectService: (service: ServiceItem) => void;
  onViewAll?: () => void;
  style?: ViewStyle;
  testID?: string;
}

export const PopularServicesSection: React.FC<PopularServicesSectionProps> = ({
  onSelectService,
  onViewAll,
  style,
  testID = 'popular-services-section',
}) => {
  const { data: services = [], isLoading, isError, refetch } = usePopularServicesQuery();

  // Diagnostic: how many popular services loaded
  React.useEffect(() => {
    console.log(`[POPULAR SERVICES] count=${services.length}, isLoading=${isLoading}, isError=${isError}`);
    if (services.length > 0) {
      services.forEach((s, i) => console.log(`  [${i}] ${s.name} (slug=${s.slug}, id=${s.id})`));
    }
  }, [services, isLoading, isError]);

  return (
    <View style={[styles.container, style]} testID={testID}>
      <HomeSectionHeader
        title="Popular Services"
        subtitle="Most trusted services by homeowners"
        actionText={services.length > 3 ? 'View All' : undefined}
        onAction={onViewAll}
        testID={`${testID}-header`}
      />

      {isLoading ? (
        <View testID={`${testID}-skeleton-list`}>
          {[1, 2].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <LoadingSkeleton height={18} width="60%" style={styles.skeletonTitle} />
              <LoadingSkeleton height={14} width="90%" style={styles.skeletonDesc} />
              <View style={styles.skeletonFooter}>
                <LoadingSkeleton height={14} width="30%" />
                <LoadingSkeleton height={16} width="25%" />
              </View>
            </View>
          ))}
        </View>
      ) : isError ? (
        <ErrorState
          title="Could not load services"
          message="We couldn't retrieve popular services right now. Please try again."
          onRetry={() => refetch()}
          testID={`${testID}-error`}
        />
      ) : services.length === 0 ? (
        <EmptyState
          icon="🛠️"
          title="No Popular Services Yet"
          description="Verified home services will appear here once catalog items are published."
          actionTitle={onViewAll ? "Explore All" : undefined}
          onAction={onViewAll}
          testID={`${testID}-empty`}
        />
      ) : (
        <View testID={`${testID}-list`}>
          {services.map((svc) => (
            <PopularServiceCard
              key={svc.id}
              service={svc}
              onPress={onSelectService}
              testID={`${testID}-card-${svc.id}`}
            />
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E5EA',
    padding: 14,
    marginBottom: 10,
  },
  skeletonTitle: {
    marginBottom: 8,
  },
  skeletonDesc: {
    marginBottom: 14,
  },
  skeletonFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
    paddingTop: 10,
  },
});
