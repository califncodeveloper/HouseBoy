import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { HBLogo } from '../../src/components/HBLogo';
import { HBButton } from '../../src/components/HBButton';
import { HBTextInput, type TextInputInstance } from '../../src/components/HBTextInput';
import { HBAlert } from '../../src/components/HBAlert';
import { colors } from '../../src/theme/colors';
import { useAuth } from '../../src/hooks/useAuth';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<TextInputInstance>(null);

  const validate = (): boolean => {
    setEmailError(null);
    setGeneralError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Email address is required');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address');
      return false;
    }

    return true;
  };

  const handleResetPassword = async () => {
    if (isSubmitting) return;
    if (!validate()) return;

    setIsSubmitting(true);
    setGeneralError(null);
    setSuccessMessage(null);

    try {
      const result = await sendPasswordReset(email.trim());
      setSuccessMessage(result.message);
    } catch (err: any) {
      setGeneralError(err.message || 'Failed to send password reset email. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <HBLogo variant="horizontal" size="md" style={styles.logo} />
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter your email address and {"we'll"} send you instructions to reset your password.
            </Text>
          </View>

          {/* Success Banner */}
          {successMessage ? (
            <HBAlert
              type="success"
              title="Reset Email Dispatched"
              message={successMessage}
              testID="forgot-password-success-alert"
            />
          ) : null}

          {/* Error Banner */}
          {generalError ? (
            <HBAlert
              type="error"
              title="Reset Notice"
              message={generalError}
              testID="forgot-password-error-alert"
            />
          ) : null}

          {/* Form Card */}
          <View style={styles.formCard}>
            <HBTextInput
              key="forgot-password-email-input"
              ref={emailInputRef}
              label="Email Address"
              placeholder="e.g. user@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(null);
                if (generalError) setGeneralError(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleResetPassword}
              required
              error={emailError}
              testID="forgot-password-email-input"
            />

            <HBButton
              title="Send Reset Instructions"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={handleResetPassword}
              style={styles.submitButton}
              testID="forgot-password-submit-button"
            />
          </View>

          {/* Return to Login */}
          <View style={styles.footer}>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              accessibilityRole="button"
              accessibilityLabel="Return to Sign In"
              style={styles.backButton}
              testID="forgot-password-back-button"
            >
              <Text style={styles.backButtonText}>← Back to Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 36,
  },
  header: {
    alignItems: 'center',
    marginVertical: 16,
  },
  logo: {
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  formCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.charcoal.DEFAULT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: colors.primary.DEFAULT,
    marginTop: 8,
  },
  footer: {
    alignItems: 'center',
    marginTop: 8,
  },
  backButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
});
