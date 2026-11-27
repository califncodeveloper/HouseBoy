import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useWorkerJobsListQuery,
} from '../../../src/hooks/useWorkerQueries';
import { extractWorkerApiError } from '../../../src/services/worker.service';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  WorkerJobCard,
} from '../../../src/components';
import { colors } from '../../../src/theme/colors';

type JobFilterKey = 'upcoming' | 'in_progress' | 'completed' | 'cancelled';

const FILTER_TABS: { key: JobFilterKey; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function WorkerJobsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string }>();
  const initialFilter: JobFilterKey =
    params.filter === 'in_progress' ||
    params.filter === 'completed' ||
    params.filter === 'cancelled'
      ? params.filter
      : 'upcoming';

  const [activeFilter, setActiveFilter] = useState<JobFilterKey>(initialFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const { isWorkerApproved } = useAuth();

  const {
    data: jobsResult,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useWorkerJobsListQuery(activeFilter, undefined, currentPage, isWorkerApproved);

  const jobs = jobsResult?.items ?? [];
  const pagination = jobsResult?.pagination;

  const handleJobPress = (bookingId: string) => {
    router.push(`/(worker)/booking-detail?id=${encodeURIComponent(bookingId)}`);
  };

  const handleFilterChange = (filter: JobFilterKey) => {
    setActiveFilter(filter);
    setCurrentPage(1);
  };

  const handleLoadMore = () => {
    if (pagination && pagination.hasNextPage && !isLoading && !isRefetching) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const renderEmptyMessage = () => {
    switch (activeFilter) {
      case 'upcoming':
        return {
          title: 'No Upcoming Jobs',
          desc: 'You have no upcoming jobs right now. Check new booking offers to accept jobs!',
        };
      case 'in_progress':
        return {
          title: 'No Active Jobs',
          desc: 'You are not currently executing any service job.',
        };
      case 'completed':
        return {
          title: 'No Completed Jobs',
          desc: 'Finished service jobs will be recorded here in your completed history.',
        };
      case 'cancelled':
        return {
          title: 'No Cancelled Jobs',
          desc: 'Any cancelled orders will be archived here.',
        };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>My Jobs</Text>
        <Text style={styles.subtitle}>Manage accepted jobs, active service tasks & history</Text>

        {/* Filter Pills */}
        <View style={styles.filterBar} testID="job-filter-bar">
          {FILTER_TABS.map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => handleFilterChange(tab.key)}
                activeOpacity={0.7}
                testID={`job-filter-${tab.key}`}
              >
                <Text
                  style={[styles.filterPillText, isActive && styles.filterPillTextActive]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Main Body */}
      <View style={styles.content}>
        {!isWorkerApproved ? (
          <ErrorState
            title="Account Pending Approval"
            message="Your worker profile is not approved yet. Only approved workers can access jobs."
            onRetry={() => router.replace('/(worker)' as never)}
          />
        ) : isLoading && !isRefetching ? (
          <View style={styles.skeletonContainer}>
            <LoadingSkeleton height={110} style={{ marginBottom: 12 }} />
            <LoadingSkeleton height={110} style={{ marginBottom: 12 }} />
            <LoadingSkeleton height={110} />
          </View>
        ) : isError ? (
          <ErrorState
            title="Failed to Load Jobs"
            message={extractWorkerApiError(error, 'Could not retrieve your jobs.')}
            onRetry={() => refetch()}
          />
        ) : (
          <FlatList
            data={jobs}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <WorkerJobCard job={item} onPress={handleJobPress} />
            )}
            contentContainerStyle={jobs.length === 0 ? styles.emptyList : styles.list}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  setCurrentPage(1);
                  void refetch();
                }}
                colors={[colors.primary.DEFAULT]}
                tintColor={colors.primary.DEFAULT}
              />
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              pagination?.hasNextPage ? (
                <View style={styles.loadingMore}>
                  <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              <EmptyState
                icon="📋"
                title={renderEmptyMessage().title}
                description={renderEmptyMessage().desc}
                actionTitle={activeFilter === 'upcoming' ? 'View Offers' : undefined}
                onAction={
                  activeFilter === 'upcoming'
                    ? () => router.navigate('/(worker)/(tabs)/offers' as never)
                    : undefined
                }
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 12,
  },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterPillActive: {
    backgroundColor: colors.primary.DEFAULT,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  list: {
    padding: 16,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  skeletonContainer: {
    padding: 16,
  },
  loadingMore: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
