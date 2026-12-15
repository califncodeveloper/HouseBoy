import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { useAccountDeletionMutation } from '../../src/hooks/useCustomerQueries';
import { HBButton, HBTextInput } from '../../src/components';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';
import { Glyph } from '../../src/components/Glyph';

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { userProfile, logout } = useAuth();
  const accountDeletionMutation = useAccountDeletionMutation();

  const [confirmationText, setConfirmationText] = useState('');
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)/profile');
    }
  };

  const isConfirmed = confirmationText.trim().toUpperCase() === 'DELETE';

  const handleDelete = async () => {
    if (!isConfirmed) {
      setErrorMsg('Please type DELETE in capital letters to confirm.');
      return;
    }

    Alert.alert(
      'Final Confirmation',
      'This will immediately deactivate your account and log you out. Are you sure you wish to proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm Deactivation',
          style: 'destructive',
          onPress: async () => {
            setErrorMsg(null);
            try {
              const result = await accountDeletionMutation.mutateAsync({
                confirmation: 'DELETE',
                reason: reason.trim() || undefined,
              });

              Alert.alert(
                'Account Deactivated',
                result.message || 'Your account deletion request has been processed.',
                [
                  {
                    text: 'OK',
                    onPress: async () => {
                      try {
                        await logout();
                        router.replace('/(auth)');
                      } catch {
                        router.replace('/(auth)');
                      }
                    },
                  },
                ]
              );
            } catch (err: any) {
              const serverMessage =
                err?.response?.data?.message ||
                err?.message ||
                'Unable to process account deletion request.';
              setErrorMsg(serverMessage);
            }
          },
        },
      ]
    );
  };

  const isDeleting = accountDeletionMutation.isPending;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          testID="delete-account-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} testID="delete-account-screen-title">
            Delete Account Request
          </Text>
          <Text style={styles.headerSubtitle}>Safety verification and policy compliance</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="delete-account-screen">
        {/* Warning Banner */}
        <View style={styles.warningCard}>
          <Glyph style={styles.warningIcon}>⚠️</Glyph>
          <View style={styles.warningTextContainer}>
            <Text style={styles.warningTitle}>Permanent Account Deactivation</Text>
            <Text style={styles.warningBody}>
              Please read the following retention requirements and terms carefully before
              requesting deletion.
            </Text>
          </View>
        </View>

        {/* Policy Explanations */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>What Happens Next</Text>

          <View style={styles.bulletItem}>
            <Text style={styles.bulletPoint}>•</Text>
            <Text style={styles.bulletText}>
              <Text style={styles.bulletBold}>Active Bookings Protection: </Text>
              If you have any pending, confirmed, or ongoing bookings, your account cannot be
              deleted until all scheduled services are completed or cancelled.
            </Text>
          </View>

          <View style={styles.bulletItem}>
            <Text style={styles.bulletPoint}>•</Text>
            <Text style={styles.bulletText}>
              <Text style={styles.bulletBold}>Financial & Audit Retention: </Text>
              Under applicable Indian commercial and tax regulations, completed transaction receipts,
              invoices, and audit logs are securely archived for statutory compliance periods.
            </Text>
          </View>

          <View style={styles.bulletItem}>
            <Text style={styles.bulletPoint}>•</Text>
            <Text style={styles.bulletText}>
              <Text style={styles.bulletBold}>Session Revocation: </Text>
              Your active logins on all mobile and web devices will be terminated immediately upon
              submission.
            </Text>
          </View>
        </View>

        {/* Account to be deleted */}
        <View style={styles.accountCard}>
          <Text style={styles.accountLabel}>Signed-in Account to be Deactivated:</Text>
          <Text style={styles.accountEmail} testID="delete-account-user-email">
            {userProfile?.email}
          </Text>
          <Text style={styles.accountName}>{userProfile?.fullName}</Text>
        </View>

        {/* Optional reason */}
        <View style={styles.fieldContainer}>
          <HBTextInput
            label="Reason for leaving (Optional)"
            placeholder="Help us understand how we can improve"
            value={reason}
            onChangeText={setReason}
            multiline
            numberOfLines={2}
            testID="delete-account-reason-input"
          />
        </View>

        {/* Explicit Confirmation Input */}
        <View style={styles.fieldContainer}>
          <Text style={styles.confirmationPrompt}>
            To confirm deactivation, please type <Text style={styles.deleteKeyword}>DELETE</Text>{' '}
            in all caps below:
          </Text>
          <HBTextInput
            placeholder="Type DELETE"
            value={confirmationText}
            onChangeText={(text) => {
              setConfirmationText(text);
              if (errorMsg) setErrorMsg(null);
            }}
            autoCapitalize="characters"
            error={errorMsg || undefined}
            testID="delete-confirmation-input"
          />
        </View>

        {/* Action Button */}
        <View style={styles.actionContainer}>
          <HBButton
            title={isDeleting ? 'Processing Request...' : 'Deactivate My Account'}
            onPress={handleDelete}
            loading={isDeleting}
            disabled={!isConfirmed || isDeleting}
            variant="primary"
            style={styles.deleteButton}
            size="lg"
            testID="confirm-delete-button"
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
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: '#FEF3F2',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FECDCA',
    alignItems: 'flex-start',
  },
  warningIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  warningTextContainer: {
    flex: 1,
  },
  warningTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: '#B42318',
    marginBottom: 4,
  },
  warningBody: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: '#912018',
    lineHeight: 18,
  },
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bulletPoint: {
    fontSize: 16,
    color: colors.primary.DEFAULT,
    marginRight: 8,
    lineHeight: 20,
  },
  bulletText: {
    flex: 1,
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  bulletBold: {
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
  },
  accountCard: {
    backgroundColor: '#F8F9FC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  accountLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  accountEmail: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginTop: 4,
  },
  accountName: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  fieldContainer: {
    marginBottom: 4,
  },
  confirmationPrompt: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.primary,
    marginBottom: 8,
    lineHeight: 18,
  },
  deleteKeyword: {
    fontWeight: typography.weights.bold,
    color: colors.status.error,
  },
  actionContainer: {
    marginTop: 8,
  },
  deleteButton: {
    backgroundColor: colors.status.error,
  },
});
