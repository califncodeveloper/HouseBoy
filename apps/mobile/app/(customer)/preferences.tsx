import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  useCustomerPreferencesQuery,
  useUpdateCustomerPreferencesMutation,
} from '../../src/hooks/useCustomerQueries';
import { HBButton, LoadingSkeleton } from '../../src/components';
import { colors } from '../../src/theme/colors';
import { typography } from '../../src/theme/typography';

export default function PreferencesScreen() {
  const router = useRouter();
  const { data: preferences, isLoading } = useCustomerPreferencesQuery();
  const updatePreferencesMutation = useUpdateCustomerPreferencesMutation();

  const [language, setLanguage] = useState('en');
  const [promotionalNotifications, setPromotionalNotifications] = useState(false);

  useEffect(() => {
    if (preferences) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLanguage(preferences.preferredLanguage || 'en');
      setPromotionalNotifications(preferences.notifications?.promotional ?? false);
    }
  }, [preferences]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(customer)/(tabs)/profile');
    }
  };

  const handleSave = async () => {
    try {
      await updatePreferencesMutation.mutateAsync({
        preferredLanguage: language,
        promotionalNotifications,
      });
      Alert.alert('Preferences Saved', 'Your account preferences have been updated.', [
        { text: 'OK', onPress: handleBack },
      ]);
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.message || err?.message || 'Could not update preferences.'
      );
    }
  };

  if (isLoading && !preferences) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account Preferences</Text>
        </View>
        <View style={styles.content}>
          <LoadingSkeleton width="100%" height={120} borderRadius={12} />
          <View style={{ height: 16 }} />
          <LoadingSkeleton width="100%" height={200} borderRadius={12} />
        </View>
      </SafeAreaView>
    );
  }

  const isSaving = updatePreferencesMutation.isPending;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          testID="preferences-back-button"
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} testID="preferences-screen-title">
            Account Preferences
          </Text>
          <Text style={styles.headerSubtitle}>Personalize language and notifications</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} testID="preferences-screen">
        {/* Language Selection */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>App & Service Language</Text>
          <Text style={styles.sectionSubtitle}>
            Choose your preferred language for communications, booking updates, and app menus.
          </Text>

          <View style={styles.languageOptions}>
            <TouchableOpacity
              style={[styles.languageCard, language === 'en' && styles.languageCardActive]}
              onPress={() => setLanguage('en')}
              testID="preference-lang-en"
            >
              <Text style={styles.langName}>English</Text>
              <Text style={styles.langCode}>EN (Standard)</Text>
              {language === 'en' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.languageCard, language === 'hi' && styles.languageCardActive]}
              onPress={() => setLanguage('hi')}
              testID="preference-lang-hi"
            >
              <Text style={styles.langName}>हिन्दी</Text>
              <Text style={styles.langCode}>HI (Hindi)</Text>
              {language === 'hi' && <Text style={styles.checkIcon}>✓</Text>}
            </TouchableOpacity>
          </View>
        </View>

        {/* Notification Preferences */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Notification Settings</Text>
          <Text style={styles.sectionSubtitle}>
            Configure the types of alerts and communications you want to receive.
          </Text>

          {/* Booking Updates - Locked ON */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextContainer}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.toggleTitle}>Booking Confirmation & Updates</Text>
                <View style={styles.essentialBadge}>
                  <Text style={styles.essentialBadgeText}>Essential</Text>
                </View>
              </View>
              <Text style={styles.toggleDescription}>
                Real-time confirmations, worker assignments, and scheduling notices.
              </Text>
            </View>
            <Switch
              value={true}
              disabled={true}
              trackColor={{ false: colors.border, true: colors.primary.DEFAULT }}
              thumbColor={colors.white}
              testID="toggle-booking-updates"
            />
          </View>

          <View style={styles.divider} />

          {/* Service Progress - Locked ON */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextContainer}>
              <View style={styles.titleBadgeRow}>
                <Text style={styles.toggleTitle}>Service Progress & Arrival</Text>
                <View style={styles.essentialBadge}>
                  <Text style={styles.essentialBadgeText}>Essential</Text>
                </View>
              </View>
              <Text style={styles.toggleDescription}>
                Worker en-route alerts, service commencement, and completion notices.
              </Text>
            </View>
            <Switch
              value={true}
              disabled={true}
              trackColor={{ false: colors.border, true: colors.primary.DEFAULT }}
              thumbColor={colors.white}
              testID="toggle-service-progress"
            />
          </View>

          <View style={styles.divider} />

          {/* Promotional Notifications - Configurable */}
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextContainer}>
              <Text style={styles.toggleTitle}>Promotions & Offers</Text>
              <Text style={styles.toggleDescription}>
                Discounts, seasonal service promotions, and new home care packages.
              </Text>
            </View>
            <Switch
              value={promotionalNotifications}
              onValueChange={setPromotionalNotifications}
              trackColor={{ false: colors.border, true: colors.primary.DEFAULT }}
              thumbColor={colors.white}
              testID="toggle-promotional-notifications"
            />
          </View>
        </View>

        {/* Informational Policy Notice */}
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>ℹ️ Device Notifications & Policy</Text>
          <Text style={styles.noticeText}>
            Push notifications are delivered through your device&apos;s notification system and require
            system notification permission. Essential booking alerts cannot be disabled as they are
            critical for service delivery. Disabling push notifications does not affect your
            in-app Notification Centre.
          </Text>
        </View>

        {/* Save Button */}
        <View style={styles.saveContainer}>
          <HBButton
            title={isSaving ? 'Saving Preferences...' : 'Save Preferences'}
            onPress={handleSave}
            loading={isSaving}
            disabled={isSaving}
            size="lg"
            testID="save-preferences-button"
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
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 16,
  },
  languageOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  languageCard: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    position: 'relative',
  },
  languageCardActive: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: '#F0F5FF',
  },
  langName: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
  },
  langCode: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  checkIcon: {
    position: 'absolute',
    top: 10,
    right: 10,
    color: colors.primary.DEFAULT,
    fontWeight: 'bold',
    fontSize: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  toggleTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  toggleTitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
  },
  essentialBadge: {
    backgroundColor: '#FEF3F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FECDCA',
  },
  essentialBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 9,
    color: '#B42318',
    fontWeight: typography.weights.semibold,
  },
  toggleDescription: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 12,
  },
  noticeCard: {
    backgroundColor: '#F8F9FC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  noticeTitle: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  noticeText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  saveContainer: {
    marginTop: 8,
  },
});
