import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  PROPOSED_CHENNAI_PILOT_CITY,
  PROPOSED_CHENNAI_PILOT_PIN_CODES,
  PROPOSED_CHENNAI_PILOT_STATE,
  WORKER_DOCUMENT_TYPES,
  type WorkerDocumentTypeValue,
} from '@house-boy/shared';
import { useAuth } from '../../src/hooks/useAuth';
import {
  useServiceCategoriesQuery,
  useServicesQuery,
} from '../../src/hooks/useCustomerQueries';
import {
  useCreateWorkerProfileMutation,
  useUploadWorkerDocumentMutation,
} from '../../src/hooks/useWorkerQueries';
import {
  extractWorkerApiError,
  validateWorkerDocumentClientSide,
} from '../../src/services/worker.service';
import { fetchCurrentUser } from '../../src/services/auth.service';
import { useAuthStore } from '../../src/store/auth.store';
import { UserRole } from '../../src/types/auth.types';
import { HBAlert, HBButton, HBTextInput, LoadingSkeleton } from '../../src/components';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';

const TOTAL_STEPS = 5;

const DOCUMENT_TYPE_LABELS: Record<WorkerDocumentTypeValue, string> = {
  aadhaar: 'Aadhaar Card (Govt ID)',
  pan_card: 'PAN Card',
  driving_license: 'Driving License',
  police_clearance: 'Police Clearance Certificate',
  trade_certificate: 'Professional / Trade Certificate',
  other: 'Other Address / ID Proof',
};

interface PendingDocumentDraft {
  documentType: WorkerDocumentTypeValue;
  documentNumber?: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  fileSizeBytes: number;
  contentBase64: string;
}

export default function WorkerOnboardingScreen() {
  const router = useRouter();
  const { userProfile, workerProfile, isAuthenticated } = useAuth();
  const createProfileMutation = useCreateWorkerProfileMutation();
  const uploadDocumentMutation = useUploadWorkerDocumentMutation();

  const { data: categories = [], isLoading: categoriesLoading } = useServiceCategoriesQuery();
  const { data: servicesResult, isLoading: servicesLoading } = useServicesQuery({ limit: 50 });

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive !== false),
    [categories]
  );
  const activeServices = useMemo(
    () => (servicesResult?.items ?? []).filter((s) => s.isActive !== false),
    [servicesResult?.items]
  );

  const [step, setStep] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 1: Personal Info
  const [fullName, setFullName] = useState(userProfile?.fullName ?? '');
  const [phone, setPhone] = useState(userProfile?.phone ?? '');
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl ?? '');

  // Step 2: Professional Info
  const [bio, setBio] = useState(workerProfile?.bio ?? '');
  const [experienceYears, setExperienceYears] = useState(
    workerProfile?.experienceYears !== null && workerProfile?.experienceYears !== undefined
      ? String(workerProfile.experienceYears)
      : '1'
  );

  // Step 3: Service Skills
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  // Step 4: Working Area (Proposed Chennai Pilot)
  const [selectedPilotPin, setSelectedPilotPin] = useState<string>(
    PROPOSED_CHENNAI_PILOT_PIN_CODES[0]
  );

  // Step 5: Verification Documents
  const [docType, setDocType] = useState<WorkerDocumentTypeValue>('aadhaar');
  const [docNumber, setDocNumber] = useState('');
  const [pendingDocs, setPendingDocs] = useState<PendingDocumentDraft[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.title}>Sign In Required</Text>
          <Text style={styles.subtitle}>
            Please sign in or create an account before completing worker onboarding.
          </Text>
          <HBButton
            title="Go to Sign In"
            variant="primary"
            size="lg"
            onPress={() => router.replace('/(auth)/login')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const toggleService = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleWebFilePick = (event: { target: { files?: FileList | null } }) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateWorkerDocumentClientSide({
      mimeType: file.type,
      fileSizeBytes: file.size,
    });
    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Invalid file selected');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setPendingDocs((prev) => [
        ...prev,
        {
          documentType: docType,
          documentNumber: docNumber.trim() || undefined,
          fileName: file.name,
          mimeType: file.type as PendingDocumentDraft['mimeType'],
          fileSizeBytes: file.size,
          contentBase64: result,
        },
      ]);
      setDocNumber('');
      setErrorMessage(null);
    };
    reader.readAsDataURL(file);
  };

  const validateCurrentStep = (): boolean => {
    setErrorMessage(null);
    if (step === 1) {
      if (fullName.trim().length < 2) {
        setErrorMessage('Full name must be at least 2 characters.');
        return false;
      }
      if (!/^(?:\+91)?[6-9][0-9]{9}$/.test(phone.trim())) {
        setErrorMessage('Enter a valid 10-digit Indian mobile number.');
        return false;
      }
    } else if (step === 2) {
      if (bio.trim().length < 10) {
        setErrorMessage('Professional summary must be at least 10 characters.');
        return false;
      }
      const exp = Number(experienceYears);
      if (Number.isNaN(exp) || exp < 0 || exp > 60) {
        setErrorMessage('Years of experience must be between 0 and 60.');
        return false;
      }
    } else if (step === 3) {
      if (selectedServiceIds.length === 0) {
        setErrorMessage('Please select at least one active service skill.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  };

  const handleBack = () => {
    setErrorMessage(null);
    if (step === 1) {
      router.back();
    } else {
      setStep((s) => Math.max(1, s - 1));
    }
  };

  const handleSubmitOnboarding = async () => {
    if (!validateCurrentStep()) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (!workerProfile) {
        await createProfileMutation.mutateAsync({
          fullName: fullName.trim(),
          phone: phone.trim(),
          avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
          bio: bio.trim(),
          experienceYears: Number(experienceYears),
          serviceIds: selectedServiceIds,
        });
      }

      for (const doc of pendingDocs) {
        await uploadDocumentMutation.mutateAsync({
          documentType: doc.documentType,
          documentNumber: doc.documentNumber,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          fileSizeBytes: doc.fileSizeBytes,
          contentBase64: doc.contentBase64,
        });
      }

      const refreshedProfile = await fetchCurrentUser();
      useAuthStore.getState().setBackendProfile(refreshedProfile);
      useAuthStore.getState().setActiveRole(UserRole.WORKER);

      Alert.alert(
        'Application Submitted',
        'Your worker profile has been saved and is pending administrative review.',
        [{ text: 'View Profile', onPress: () => router.replace('/(worker)/(tabs)/profile' as never) }]
      );
      router.replace('/(worker)/(tabs)/profile' as never);
    } catch (err) {
      setErrorMessage(extractWorkerApiError(err, 'Failed to submit worker onboarding.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} testID="worker-onboarding-back">
          <Text style={styles.backText}>← {step === 1 ? 'Close' : 'Back'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Worker Onboarding</Text>
        <Text style={styles.stepIndicator}>
          Step {step}/{TOTAL_STEPS}
        </Text>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(step / TOTAL_STEPS) * 100}%` }]} />
      </View>

      <ScrollView contentContainerStyle={styles.container} testID="worker-onboarding-screen">
        {errorMessage ? (
          <HBAlert type="error" message={errorMessage} style={styles.alertBox} />
        ) : null}

        {step === 1 && (
          <View style={styles.card}>
            <Text style={styles.stepTitle}>Step 1: Personal Information</Text>
            <Text style={styles.stepSubtitle}>
              Confirm your legal name and contact details from your authenticated account.
            </Text>

            <HBTextInput
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Enter your full name"
              testID="onboarding-fullname-input"
            />
            <HBTextInput
              label="Phone Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="+919876543210"
              keyboardType="phone-pad"
              testID="onboarding-phone-input"
            />
            <HBTextInput
              label="Email (Verified Account)"
              value={userProfile?.email ?? ''}
              editable={false}
              testID="onboarding-email-readonly"
            />
            <HBTextInput
              label="Profile Photo URL (Optional)"
              value={avatarUrl}
              onChangeText={setAvatarUrl}
              placeholder="https://..."
              autoCapitalize="none"
              testID="onboarding-avatar-input"
            />
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.stepTitle}>Step 2: Professional Information</Text>
            <Text style={styles.stepSubtitle}>
              Tell customers and our verification team about your experience.
            </Text>

            <HBTextInput
              label="About / Short Professional Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Describe your home service skills and experience..."
              multiline
              numberOfLines={4}
              testID="onboarding-bio-input"
            />
            <HBTextInput
              label="Years of Experience"
              value={experienceYears}
              onChangeText={setExperienceYears}
              placeholder="e.g., 3"
              keyboardType="numeric"
              testID="onboarding-experience-input"
            />
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.stepTitle}>Step 3: Service Skills</Text>
            <Text style={styles.stepSubtitle}>
              Select the active services you are qualified to perform. Inactive services are disabled.
            </Text>

            {categoriesLoading || servicesLoading ? (
              <LoadingSkeleton height={120} />
            ) : activeServices.length === 0 ? (
              <Text style={styles.emptyText}>No active services available right now.</Text>
            ) : (
              activeCategories.map((cat) => {
                const catServices = activeServices.filter((s) => s.categoryId === cat.id);
                if (catServices.length === 0) return null;
                return (
                  <View key={cat.id} style={styles.categoryGroup}>
                    <Text style={styles.categoryName}>{cat.name}</Text>
                    <View style={styles.chipsWrap}>
                      {catServices.map((svc) => {
                        const selected = selectedServiceIds.includes(svc.id);
                        return (
                          <TouchableOpacity
                            key={svc.id}
                            style={[styles.chip, selected && styles.chipSelected]}
                            onPress={() => toggleService(svc.id)}
                            testID={`onboarding-service-${svc.id}`}
                          >
                            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                              {selected ? '✓ ' : ''}
                              {svc.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {step === 4 && (
          <View style={styles.card}>
            <Text style={styles.stepTitle}>Step 4: Working Area (Proposed Pilot)</Text>
            <Text style={styles.stepSubtitle}>
              Initial pilot operations are proposed for {PROPOSED_CHENNAI_PILOT_CITY},{' '}
              {PROPOSED_CHENNAI_PILOT_STATE}.
            </Text>

            <View style={styles.noticeBox}>
              <Text style={styles.noticeTitle}>Pilot Area Notice</Text>
              <Text style={styles.noticeText}>
                These PIN codes represent proposed pilot areas only — not activated service zones.
                Dedicated working-area persistence is pending schema approval.
              </Text>
            </View>

            <Text style={styles.label}>Proposed Chennai Pilot PIN Codes</Text>
            <View style={styles.chipsWrap}>
              {PROPOSED_CHENNAI_PILOT_PIN_CODES.map((pin) => {
                const selected = selectedPilotPin === pin;
                return (
                  <TouchableOpacity
                    key={pin}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setSelectedPilotPin(pin)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{pin}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {step === 5 && (
          <View style={styles.card}>
            <Text style={styles.stepTitle}>Step 5: Verification Documents</Text>
            <Text style={styles.stepSubtitle}>
              Upload government ID or trade certificates (JPEG, PNG, PDF up to 5 MB). Documents are
              stored privately and only accessible to authorized admins.
            </Text>

            <Text style={styles.label}>Document Type</Text>
            <View style={styles.chipsWrap}>
              {WORKER_DOCUMENT_TYPES.map((type) => {
                const selected = docType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setDocType(type)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {DOCUMENT_TYPE_LABELS[type]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <HBTextInput
              label="Document Number (Optional, Masked After Upload)"
              value={docNumber}
              onChangeText={setDocNumber}
              placeholder="Last 4 digits or reference"
            />

            {Platform.OS === 'web' ? (
              <View style={styles.webUploadBox}>
                <Text style={styles.label}>Attach File (JPEG, PNG, PDF ≤ 5 MB)</Text>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={handleWebFilePick}
                />
              </View>
            ) : (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>
                  You can submit your profile now and upload or replace verification documents from
                  your Worker Profile screen at any time.
                </Text>
              </View>
            )}

            {pendingDocs.length > 0 && (
              <View style={styles.docsList}>
                <Text style={styles.label}>Queued Documents ({pendingDocs.length})</Text>
                {pendingDocs.map((doc, idx) => (
                  <View key={`${doc.fileName}-${idx}`} style={styles.docItem}>
                    <View>
                      <Text style={styles.docTitle}>{DOCUMENT_TYPE_LABELS[doc.documentType]}</Text>
                      <Text style={styles.docMeta}>
                        {doc.fileName} • {(doc.fileSizeBytes / 1024).toFixed(1)} KB
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        setPendingDocs((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Text style={styles.removeText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <View style={styles.footerActions}>
          {step < TOTAL_STEPS ? (
            <HBButton
              title="Continue"
              variant="primary"
              size="lg"
              onPress={handleNext}
              testID="onboarding-next-button"
            />
          ) : (
            <HBButton
              title={isSubmitting ? 'Submitting...' : 'Submit Worker Application'}
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={() => {
                void handleSubmitOnboarding();
              }}
              testID="onboarding-submit-button"
            />
          )}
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
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  stepIndicator: { fontSize: 12, fontWeight: '600', color: colors.text.secondary },
  progressTrack: { height: 4, backgroundColor: colors.border, width: '100%' },
  progressFill: { height: 4, backgroundColor: colors.primary.DEFAULT },
  container: { padding: 16, paddingBottom: 32 },
  alertBox: { marginBottom: 12 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  stepTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  stepSubtitle: { fontSize: 13, color: colors.text.secondary, marginBottom: 4 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text.primary },
  subtitle: { fontSize: 14, color: colors.text.secondary, textAlign: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.text.primary, marginTop: 6 },
  categoryGroup: { marginTop: 8, gap: 6 },
  categoryName: { fontSize: 13, fontWeight: '700', color: colors.text.secondary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.white,
  },
  chipSelected: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: colors.primary[50],
  },
  chipText: { fontSize: 12, color: colors.text.primary, fontWeight: '500' },
  chipTextSelected: { color: colors.primary.DEFAULT, fontWeight: '700' },
  noticeBox: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  noticeTitle: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  noticeText: { fontSize: 12, color: '#92400E', lineHeight: 18 },
  webUploadBox: { marginTop: 8, gap: 6 },
  docsList: { marginTop: 10, gap: 8 },
  docItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  docTitle: { fontSize: 13, fontWeight: '600', color: colors.text.primary },
  docMeta: { fontSize: 12, color: colors.text.secondary },
  removeText: { fontSize: 12, color: '#DC2626', fontWeight: '600' },
  emptyText: { fontSize: 13, color: colors.text.secondary },
  footerActions: { marginTop: 18 },
});
