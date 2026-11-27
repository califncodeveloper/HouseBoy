import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../src/hooks/useAuth';
import {
  useAcceptWorkerOfferMutation,
  useRejectWorkerOfferMutation,
  useWorkerOffersQuery,
} from '../../../src/hooks/useWorkerQueries';
import { extractWorkerApiError } from '../../../src/services/worker.service';
import {
  EmptyState,
  ErrorState,
  HBAlert,
  HBButton,
  HBTextInput,
  LoadingSkeleton,
  WorkerOfferCard,
} from '../../../src/components';
import { colors } from '../../../src/theme/colors';

export default function WorkerOffersScreen() {
  const router = useRouter();
  const { isWorkerApproved } = useAuth();

  const {
    data: offersResult,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useWorkerOffersQuery(isWorkerApproved);

  const acceptMutation = useAcceptWorkerOfferMutation();
  const rejectMutation = useRejectWorkerOfferMutation();

  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectingBookingId, setRejectingBookingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const offers = offersResult?.items ?? [];

  const handleAccept = (bookingId: string) => {
    setFeedbackMessage(null);
    Alert.alert(
      'Accept Booking Offer',
      'Are you sure you want to accept this booking offer? You will be committed to perform the service at the scheduled time.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          style: 'default',
          onPress: async () => {
            setActiveBookingId(bookingId);
            try {
              const accepted = await acceptMutation.mutateAsync(bookingId);
              setFeedbackMessage({
                type: 'success',
                text: `Successfully accepted booking #${accepted.bookingReference}!`,
              });
            } catch (err) {
              const errMsg = extractWorkerApiError(err, 'Failed to accept offer.');
              setFeedbackMessage({
                type: 'error',
                text: errMsg,
              });
            } finally {
              setActiveBookingId(null);
            }
          },
        },
      ]
    );
  };

  const handleOpenReject = (bookingId: string) => {
    setRejectingBookingId(bookingId);
    setRejectionReason('');
    setRejectionError(null);
    setRejectModalVisible(true);
  };

  const handleConfirmReject = async () => {
    if (!rejectingBookingId) return;
    const cleanReason = rejectionReason.trim();
    if (!cleanReason || cleanReason.length < 5) {
      setRejectionError('Please provide a reason with at least 5 characters.');
      return;
    }

    try {
      await rejectMutation.mutateAsync({
        bookingId: rejectingBookingId,
        reason: cleanReason,
      });
      setRejectModalVisible(false);
      setRejectingBookingId(null);
      setFeedbackMessage({
        type: 'success',
        text: 'Offer rejected. The booking has been returned to the dispatch queue.',
      });
    } catch (err) {
      setRejectionError(extractWorkerApiError(err, 'Failed to reject offer.'));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>New Offers</Text>
          <Text style={styles.subtitle}>
            {offers.length === 1
              ? '1 booking offer available'
              : `${offers.length} booking offers available`}
          </Text>
        </View>
      </View>

      {/* Main Body */}
      <View style={styles.content}>
        {feedbackMessage && (
          <HBAlert
            type={feedbackMessage.type}
            message={feedbackMessage.text}
            style={styles.alert}
          />
        )}

        {!isWorkerApproved ? (
          <ErrorState
            title="Account Pending Approval"
            message="Your worker account is not approved yet. Only approved workers can view and accept booking offers."
            onRetry={() => router.replace('/(worker)' as never)}
          />
        ) : isLoading ? (
          <View style={styles.skeletonContainer}>
            <LoadingSkeleton height={140} style={{ marginBottom: 12 }} />
            <LoadingSkeleton height={140} style={{ marginBottom: 12 }} />
            <LoadingSkeleton height={140} />
          </View>
        ) : isError ? (
          <ErrorState
            title="Failed to Load Offers"
            message={extractWorkerApiError(error, 'Could not retrieve your offers.')}
            onRetry={() => refetch()}
          />
        ) : (
          <FlatList
            data={offers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <WorkerOfferCard
                offer={item}
                onAccept={handleAccept}
                onReject={handleOpenReject}
                isAccepting={acceptMutation.isPending && activeBookingId === item.id}
                isRejecting={rejectMutation.isPending && rejectingBookingId === item.id}
              />
            )}
            contentContainerStyle={offers.length === 0 ? styles.emptyList : styles.list}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => void refetch()}
                colors={[colors.primary.DEFAULT]}
                tintColor={colors.primary.DEFAULT}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon="⚡"
                title="No Pending Offers"
                description="You have no pending booking offers right now. Keep your working schedule active to receive new assignments!"
                actionTitle="Check Schedule"
                onAction={() => router.navigate('/(worker)/(tabs)/availability' as never)}
              />
            }
          />
        )}
      </View>

      {/* Rejection Modal */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Decline Booking Offer</Text>
            <Text style={styles.modalSubtitle}>
              Please explain why you cannot take this job. Your reason helps our dispatch team reassign the order.
            </Text>

            {rejectionError && (
              <HBAlert type="error" message={rejectionError} style={styles.modalAlert} />
            )}

            <HBTextInput
              label="Reason for Rejection *"
              placeholder="e.g. Schedule conflict, distance too far, outside service scope..."
              value={rejectionReason}
              onChangeText={(text) => {
                setRejectionReason(text);
                setRejectionError(null);
              }}
              multiline
              numberOfLines={3}
              style={styles.modalInput}
              testID="reject-reason-input"
            />

            <View style={styles.modalActions}>
              <HBButton
                title="Cancel"
                variant="outline"
                onPress={() => setRejectModalVisible(false)}
                style={styles.modalBtn}
                disabled={rejectMutation.isPending}
              />
              <HBButton
                title="Decline Offer"
                variant="danger"
                onPress={handleConfirmReject}
                loading={rejectMutation.isPending}
                style={styles.modalBtn}
                testID="confirm-reject-btn"
              />
            </View>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 14,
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
  },
  content: {
    flex: 1,
  },
  alert: {
    marginHorizontal: 16,
    marginTop: 12,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  modalAlert: {
    marginBottom: 12,
  },
  modalInput: {
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
  },
});
