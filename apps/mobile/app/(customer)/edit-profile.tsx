import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  useCustomerProfileQuery,
  useUpdateCustomerProfileMutation,
  useUploadCustomerPhotoMutation,
} from '../../src/hooks/useCustomerQueries';
import { HBButton, HBTextInput, LoadingSkeleton } from '../../src/components';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import { updateCustomerProfileSchema } from '@house-boy/shared';
import { Glyph } from '../../src/components/Glyph';

// Sample base64 1x1 png for photo change option or test
const SAMPLE_AVATAR_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

export default function EditProfileScreen() {
  const router = useRouter();
  const { data: profile, isLoading } = useCustomerProfileQuery();
  const updateProfileMutation = useUpdateCustomerProfileMutation();
  const uploadPhotoMutation = useUploadCustomerPhotoMutation();

  const [fullName, setFullName] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    if (profile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFullName(profile.fullName || '');
      setPreferredLanguage(profile.preferredLanguage || 'en');
      setEmergencyContactName(profile.emergencyContactName || '');
      setEmergencyContactPhone(profile.emergencyContactPhone || '');
      setSpecialInstructions(profile.specialInstructions || '');
    }
  }, [profile]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)/profile');
    }
  };

  const handlePhotoSelect = () => {
    Alert.alert(
      'Update Profile Photo',
      'Select a photo update option:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Use Standard Avatar',
          onPress: async () => {
            try {
              setUploadingPhoto(true);
              await uploadPhotoMutation.mutateAsync({
                contentBase64: SAMPLE_AVATAR_BASE64,
                mimeType: 'image/png',
                fileName: 'avatar.png',
              });
              Alert.alert('Success', 'Profile photo updated successfully.');
            } catch (err: any) {
              Alert.alert(
                'Upload Failed',
                err?.response?.data?.message || err?.message || 'Failed to update photo.'
              );
            } finally {
              setUploadingPhoto(false);
            }
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    setFieldErrors({});

    const payload = {
      fullName: fullName.trim(),
      preferredLanguage,
      emergencyContactName: emergencyContactName.trim() || null,
      emergencyContactPhone: emergencyContactPhone.trim() || null,
      specialInstructions: specialInstructions.trim() || null,
    };

    const result = updateCustomerProfileSchema.safeParse(payload);
    if (!result.success) {
      const errors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as string;
        if (field) errors[field] = err.message;
      });
      setFieldErrors(errors);
      return;
    }

    try {
      await updateProfileMutation.mutateAsync(payload);
      Alert.alert('Profile Updated', 'Your profile details have been saved.', [
        { text: 'OK', onPress: handleBack },
      ]);
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Could not save profile changes.'
      );
    }
  };

  if (isLoading && !profile) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
        </View>
        <View style={styles.content}>
          <LoadingSkeleton width="100%" height={80} borderRadius={8} />
          <View style={{ height: 16 }} />
          <LoadingSkeleton width="100%" height={80} borderRadius={8} />
        </View>
      </SafeAreaView>
    );
  }

  const isSaving = updateProfileMutation.isPending || uploadingPhoto;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          testID="edit-profile-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} testID="edit-profile-title">
            Edit Profile
          </Text>
          <Text style={styles.headerSubtitle}>Manage your personal information</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="edit-profile-screen">
        {/* Photo Section */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrapper}>
            {profile?.avatarUrl ? (
              <Image source={{ uri: profile.avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Glyph style={styles.avatarText}>👤</Glyph>
              </View>
            )}
            {uploadingPhoto && (
              <View style={styles.avatarLoadingOverlay}>
                <ActivityIndicator color={colors.white} />
              </View>
            )}
          </View>
          <TouchableOpacity
            style={styles.changePhotoButton}
            onPress={handlePhotoSelect}
            disabled={uploadingPhoto}
            testID="change-photo-button"
          >
            <Text style={styles.changePhotoText}>
              {uploadingPhoto ? 'Uploading...' : 'Change Profile Photo'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Editable: Full Name */}
        <View style={styles.fieldContainer}>
          <HBTextInput
            label="Full Name *"
            placeholder="Enter your full name"
            value={fullName}
            onChangeText={(text) => {
              setFullName(text);
              if (fieldErrors.fullName) {
                setFieldErrors((prev) => ({ ...prev, fullName: '' }));
              }
            }}
            error={fieldErrors.fullName}
            testID="edit-profile-fullname-input"
          />
        </View>

        {/* Read-Only: Email */}
        <View style={styles.readOnlyContainer}>
          <Text style={styles.readOnlyLabel}>Email Address</Text>
          <View style={styles.readOnlyBox}>
            <Text style={styles.readOnlyValue}>{profile?.email || 'N/A'}</Text>
            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedBadgeText}>Firebase Verified</Text>
            </View>
          </View>
          <Text style={styles.readOnlyHelp}>
            Email is managed securely by Firebase Authentication.
          </Text>
        </View>

        {/* Read-Only: Phone */}
        <View style={styles.readOnlyContainer}>
          <Text style={styles.readOnlyLabel}>Phone Number</Text>
          <View style={styles.readOnlyBox}>
            <Text style={styles.readOnlyValue}>{profile?.phone || 'Not provided'}</Text>
            {profile?.phoneVerified && (
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedBadgeText}>Verified</Text>
              </View>
            )}
          </View>
          <Text style={styles.readOnlyHelp}>
            Phone changes require OTP verification. Contact support to update your number.
          </Text>
        </View>

        {/* Preferred Language */}
        <View style={styles.fieldContainer}>
          <Text style={styles.fieldLabel}>Preferred Language</Text>
          <View style={styles.languageOptions}>
            <TouchableOpacity
              style={[
                styles.languageChip,
                preferredLanguage === 'en' && styles.languageChipSelected,
              ]}
              onPress={() => setPreferredLanguage('en')}
              testID="language-option-en"
            >
              <Text
                style={[
                  styles.languageChipText,
                  preferredLanguage === 'en' && styles.languageChipTextSelected,
                ]}
              >
                English (en)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.languageChip,
                preferredLanguage === 'hi' && styles.languageChipSelected,
              ]}
              onPress={() => setPreferredLanguage('hi')}
              testID="language-option-hi"
            >
              <Text
                style={[
                  styles.languageChipText,
                  preferredLanguage === 'hi' && styles.languageChipTextSelected,
                ]}
              >
                हिन्दी (hi)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Emergency Contact Name */}
        <View style={styles.fieldContainer}>
          <HBTextInput
            label="Emergency Contact Name"
            placeholder="e.g. Aarav Sharma (Spouse)"
            value={emergencyContactName}
            onChangeText={setEmergencyContactName}
            error={fieldErrors.emergencyContactName}
            testID="edit-profile-emergency-name"
          />
        </View>

        {/* Emergency Contact Phone */}
        <View style={styles.fieldContainer}>
          <HBTextInput
            label="Emergency Contact Phone"
            placeholder="+91 98765 43210"
            value={emergencyContactPhone}
            onChangeText={setEmergencyContactPhone}
            keyboardType="phone-pad"
            error={fieldErrors.emergencyContactPhone}
            testID="edit-profile-emergency-phone"
          />
        </View>

        {/* Special Instructions */}
        <View style={styles.fieldContainer}>
          <HBTextInput
            label="Special Instructions for Service Visits"
            placeholder="e.g. Ring doorbell twice, watch out for friendly pet dog."
            value={specialInstructions}
            onChangeText={setSpecialInstructions}
            multiline
            numberOfLines={3}
            error={fieldErrors.specialInstructions}
            testID="edit-profile-special-instructions"
          />
        </View>

        {/* Action Button */}
        <View style={styles.saveContainer}>
          <HBButton
            title={isSaving ? 'Saving...' : 'Save Profile Changes'}
            onPress={handleSave}
            loading={isSaving}
            disabled={isSaving}
            size="lg"
            testID="save-profile-button"
          />
        </View>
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
    paddingTop: 12,
    paddingBottom: 16,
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
    marginTop: 2,
  },
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    marginVertical: 12,
  },
  avatarWrapper: {
    position: 'relative',
    width: 90,
    height: 90,
    borderRadius: 45,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary.DEFAULT,
  },
  avatarText: {
    fontSize: 40,
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoButton: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F0F4FE',
  },
  changePhotoText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  fieldContainer: {
    marginBottom: 4,
  },
  fieldLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text.primary,
    marginBottom: 8,
  },
  readOnlyContainer: {
    marginBottom: 4,
  },
  readOnlyLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text.primary,
    marginBottom: 6,
  },
  readOnlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FC',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  readOnlyValue: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
  },
  verifiedBadge: {
    backgroundColor: '#ECFDF3',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ABEFC6',
  },
  verifiedBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    color: '#067647',
    fontWeight: typography.weights.semibold,
  },
  readOnlyHelp: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 4,
  },
  languageOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  languageChip: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  languageChipSelected: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: '#EFF4FF',
  },
  languageChipText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
  },
  languageChipTextSelected: {
    color: colors.primary.DEFAULT,
    fontWeight: typography.weights.semibold,
  },
  saveContainer: {
    marginTop: 16,
  },
});
