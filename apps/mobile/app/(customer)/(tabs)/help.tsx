import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../../src/theme/colors';
import { typography } from '../../../src/theme/typography';
import { HBButton } from '../../../src/components';
import { Glyph } from '../../../src/components/Glyph';

export default function CustomerHelpScreen() {
  const handleContactSupport = () => {
    Alert.alert(
      'House Boy Support',
      'Support desk is available Monday-Saturday from 8:00 AM to 8:00 PM IST.\n\nEmail: support@houseboy.app\nPhone: 1800-HB-CARE',
      [{ text: 'OK' }]
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <Text style={styles.headerSubtitle}>House Boy Care and FAQs</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container} testID="customer-help-screen">
        <View style={styles.card}>
          <Glyph style={styles.cardIcon}>💬</Glyph>
          <Text style={styles.cardTitle}>Need Assistance?</Text>
          <Text style={styles.cardDesc}>
            Our customer care team is dedicated to providing high-quality support for all your home service needs.
          </Text>
          <HBButton
            title="Contact Support Desk"
            variant="primary"
            size="md"
            onPress={handleContactSupport}
            style={styles.cardButton}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>

          <View style={styles.faqItem}>
            <Text style={styles.faqQuestion}>How are House Boy workers vetted?</Text>
            <Text style={styles.faqAnswer}>
              All professionals undergo comprehensive identity verification, background checks, and trade skill certifications before approval.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqQuestion}>How does billing work?</Text>
            <Text style={styles.faqAnswer}>
              Payment is securely processed via authorized payment methods once your booking is accepted and completed.
            </Text>
          </View>

          <View style={styles.faqItem}>
            <Text style={styles.faqQuestion}>What is the cancellation policy?</Text>
            <Text style={styles.faqAnswer}>
              Bookings can be cancelled free of charge up to 2 hours before the scheduled appointment start time.
            </Text>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  headerSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  container: {
    padding: 20,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  cardIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 6,
  },
  cardDesc: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  cardButton: {
    width: '100%',
  },
  section: {
    marginTop: 8,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
    marginBottom: 12,
  },
  faqItem: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  faqQuestion: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  faqAnswer: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
  },
});
