import React from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { NotificationDto } from '@house-boy/shared';
import {
  useNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} from '../hooks/useNotificationQueries';
import { Glyph } from './Glyph';

export interface NotificationCenterModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigateToBooking?: (bookingId: string) => void;
  testID?: string;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  visible,
  onClose,
  onNavigateToBooking,
  testID = 'notification-center-modal',
}) => {
  const { data, isLoading, isError, refetch, isRefetching } = useNotificationsQuery(
    { page: 1, limit: 30 },
    visible
  );
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const handleNotificationPress = (item: NotificationDto) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    const bookingId = item.metadata?.bookingId;
    if (bookingId && typeof bookingId === 'string' && onNavigateToBooking) {
      onClose();
      onNavigateToBooking(bookingId);
    }
  };

  const handleMarkAllRead = () => {
    if (unreadCount > 0) {
      markAllReadMutation.mutate();
    }
  };

  const onRefresh = async () => {
    await refetch();
  };

  const renderItem = ({ item }: { item: NotificationDto }) => {
    const timeFormatted = new Date(item.createdAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <TouchableOpacity
        style={[styles.itemContainer, !item.isRead && styles.unreadItem]}
        onPress={() => handleNotificationPress(item)}
        activeOpacity={0.7}
        testID={`notification-item-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}, ${item.isRead ? 'read' : 'unread'}`}
      >
        <View style={styles.itemHeader}>
          <Text style={[styles.itemTitle, !item.isRead && styles.unreadText]}>
            {item.title}
          </Text>
          <Text style={styles.itemTime}>{timeFormatted}</Text>
        </View>
        <Text style={styles.itemMessage}>{item.message}</Text>
        {!item.isRead && <View style={styles.unreadDot} />}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      testID={testID}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Notifications</Text>
              {unreadCount > 0 && (
                <Text style={styles.subtitle}>{unreadCount} unread alert{unreadCount > 1 ? 's' : ''}</Text>
              )}
            </View>
            <View style={styles.headerActions}>
              {unreadCount > 0 && (
                <TouchableOpacity
                  onPress={handleMarkAllRead}
                  style={styles.markAllButton}
                  accessibilityRole="button"
                  accessibilityLabel="Mark all as read"
                  testID="mark-all-read-button"
                >
                  <Text style={styles.markAllText}>Mark all read</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Close notifications"
                testID="close-notifications-button"
              >
                <Text style={styles.closeText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* List or States */}
          {isLoading && !isRefetching ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="small" color={colors.primary.DEFAULT} />
              <Text style={styles.loadingText}>Loading alerts...</Text>
            </View>
          ) : isError ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyText}>Unable to load alerts.</Text>
              <TouchableOpacity
                onPress={() => refetch()}
                style={styles.retryButton}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : notifications.length === 0 ? (
            <View style={styles.centerBox}>
              <Glyph style={styles.emptyIcon}>🔔</Glyph>
              <Text style={styles.emptyText}>No notifications yet</Text>
              <Text style={styles.emptySubtext}>You will receive alerts here about your bookings.</Text>
            </View>
          ) : (
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              refreshControl={
                <RefreshControl
                  refreshing={isRefetching}
                  onRefresh={onRefresh}
                  tintColor={colors.primary.DEFAULT}
                />
              }
              contentContainerStyle={styles.listContent}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    minHeight: '40%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  subtitle: {
    fontSize: typography.sizes.xs,
    color: colors.primary.DEFAULT,
    marginTop: 2,
    fontWeight: typography.weights.semibold,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markAllButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markAllText: {
    fontSize: typography.sizes.xs,
    color: colors.primary.DEFAULT,
    fontWeight: typography.weights.semibold,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.charcoal[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    fontWeight: typography.weights.bold,
    color: colors.text.secondary,
  },
  listContent: {
    paddingVertical: 8,
  },
  itemContainer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.charcoal[100],
    position: 'relative',
  },
  unreadItem: {
    backgroundColor: 'rgba(23, 70, 162, 0.05)',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    flex: 1,
    marginRight: 8,
  },
  unreadText: {
    color: colors.primary.DEFAULT,
  },
  itemTime: {
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
  },
  itemMessage: {
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  unreadDot: {
    position: 'absolute',
    top: 18,
    left: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary.DEFAULT,
  },
  centerBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 8,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
  },
  emptySubtext: {
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 4,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: colors.primary.DEFAULT,
    borderRadius: 8,
  },
  retryText: {
    fontSize: typography.sizes.xs,
    color: colors.white,
    fontWeight: typography.weights.semibold,
  },
});
