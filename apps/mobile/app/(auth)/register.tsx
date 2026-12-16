import React, { useState, useEffect, useRef } from 'react';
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
import { UserRole } from '../../src/types/auth.types';

export default function RegisterScreen() {
  const router = useRouter();
  const { registerCustomer, isAuthenticated, roles, syncWithBackend, firebaseUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPartialFailure, setIsPartialFailure] = useState(false);

  // Stable input references for explicit keyboard focus chaining
  const nameInputRef = useRef<TextInputInstance>(null);
  const emailInputRef = useRef<TextInputInstance>(null);
  const phoneInputRef = useRef<TextInputInstance>(null);
  const passwordInputRef = useRef<TextInputInstance>(null);
  const confirmPasswordInputRef = useRef<TextInputInstance>(null);

  // If already authenticated, redirect
  useEffect(() => {
    if (isAuthenticated) {
      if (roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else if (roles.includes(UserRole.WORKER)) {
        router.replace('/(worker)/(tabs)');
      }
    }
  }, [isAuthenticated, roles, router]);

  const validate = (): boolean => {
    let isValid = true;
    setNameError(null);
    setEmailError(null);
    setPhoneError(null);
    setPasswordError(null);
    setConfirmPasswordError(null);
    setTermsError(null);
    setGeneralError(null);

    // Full name validation (min 2 chars)
    if (!fullName.trim()) {
      setNameError('Full name is required');
      isValid = false;
    } else if (fullName.trim().length < 2) {
      setNameError('Full name must be at least 2 characters');
      isValid = false;
    }

    // Email validation
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setEmailError('Email address is required');
      isValid = false;
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedEmail)) {
        setEmailError('Please enter a valid email address');
        isValid = false;
      }
    }

    // Phone validation (min 7, max 20, digits and optional plus)
    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      setPhoneError('Phone number is required');
      isValid = false;
    } else {
      const phoneRegex = /^(?:\+91)?[6-9][0-9]{9}$/;
      if (!phoneRegex.test(trimmedPhone.replace(/[\s-]/g, ''))) {
        setPhoneError('Enter a valid 10-digit Indian mobile number');
        isValid = false;
      }
    }

    // Password validation (min 8 chars)
    if (!password) {
      setPasswordError('Password is required');
      isValid = false;
    } else if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters long');
      isValid = false;
    }

    // Confirm password validation
    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your password');
      isValid = false;
    } else if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match');
      isValid = false;
    }

    // Terms and conditions validation
    if (!acceptTerms) {
      setTermsError('You must accept the Terms of Service and Privacy Policy');
      isValid = false;
    }

    return isValid;
  };

  const handleRegister = async () => {
    if (isSubmitting) return;
    if (!validate()) return;

    setIsSubmitting(true);
    setGeneralError(null);
    setIsPartialFailure(false);

    try {
      const profile = await registerCustomer({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });

      // Backend created customer profile and role
      if (profile.roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      const msg = err.message || 'Registration failed. Please check your details.';
      setGeneralError(msg);

      // Check if Firebase account was created but backend sync failed
      if (
        firebaseUser &&
        firebaseUser.email?.toLowerCase() === email.trim().toLowerCase()
      ) {
        setIsPartialFailure(true);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Recoverable retry handler for partial failures
  const handleRetrySync = async () => {
    if (!firebaseUser || isSubmitting) return;

    setIsSubmitting(true);
    setGeneralError(null);

    try {
      const profile = await syncWithBackend(firebaseUser, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
      });

      if (profile.roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      setGeneralError(err.message || 'Profile synchronization failed. Please try again.');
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
            <Text style={styles.title}>Create Customer Account</Text>
            <Text style={styles.subtitle}>
              Book reliable home care services with vetted professionals
            </Text>
          </View>

          {/* Partial Failure Notice */}
          {isPartialFailure ? (
            <View style={styles.partialFailureCard}>
              <Text style={styles.partialFailureTitle}>Setup Incomplete</Text>
              <Text style={styles.partialFailureText}>
                Your authentication account was created, but setting up your customer profile
                encountered an issue. Tap below to retry without recreating your account.
              </Text>
              <HBButton
                title="Retry Profile Setup"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                onPress={handleRetrySync}
                style={styles.retryButton}
                testID="register-retry-sync-button"
              />
            </View>
          ) : null}

          {/* Error Banner */}
          {generalError && !isPartialFailure ? (
            <HBAlert
              type="error"
              title="Registration Error"
              message={generalError}
              testID="register-error-alert"
            />
          ) : null}

          {/* Form Card */}
          <View style={styles.formCard}>
            <HBTextInput
              key="register-name-input"
              ref={nameInputRef}
              label="Full Name"
              placeholder="e.g. Jane Doe"
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (nameError) setNameError(null);
              }}
              autoCapitalize="words"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => emailInputRef.current?.focus()}
              required
              error={nameError}
              testID="register-name-input"
            />

            <HBTextInput
              key="register-email-input"
              ref={emailInputRef}
              label="Email Address"
              placeholder="e.g. jane@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => phoneInputRef.current?.focus()}
              required
              error={emailError}
              testID="register-email-input"
            />

            <HBTextInput
              key="register-phone-input"
              ref={phoneInputRef}
              label="Phone Number"
              placeholder="e.g. +91 98765 43210"
              value={phone}
              onChangeText={(text) => {
                setPhone(text);
                if (phoneError) setPhoneError(null);
              }}
              keyboardType="phone-pad"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
              required
              error={phoneError}
              testID="register-phone-input"
            />

            <HBTextInput
              key="register-password-input"
              ref={passwordInputRef}
              label="Password"
              placeholder="At least 8 characters"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(null);
              }}
              secureTextEntry
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
              required
              error={passwordError}
              testID="register-password-input"
            />

            <HBTextInput
              key="register-confirm-password-input"
              ref={confirmPasswordInputRef}
              label="Confirm Password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (confirmPasswordError) setConfirmPasswordError(null);
              }}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              required
              error={confirmPasswordError}
              testID="register-confirm-password-input"
            />

            {/* Terms and Conditions Checkbox */}
            <View style={styles.termsWrapper}>
              <TouchableOpacity
                style={styles.termsRow}
                onPress={() => {
                  setAcceptTerms(!acceptTerms);
                  if (termsError) setTermsError(null);
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptTerms }}
                accessibilityLabel="Accept Terms of Service and Privacy Policy"
                testID="register-terms-checkbox"
              >
                <View style={[styles.checkbox, acceptTerms && styles.checkboxChecked]}>
                  {acceptTerms ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
                <View style={styles.termsTextContainer}>
                  <Text style={styles.termsText}>
                    I agree to the{' '}
                    <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
                    <Text style={styles.termsLink}>Privacy Policy</Text>
                  </Text>
                </View>
              </TouchableOpacity>
              {termsError ? (
                <Text style={styles.termsErrorText} testID="register-terms-error">
                  {termsError}
                </Text>
              ) : null}
            </View>

            {/* Submit Button */}
            <HBButton
              title="Create Account"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting || !acceptTerms}
              onPress={handleRegister}
              style={styles.submitButton}
              testID="register-submit-button"
            />
          </View>

          {/* Footer Navigation */}
          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/login')}
                accessibilityRole="button"
                accessibilityLabel="Log In"
                testID="register-login-link"
              >
                <Text style={styles.footerLinkBold}>Log In</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.footerRow, { marginTop: 12 }]}>
              <Text style={styles.footerText}>Want to work with House Boy? </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/worker-entry')}
                accessibilityRole="button"
                accessibilityLabel="Become a Worker"
                testID="register-worker-link"
              >
                <Text style={styles.workerLink}>Become a Worker</Text>
              </TouchableOpacity>
            </View>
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
    marginVertical: 14,
  },
  logo: {
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  partialFailureCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FCD34D',
    padding: 16,
    marginBottom: 16,
  },
  partialFailureTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  partialFailureText: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 18,
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: colors.primary.DEFAULT,
    alignSelf: 'flex-start',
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
  termsWrapper: {
    marginBottom: 20,
    marginTop: 4,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: colors.white,
  },
  checkboxChecked: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  checkmark: {
    color: colors.white,
    fontSize: 14,
    fontWeight: 'bold',
  },
  termsTextContainer: {
    flex: 1,
  },
  termsText: {
    fontSize: 13,
    color: colors.charcoal.DEFAULT,
    lineHeight: 18,
  },
  termsLink: {
    color: colors.primary.DEFAULT,
    fontWeight: '600',
  },
  termsErrorText: {
    marginTop: 5,
    fontSize: 12,
    color: colors.status.error,
    fontWeight: '500',
  },
  submitButton: {
    backgroundColor: colors.primary.DEFAULT,
  },
  footer: {
    alignItems: 'center',
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  footerLinkBold: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary.DEFAULT,
  },
  workerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondary.DEFAULT,
  },
});
