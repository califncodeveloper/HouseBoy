import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { HBLogo } from '../../src/components/HBLogo';
import { HBButton } from '../../src/components/HBButton';
import { colors } from '../../src/theme/colors';
import { Glyph } from '../../src/components/Glyph';

export default function WorkerEntryScreen() {
  const router = useRouter();
  const { isAuthenticated, workerProfile } = useAuth();
  const [showUnavailableModal, setShowUnavailableModal] = useState(false);

  const steps = [
    {
      number: '1',
      title: 'Submit Personal Information',
      desc: 'Provide your full legal name, verified contact information, and primary service coverage area.',
      icon: '📝',
    },
    {
      number: '2',
      title: 'Experience & Service Skills',
      desc: 'Detail your professional trade experience, certifications, and specific home-service proficiencies.',
      icon: '🛠️',
    },
    {
      number: '3',
      title: 'Complete Identity Verification',
      desc: 'Upload government-issued identification and complete mandatory safety and background screening.',
      icon: '🔍',
    },
    {
      number: '4',
      title: 'Administrative Approval',
      desc: 'Our operations team thoroughly audits credentials before activating service partner access.',
      icon: '✅',
    },
  ];

  const handleApplyPress = () => {
    if (isAuthenticated) {
      router.push((workerProfile ? '/(worker)/(tabs)/profile' : '/(worker)/onboarding') as never);
      return;
    }
    router.push('/(auth)/register');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <HBLogo variant="horizontal" size="md" style={styles.logo} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>SERVICE PARTNER PROGRAM</Text>
          </View>
          <Text style={styles.title}>Become a House Boy Professional</Text>
          <Text style={styles.subtitle}>
            Join our trusted network of vetted home care specialists and grow your service business.
          </Text>
        </View>

        {/* Verification Requirements Checklist */}
        <View style={styles.card}>
          <Text style={styles.cardHeading}>4-Step Vetting & Onboarding Process</Text>
          <Text style={styles.cardSubtext}>
            House Boy maintains rigorous standards to ensure customer safety and high service quality.
          </Text>

          <View style={styles.stepsContainer}>
            {steps.map((step) => (
              <View key={step.number} style={styles.stepItem} testID={`worker-step-${step.number}`}>
                <View style={styles.stepIconContainer}>
                  <Glyph style={styles.stepIcon}>{step.icon}</Glyph>
                  <View style={styles.stepNumberBadge}>
                    <Text style={styles.stepNumberText}>{step.number}</Text>
                  </View>
                </View>
                <View style={styles.stepTextContainer}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Notice of Vetting Standards */}
        <View style={styles.securityNoticeCard}>
          <Text style={styles.securityNoticeTitle}>Zero-Compromise Trust Guarantee</Text>
          <Text style={styles.securityNoticeText}>
            Every provider is individually verified. Worker accounts remain inactive until all background
            checks and trade qualifications are formally approved by House Boy administration.
          </Text>
        </View>

        {/* Action Button */}
        <View style={styles.actionsContainer}>
          <HBButton
            title="Apply Now as Service Worker"
            variant="secondary"
            size="lg"
            onPress={handleApplyPress}
            style={styles.applyButton}
            testID="worker-apply-button"
          />

          <View style={styles.footerRow}>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/login')}
              accessibilityRole="button"
              accessibilityLabel="Return to Sign In"
              style={styles.returnButton}
              testID="worker-return-login-button"
            >
              <Text style={styles.returnButtonText}>← Return to Customer Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Onboarding Not Yet Available Modal */}
      <Modal
        visible={showUnavailableModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnavailableModal(false)}
        testID="worker-unavailable-modal"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconBg}>
              <Glyph style={styles.modalIcon}>🏗️</Glyph>
            </View>

            <Text style={styles.modalTitle}>Worker Onboarding In Progress</Text>
            <Text style={styles.modalMessage}>
              The House Boy Worker Application Portal and automated identity verification backend
              are currently in active development for Stage 9.
            </Text>
            <Text style={styles.modalSubMessage}>
              Direct client worker role assignment is prohibited by security policy. For early partner
              onboarding inquiries, please contact partner-support@houseboy.app.
            </Text>

            <HBButton
              title="Understood"
              variant="primary"
              size="md"
              onPress={() => setShowUnavailableModal(false)}
              style={styles.modalDismissButton}
              testID="worker-modal-dismiss-button"
            />
          </View>
        </View>
      </Modal>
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
  badge: {
    backgroundColor: colors.secondary[50],
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.secondary[200],
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary[700],
    letterSpacing: 0.8,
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
  card: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.charcoal.DEFAULT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 16,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    marginBottom: 4,
  },
  cardSubtext: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 18,
  },
  stepsContainer: {
    gap: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    position: 'relative',
  },
  stepIcon: {
    fontSize: 20,
  },
  stepNumberBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  stepTextContainer: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.charcoal.DEFAULT,
    marginBottom: 2,
  },
  stepDesc: {
    fontSize: 12,
    color: colors.text.secondary,
    lineHeight: 17,
  },
  securityNoticeCard: {
    backgroundColor: colors.primary[50],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.primary[200],
    padding: 16,
    marginBottom: 20,
  },
  securityNoticeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary[700],
    marginBottom: 4,
  },
  securityNoticeText: {
    fontSize: 12,
    color: colors.primary[900],
    lineHeight: 17,
  },
  actionsContainer: {
    gap: 12,
  },
  applyButton: {
    backgroundColor: colors.secondary.DEFAULT,
  },
  footerRow: {
    alignItems: 'center',
    marginTop: 6,
  },
  returnButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  returnButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary.DEFAULT,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24, 34, 48, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    shadowColor: colors.charcoal.DEFAULT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalIconBg: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.secondary[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalIcon: {
    fontSize: 30,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.charcoal.DEFAULT,
    textAlign: 'center',
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 8,
  },
  modalSubMessage: {
    fontSize: 12,
    color: colors.text.muted,
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 20,
  },
  modalDismissButton: {
    width: '100%',
    backgroundColor: colors.primary.DEFAULT,
  },
});
