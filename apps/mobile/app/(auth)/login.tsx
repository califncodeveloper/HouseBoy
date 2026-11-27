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

export default function LoginScreen() {
  const router = useRouter();
  const { loginWithEmail, isAuthenticated, roles, error: storeError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stable input references for explicit keyboard focus chaining
  const emailInputRef = useRef<TextInputInstance>(null);
  const passwordInputRef = useRef<TextInputInstance>(null);

  // Derived effective error message
  const activeError = generalError || storeError;

  // If already authenticated, redirect to appropriate destination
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
    setEmailError(null);
    setPasswordError(null);
    setGeneralError(null);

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

    if (!password) {
      setPasswordError('Password is required');
      isValid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      isValid = false;
    }

    return isValid;
  };

  const handleLogin = async () => {
    if (isSubmitting) return;
    if (!validate()) return;

    setIsSubmitting(true);
    setGeneralError(null);

    try {
      const profile = await loginWithEmail(email, password);

      // Verify backend authorization state
      if (profile.roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else if (profile.roles.includes(UserRole.WORKER)) {
        router.replace('/(worker)/(tabs)');
      } else {
        router.replace('/');
      }
    } catch (err: any) {
      setGeneralError(err.message || 'Failed to log in. Please try again.');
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
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to manage your bookings and home care services
            </Text>
          </View>

          {/* Error Banner */}
          {activeError ? (
            <HBAlert
              type="error"
              title="Sign In Notice"
              message={activeError}
              testID="login-error-alert"
            />
          ) : null}

          {/* Form Card */}
          <View style={styles.formCard}>
            <HBTextInput
              key="login-email-input"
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
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
              required
              error={emailError}
              testID="login-email-input"
            />

            <HBTextInput
              key="login-password-input"
              ref={passwordInputRef}
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(null);
                if (generalError) setGeneralError(null);
              }}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              required
              error={passwordError}
              testID="login-password-input"
            />

            {/* Forgot Password Link */}
            <View style={styles.forgotPasswordRow}>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/forgot-password')}
                accessibilityRole="button"
                accessibilityLabel="Forgot Password"
                testID="login-forgot-password-link"
              >
                <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Submit Button */}
            <HBButton
              title="Sign In"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={handleLogin}
              style={styles.submitButton}
              testID="login-submit-button"
            />
          </View>

          {/* Footer Navigation */}
          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <Text style={styles.footerText}>{"Don't"} have an account? </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/register')}
                accessibilityRole="button"
                accessibilityLabel="Create Account"
                testID="login-register-link"
              >
                <Text style={styles.footerLinkBold}>Sign Up</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.footerRow, { marginTop: 12 }]}>
              <Text style={styles.footerText}>Are you a service provider? </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/worker-entry')}
                accessibilityRole="button"
                accessibilityLabel="Become a Worker"
                testID="login-worker-link"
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
    maxWidth: 300,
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
  forgotPasswordRow: {
    alignItems: 'flex-end',
    marginBottom: 20,
    marginTop: -4,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
  submitButton: {
    backgroundColor: colors.primary.DEFAULT,
  },
  footer: {
    alignItems: 'center',
    marginTop: 8,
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
