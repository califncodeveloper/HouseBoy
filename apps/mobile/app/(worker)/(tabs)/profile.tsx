import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  WORKER_DOCUMENT_TYPES,
  WorkerOnboardingDisplayStatus,
  WorkerVerificationStatus,
  type WorkerDocumentTypeValue,
  type WorkerOnboardingDisplayStatusValue,
} from '@house-boy/shared';
import { useAuth } from '../../../src/hooks/useAuth';
import { UserRole } from '../../../src/types/auth.types';
import { useServicesQuery } from '../../../src/hooks/useCustomerQueries';
import {
  useUpdateWorkerProfileMutation,
  useUploadWorkerDocumentMutation,
  useWorkerProfileQuery,
  useWorkerVerificationStatusQuery,
} from '../../../src/hooks/useWorkerQueries';
import {
  extractWorkerApiError,
  validateWorkerDocumentClientSide,
} from '../../../src/services/worker.service';
import {
  HBAlert,
  HBButton,
  HBTextInput,
  LoadingSkeleton,
} from '../../../src/components';
import { colors } from '../../../src/theme/colors';
import { typography } from '../../../src/theme/typography';
import { Glyph } from '../../../src/components/Glyph';

const STATUS_BADGE_MAP: Record<
  WorkerOnboardingDisplayStatusValue,
  { label: string; bg: string; text: string }
> = {
  [WorkerOnboardingDisplayStatus.NOT_STARTED]: { label: 'Not Started', bg: '#F1F5F9', text: '#475569' },
  [WorkerOnboardingDisplayStatus.DRAFT]: { label: 'Draft', bg: '#FEF3C7', text: '#92400E' },
  [WorkerOnboardingDisplayStatus.SUBMITTED]: { label: 'Submitted', bg: '#DBEAFE', text: '#1E40AF' },
  [WorkerOnboardingDisplayStatus.UNDER_REVIEW]: { label: 'Under Review', bg: '#E0E7FF', text: '#3730A3' },
  [WorkerOnboardingDisplayStatus.APPROVED]: { label: 'Approved', bg: '#DCFCE7', text: '#166534' },
  [WorkerOnboardingDisplayStatus.REJECTED]: { label: 'Rejected', bg: '#FEE2E2', text: '#991B1B' },
  [WorkerOnboardingDisplayStatus.SUSPENDED]: { label: 'Suspended', bg: '#FEE2E2', text: '#7F1D1D' },
};

export default function WorkerProfileManagementScreen() {
  const router = useRouter();
  const { roles, setActiveRole, logout } = useAuth();
  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useWorkerProfileQuery(true);
  const { data: verificationStatus } = useWorkerVerificationStatusQuery(true);
  const { data: servicesResult } = useServicesQuery({ limit: 50 });
  const updateProfileMutation = useUpdateWorkerProfileMutation();
  const uploadDocumentMutation = useUploadWorkerDocumentMutation();

  const activeServices = useMemo(
    () => (servicesResult?.items ?? []).filter((s) => s.isActive !== false),
    [servicesResult?.items]
  );

  const [isEditing, setIsEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [experienceYears, setExperienceYears] = useState('0');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [docType, setDocType] = useState<WorkerDocumentTypeValue>('aadhaar');
  const [docNumber, setDocNumber] = useState('');

  const startEditing = () => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone ?? '');
      setBio(profile.bio ?? '');
      setExperienceYears(
        profile.experienceYears !== null && profile.experienceYears !== undefined
          ? String(profile.experienceYears)
          : '0'
      );
      setSelectedServiceIds(profile.services.map((s) => s.serviceId));
    }
    setIsEditing(true);
  };

  const handleSaveProfile = async () => {
    setFeedback(null);
    try {
      await updateProfileMutation.mutateAsync({
        fullName: fullName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        experienceYears: Number(experienceYears),
        serviceIds: selectedServiceIds,
      });
      setIsEditing(false);
      setFeedback({ type: 'success', message: 'Worker profile updated successfully.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractWorkerApiError(err, 'Failed to update worker profile.'),
      });
    }
  };

  const handleToggleAvailability = async (nextValue: boolean) => {
    setFeedback(null);
    try {
      await updateProfileMutation.mutateAsync({ isAvailable: nextValue });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: extractWorkerApiError(err, 'Could not update availability.'),
      });
    }
  };

  const handleWebDocumentUpload = (event: { target: { files?: FileList | null } }) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateWorkerDocumentClientSide({
      mimeType: file.type,
      fileSizeBytes: file.size,
    });
    if (!validation.valid) {
      setFeedback({ type: 'error', message: validation.error ?? 'Invalid file' });
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const contentBase64 = typeof reader.result === 'string' ? reader.result : '';
      if (!contentBase64) return;
      try {
        await uploadDocumentMutation.mutateAsync({
          documentType: docType,
          documentNumber: docNumber.trim() || undefined,
          fileName: file.name,
          mimeType: file.type as 'image/jpeg' | 'image/png' | 'application/pdf',
          fileSizeBytes: file.size,
          contentBase64,
        });
        setDocNumber('');
        setFeedback({
          type: 'success',
          message: 'Verification document uploaded securely for admin review.',
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          message: extractWorkerApiError(err, 'Document upload failed.'),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <LoadingSkeleton height={160} />
          <LoadingSkeleton height={140} />
        </View>
      </SafeAreaView>
    );
  }

  if (isError && !profile) {
    const isNotFound = (error as { response?: { status?: number } })?.response?.status === 404;
    if (isNotFound) {
      return (
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.centered}>
            <Text style={styles.emptyTitle}>Worker Onboarding Not Started</Text>
            <Text style={styles.emptySubtitle}>
              Complete the 5-step worker registration flow to submit your profile for verification.
            </Text>
            <HBButton
              title="Start Worker Onboarding"
              variant="primary"
              size="lg"
              onPress={() => router.replace('/(worker)/onboarding' as never)}
              testID="start-worker-onboarding-button"
            />
          </View>
        </SafeAreaView>
      );
    }
  }

  const displayStatus =
    verificationStatus?.displayStatus ??
    profile?.displayStatus ??
    WorkerOnboardingDisplayStatus.NOT_STARTED;
  const badge = STATUS_BADGE_MAP[displayStatus];
  const isApproved = profile?.verificationStatus === WorkerVerificationStatus.APPROVED;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Worker Profile</Text>
        <TouchableOpacity onPress={() => (isEditing ? setIsEditing(false) : startEditing())}>
          <Text style={styles.editText}>{isEditing ? 'Cancel' : 'Edit'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
        testID="worker-profile-management-screen"
      >
        {feedback ? (
          <HBAlert type={feedback.type} message={feedback.message} style={styles.alertBox} />
        ) : null}

        {/* Verification Status Banner */}
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.cardTitle}>Verification Status</Text>
            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.statusBadgeText, { color: badge.text }]}>{badge.label}</Text>
            </View>
          </View>

          {profile?.rejectionReason ? (
            <View style={styles.rejectionBox} testID="worker-rejection-reason">
              <Text style={styles.rejectionTitle}>Admin Feedback</Text>
              <Text style={styles.rejectionText}>{profile.rejectionReason}</Text>
            </View>
          ) : null}

          {isApproved ? (
            <>
              <View style={styles.availabilityRow}>
                <View>
                  <Text style={styles.infoLabel}>Available for Booking Offers</Text>
                  <Text style={styles.helperText}>
                    Toggle off when taking a break from new offers.
                  </Text>
                </View>
                <Switch
                  value={profile?.isAvailable ?? false}
                  onValueChange={(val) => {
                    void handleToggleAvailability(val);
                  }}
                />
              </View>

              <TouchableOpacity
                style={styles.manageScheduleButton}
                onPress={() => router.navigate('/(worker)/(tabs)/availability' as never)}
                testID="worker-manage-schedule-button"
              >
                <View>
                  <Text style={styles.manageScheduleTitle}>Manage Working Hours & Leave</Text>
                  <Text style={styles.manageScheduleSubtitle}>
                    Configure weekly schedule, breaks, and time off (Asia/Kolkata)
                  </Text>
                </View>
                <Text style={styles.chevron}>→</Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.helperText}>
              Only approved and verified workers can receive or accept booking offers.
            </Text>
          )}
        </View>

        {/* Rating & Performance (Stage 9.2) */}
        <View style={styles.card} testID="worker-rating-performance-card">
          <Text style={styles.cardTitle}>Rating & Performance</Text>
          <View style={styles.statusRow}>
            <Text style={styles.infoLabel}>Customer Rating</Text>
            <Text style={styles.boldSub} testID="worker-average-rating-text">
              {profile && profile.totalReviews > 0
                ? `★ ${profile.averageRating.toFixed(1)} (${profile.totalReviews} ${profile.totalReviews === 1 ? 'review' : 'reviews'})`
                : 'No reviews yet'}
            </Text>
          </View>
          <View style={[styles.statusRow, { marginTop: 8 }]}>
            <Text style={styles.infoLabel}>Total Completed Jobs</Text>
            <Text style={styles.boldSub}>
              {profile?.totalCompletedJobs ?? 0} jobs
            </Text>
          </View>
        </View>

        {/* Profile Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Personal & Professional Info</Text>
          {isEditing ? (
            <>
              <HBTextInput label="Full Name" value={fullName} onChangeText={setFullName} />
              <HBTextInput label="Phone Number" value={phone} onChangeText={setPhone} />
              <HBTextInput label="Professional Bio" value={bio} onChangeText={setBio} multiline />
              <HBTextInput
                label="Years of Experience"
                value={experienceYears}
                onChangeText={setExperienceYears}
                keyboardType="numeric"
              />
              <Text style={styles.infoLabel}>Service Skills</Text>
              <View style={styles.chipsWrap}>
                {activeServices.map((svc) => {
                  const selected = selectedServiceIds.includes(svc.id);
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() =>
                        setSelectedServiceIds((prev) =>
                          prev.includes(svc.id)
                            ? prev.filter((id) => id !== svc.id)
                            : [...prev, svc.id]
                        )
                      }
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {selected ? '✓ ' : ''}
                        {svc.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <HBButton
                title="Save Profile Changes"
                variant="primary"
                size="md"
                loading={updateProfileMutation.isPending}
                onPress={() => {
                  void handleSaveProfile();
                }}
              />
            </>
          ) : (
            <>
              <Text style={styles.infoLine}>Name: {profile?.fullName}</Text>
              <Text style={styles.infoLine}>Email: {profile?.email}</Text>
              <Text style={styles.infoLine}>Phone: {profile?.phone || 'Not set'}</Text>
              <Text style={styles.infoLine}>
                Experience: {profile?.experienceYears ?? 0} years
              </Text>
              <Text style={styles.infoLine}>Bio: {profile?.bio || 'Not provided'}</Text>
              <Text style={styles.infoLabel}>Selected Services</Text>
              <View style={styles.chipsWrap}>
                {(profile?.services ?? []).map((s) => (
                  <View key={s.id} style={styles.chip}>
                    <Text style={styles.chipText}>{s.serviceName}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Verification Documents */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Verification Documents ({profile?.documents.length ?? 0})
          </Text>
          {(profile?.documents ?? []).map((doc) => (
            <View key={doc.id} style={styles.docRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.docType}>{doc.documentType.replace(/_/g, ' ').toUpperCase()}</Text>
                {doc.maskedDocumentNumber ? (
                  <Text style={styles.helperText}>No: {doc.maskedDocumentNumber}</Text>
                ) : null}
                {doc.rejectionReason ? (
                  <Text style={styles.docRejection}>Reason: {doc.rejectionReason}</Text>
                ) : null}
              </View>
              <Text style={styles.docStatus}>{doc.status.toUpperCase()}</Text>
            </View>
          ))}

          {profile?.verificationStatus !== WorkerVerificationStatus.SUSPENDED && (
            <View style={styles.uploadSection}>
              <Text style={styles.infoLabel}>Upload / Resubmit Document</Text>
              <View style={styles.chipsWrap}>
                {WORKER_DOCUMENT_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.chip, docType === t && styles.chipSelected]}
                    onPress={() => setDocType(t)}
                  >
                    <Text style={[styles.chipText, docType === t && styles.chipTextSelected]}>
                      {t.replace(/_/g, ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <HBTextInput
                label="Document Number (Optional)"
                value={docNumber}
                onChangeText={setDocNumber}
                placeholder="Document reference number"
              />
              {Platform.OS === 'web' ? (
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={handleWebDocumentUpload}
                />
              ) : (
                <Text style={styles.helperText}>
                  Select a JPEG, PNG, or PDF file (≤ 5 MB) from your device to upload.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Account Mode & Actions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account Actions</Text>

          {roles.includes(UserRole.CUSTOMER) && (
            <TouchableOpacity
              style={styles.switchModeButton}
              activeOpacity={0.7}
              onPress={() => {
                setActiveRole(UserRole.CUSTOMER);
                router.replace('/(customer)/(tabs)');
              }}
              testID="worker-switch-to-customer-mode"
            >
              <Glyph style={styles.switchModeIcon}>🏠</Glyph>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchModeTitle}>Switch to Customer Mode</Text>
                <Text style={styles.switchModeSubtitle}>Book household services and manage customer orders</Text>
              </View>
              <Text style={styles.chevron}>→</Text>
            </TouchableOpacity>
          )}

          <HBButton
            title="Sign Out"
            variant="outline"
            size="md"
            onPress={async () => {
              try {
                await logout();
                router.replace('/(auth)');
              } catch {
                router.replace('/(auth)');
              }
            }}
            style={{ marginTop: 8, borderColor: colors.status.error }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backText: { color: colors.primary.DEFAULT, fontWeight: '600', fontSize: 14 },
  editText: { color: colors.primary.DEFAULT, fontWeight: '700', fontSize: 14 },
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  alertBox: { marginBottom: 4 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text.primary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  rejectionBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  rejectionTitle: { fontSize: 12, fontWeight: '700', color: '#991B1B' },
  rejectionText: { fontSize: 13, color: '#7F1D1D', marginTop: 2 },
  availabilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: { fontSize: 13, fontWeight: '600', color: colors.text.primary, marginTop: 4 },
  boldSub: { fontSize: 13, fontWeight: '700', color: colors.text.primary },
  infoLine: { fontSize: 14, color: colors.text.primary },
  helperText: { fontSize: 12, color: colors.text.secondary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipSelected: { borderColor: colors.primary.DEFAULT, backgroundColor: colors.primary[50] },
  chipText: { fontSize: 12, color: colors.text.primary },
  chipTextSelected: { color: colors.primary.DEFAULT, fontWeight: '700' },
  manageScheduleButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  manageScheduleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
  },
  manageScheduleSubtitle: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 2,
  },
  chevron: {
    fontSize: 16,
    color: '#1E40AF',
    fontWeight: 'bold',
  },
  switchModeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
  },
  switchModeIcon: {
    fontSize: 22,
    marginRight: 12,
  },
  switchModeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#15803D',
  },
  switchModeSubtitle: {
    fontSize: 11,
    color: '#166534',
    marginTop: 2,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  docType: { fontSize: 13, fontWeight: '600', color: colors.text.primary },
  docStatus: { fontSize: 12, fontWeight: '700', color: colors.text.secondary },
  docRejection: { fontSize: 12, color: '#DC2626', marginTop: 2 },
  uploadSection: { marginTop: 8, gap: 8 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text.primary },
  emptySubtitle: { fontSize: 14, color: colors.text.secondary, textAlign: 'center' },
});
