import React, { useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { HBLogo } from '../../src/components/HBLogo';
import { HBButton } from '../../src/components/HBButton';
import { colors } from '../../src/theme/colors';
import { useAuth } from '../../src/hooks/useAuth';
import { useAuthNavigation } from '../../src/hooks/useAuthNavigation';
import { Glyph } from '../../src/components/Glyph';

export default function WelcomeScreen() {
  const router = useRouter();
  const { isAuthenticated, isWorker } = useAuth();
  const { canAccessCustomerRoutes, canAccessWorkerRoutes } = useAuthNavigation();

  // If already authenticated, redirect to the appropriate application route
  useEffect(() => {
    if (isAuthenticated) {
      if (canAccessCustomerRoutes && !isWorker) {
        router.replace('/(customer)/(tabs)');
      } else if (canAccessWorkerRoutes || isWorker) {
        router.replace('/(worker)/(tabs)');
      }
    }
  }, [isAuthenticated, canAccessCustomerRoutes, canAccessWorkerRoutes, isWorker, router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Hero Section */}
        <View style={styles.heroSection}>
          <HBLogo variant="full" size="lg" style={styles.logo} />
          <Text style={styles.tagline}>Your Home, Our Care.</Text>
          <View style={styles.divider} />
        </View>

        {/* Introduction Section */}
        <View style={styles.cardSection}>
          <Text style={styles.heading}>Trusted Home Services</Text>
          <Text style={styles.description}>
            Connecting homeowners with verified, skilled, and vetted service
            professionals for home cleaning, maintenance, repairs, and care.
          </Text>

          {/* Value Highlights */}
          <View style={styles.highlightsContainer}>
            <View style={styles.highlightItem}>
              <View style={[styles.highlightIconBg, { backgroundColor: colors.primary[50] }]}>
                <Glyph style={styles.highlightIcon}>🛡️</Glyph>
              </View>
              <View style={styles.highlightTextContainer}>
                <Text style={styles.highlightTitle}>Vetted Professionals</Text>
                <Text style={styles.highlightDesc}>Identity & background-checked service partners</Text>
              </View>
            </View>

            <View style={styles.highlightItem}>
              <View style={[styles.highlightIconBg, { backgroundColor: colors.secondary[50] }]}>
                <Glyph style={styles.highlightIcon}>⚡</Glyph>
              </View>
              <View style={styles.highlightTextContainer}>
                <Text style={styles.highlightTitle}>Seamless Booking</Text>
                <Text style={styles.highlightDesc}>Fast, transparent, and dependable service care</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <HBButton
            title="Get Started"
            variant="primary"
            size="lg"
            onPress={() => router.push('/(auth)/register')}
            style={styles.primaryButton}
            testID="welcome-get-started-button"
          />

          <HBButton
            title="Log In"
            variant="outline"
            size="lg"
            onPress={() => router.push('/(auth)/login')}
            style={styles.secondaryButton}
            testID="welcome-login-button"
          />


          <View style={styles.workerRow}>
            <Text style={styles.workerText}>Interested in offering services? </Text>
            <HBButton
              title="Become a Worker"
              variant="ghost"
              size="sm"
              onPress={() => router.push('/(auth)/worker-entry')}
              textStyle={styles.workerLinkText}
              style={styles.workerLinkButton}
              testID="welcome-worker-button"
            />
          </View>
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  heroSection: {
    alignItems: 'center',
    marginVertical: 12,
  },
  logo: {
    marginBottom: 8,
  },
  tagline: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.charcoal.DEFAULT,
    fontStyle: 'italic',
    letterSpacing: 0.2,
    marginTop: 4,
  },
  divider: {
    width: 60,
    height: 3,
    backgroundColor: colors.primary.DEFAULT,
    borderRadius: 2,
    marginTop: 12,
  },
  cardSection: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: 16,
    shadowColor: colors.charcoal.DEFAULT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  highlightsContainer: {
    gap: 14,
  },
  highlightItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlightIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  highlightIcon: {
    fontSize: 20,
  },
  highlightTextContainer: {
    flex: 1,
  },
  highlightTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.charcoal.DEFAULT,
    marginBottom: 2,
  },
  highlightDesc: {
    fontSize: 12,
    color: colors.text.muted,
  },
  actionsSection: {
    gap: 12,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: colors.primary.DEFAULT,
  },
  secondaryButton: {
    borderColor: colors.primary.DEFAULT,
  },
  workerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  workerText: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  workerLinkButton: {
    minHeight: 32,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  workerLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.secondary.DEFAULT,
  },
});
