import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/hooks/useAuth';
import { HBLogo } from '../src/components/HBLogo';
import { HBButton } from '../src/components/HBButton';
import { colors } from '../src/theme/colors';
import { UserRole } from '../src/types/auth.types';
import { Glyph } from '../src/components/Glyph';

export default function RootIndexScreen() {
  const router = useRouter();
  const {
    isInitialized,
    isLoading,
    isAuthenticated,
    isSuspended,
    isInactive,
    roles,
    activeRole,
    logout,
  } = useAuth();

  useEffect(() => {
    if (!isInitialized || isLoading) {
      return;
    }

    if (!isAuthenticated) {
      router.replace('/(auth)');
      return;
    }

    // Role-based destination routing respecting active selected mode
    if (!isSuspended && !isInactive) {
      if (activeRole === UserRole.WORKER && roles.includes(UserRole.WORKER)) {
        router.replace('/(worker)/(tabs)');
      } else if (activeRole === UserRole.CUSTOMER && roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else if (roles.includes(UserRole.WORKER) && !roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(worker)/(tabs)');
      } else if (roles.includes(UserRole.CUSTOMER)) {
        router.replace('/(customer)/(tabs)');
      } else if (roles.includes(UserRole.WORKER)) {
        router.replace('/(worker)/(tabs)');
      }
    }
  }, [isInitialized, isLoading, isAuthenticated, isSuspended, isInactive, roles, activeRole, router]);

  // Loading / Initializing screen with official logo
  if (!isInitialized || isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <HBLogo variant="full" size="lg" style={styles.logo} />
        <ActivityIndicator size="large" color={colors.primary.DEFAULT} style={styles.spinner} />
        <Text style={styles.loadingText}>Initializing House Boy session...</Text>
      </SafeAreaView>
    );
  }

  // Account suspended or inactive notice screens
  if (isSuspended || isInactive) {
    return (
      <SafeAreaView style={styles.statusContainer}>
        <View style={styles.statusCard}>
          <Glyph style={styles.statusIcon}>{isSuspended ? '🚫' : '⏸️'}</Glyph>
          <Text style={styles.statusTitle}>
            {isSuspended ? 'Account Suspended' : 'Account Inactive'}
          </Text>
          <Text style={styles.statusDesc}>
            {isSuspended
              ? 'Your account has been suspended by administration. If you believe this is an error, please reach out to customer care.'
              : 'Your account is currently inactive. Please contact support to reactivate your access.'}
          </Text>
          <HBButton
            title="Sign Out"
            variant="outline"
            size="md"
            onPress={async () => {
              await logout();
              router.replace('/(auth)');
            }}
            style={styles.signOutButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    marginBottom: 24,
  },
  spinner: {
    marginVertical: 16,
  },
  loadingText: {
    fontSize: 14,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  statusContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  statusCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
    shadowColor: colors.charcoal.DEFAULT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statusIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 8,
    textAlign: 'center',
  },
  statusDesc: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  signOutButton: {
    width: '100%',
    borderColor: colors.primary.DEFAULT,
  },
});
