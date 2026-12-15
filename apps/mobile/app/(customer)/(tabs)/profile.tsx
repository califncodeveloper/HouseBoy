import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../src/hooks/useAuth';
import { useCustomerProfileQuery } from '../../../src/hooks/useCustomerQueries';
import { HBButton, ErrorState, LoadingSkeleton } from '../../../src/components';
import { NotificationCenterModal } from '../../../src/components/NotificationCenterModal';
import { sendPasswordReset } from '../../../src/services/auth.service';
import { colors } from '../../../src/theme/colors';
import { UserRole } from '../../../src/types/auth.types';
import { typography } from '../../../src/theme/typography';
import { Glyph } from '../../../src/components/Glyph';

export default function CustomerProfileScreen() {
  const router = useRouter();
  const { userProfile, workerProfile, roles, setActiveRole, isWorkerApproved, isWorkerPending, logout } = useAuth();
  const {
    data: profileData,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useCustomerProfileQuery();

  const [notificationModalVisible, setNotificationModalVisible] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  // Fallback to auth store if query is pending
  const profile = profileData || {
    id: userProfile?.id || '',
    userId: userProfile?.id || '',
    fullName: userProfile?.fullName || 'Valued Customer',
    email: userProfile?.email || 'customer@houseboy.app',
    phone: userProfile?.phone || null,
    avatarUrl: userProfile?.avatarUrl || null,
    status: userProfile?.status || 'ACTIVE',
    preferredLanguage: 'en',
    emergencyContactName: null,
    emergencyContactPhone: null,
    specialInstructions: null,
    emailVerified: userProfile?.emailVerified || false,
    phoneVerified: userProfile?.phoneVerified || false,
    createdAt: userProfile?.createdAt ? String(userProfile.createdAt) : '',
    updatedAt: userProfile?.updatedAt ? String(userProfile.updatedAt) : '',
  };

  const formattedJoinDate = React.useMemo(() => {
    if (!profile.createdAt) return 'Member since 2026';
    try {
      const d = new Date(profile.createdAt);
      return `Member since ${d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
    } catch {
      return 'Member since 2026';
    }
  }, [profile.createdAt]);

  const handlePasswordReset = () => {
    if (!profile.email) return;

    Alert.alert(
      'Reset Password',
      `Send a password reset email to ${profile.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Email',
          onPress: async () => {
            try {
              setResettingPassword(true);
              await sendPasswordReset(profile.email);
              Alert.alert(
                'Password Reset Email Sent',
                'Please check your inbox and follow the instructions to set a new password.'
              );
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to send password reset email.');
            } finally {
              setResettingPassword(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Sign Out',
      'Signing out will remove your active session on this device. Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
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
  };

  if (isLoading && !profileData) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>Account settings and preferences</Text>
        </View>
        <View style={styles.loaderContainer}>
          <LoadingSkeleton width="100%" height={160} borderRadius={16} />
          <View style={{ height: 16 }} />
          <LoadingSkeleton width="100%" height={140} borderRadius={16} />
          <View style={{ height: 16 }} />
          <LoadingSkeleton width="100%" height={180} borderRadius={16} />
        </View>
      </SafeAreaView>
    );
  }

  if (isError && !profileData) {
    return (
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Profile</Text>
        </View>
        <ErrorState
          title="Could not load profile"
          message={(error as any)?.message || 'Unable to retrieve customer profile data.'}
          onRetry={refetch}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
        <Text style={styles.headerSubtitle}>Account settings and preferences</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        testID="customer-profile-screen"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            colors={[colors.primary.DEFAULT]}
          />
        }
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrapper}>
            {profile.avatarUrl ? (
              <Image
                source={{ uri: profile.avatarUrl }}
                style={styles.avatarImage}
                testID="profile-avatar-image"
              />
            ) : (
              <View style={styles.avatarContainer}>
                <Glyph style={styles.avatarText}>👤</Glyph>
              </View>
            )}
          </View>
          <Text style={styles.userName} testID="profile-user-name">
            {profile.fullName}
          </Text>
          <Text style={styles.userEmail} testID="profile-user-email">
            {profile.email}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.statusPill}>
              <Text style={styles.statusText}>{profile.status.toUpperCase()}</Text>
            </View>
            <Text style={styles.joinDateText}>{formattedJoinDate}</Text>
          </View>

          <TouchableOpacity
            style={styles.editProfileButton}
            activeOpacity={0.7}
            onPress={() => router.push('/(customer)/edit-profile' as never)}
            testID="edit-profile-action"
          >
            <Text style={styles.editProfileButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Section 1: My Account */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>My Account</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone Number</Text>
            <Text style={styles.infoValue}>
              {profile.phone ? profile.phone : 'Not provided'}
            </Text>
          </View>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => router.push('/(customer)/addresses' as never)}
            testID="profile-addresses-shortcut"
          >
            <View style={styles.menuItemLeft}>
              <Glyph style={styles.menuIcon}>📍</Glyph>
              <View>
                <Text style={styles.menuLabel}>Saved Addresses</Text>
                <Text style={styles.menuSubtext}>Manage home, work and service locations</Text>
              </View>
            </View>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          {roles.includes(UserRole.WORKER) ? (
            <TouchableOpacity
              style={[styles.menuItem, styles.roleSwitcherHighlight]}
              activeOpacity={0.7}
              onPress={() => {
                setActiveRole(UserRole.WORKER);
                router.replace('/(worker)/(tabs)');
              }}
              testID="profile-switch-to-worker-mode"
            >
              <View style={styles.menuItemLeft}>
                <Glyph style={styles.menuIcon}>🔄</Glyph>
                <View>
                  <Text style={[styles.menuLabel, { color: colors.primary.DEFAULT, fontWeight: '700' }]}>
                    Switch to Worker Mode
                  </Text>
                  <Text style={styles.menuSubtext}>
                    {isWorkerApproved
                      ? 'Access jobs, offers and worker dashboard'
                      : isWorkerPending
                        ? 'View pending worker onboarding status'
                        : 'Access worker workspace'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.menuChevron, { color: colors.primary.DEFAULT, fontWeight: 'bold' }]}>›</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.menuItem}
              activeOpacity={0.7}
              onPress={() => router.push('/(worker)/onboarding' as never)}
              testID="profile-worker-onboarding-shortcut"
            >
              <View style={styles.menuItemLeft}>
                <Glyph style={styles.menuIcon}>🛠️</Glyph>
                <View>
                  <Text style={styles.menuLabel}>
                    {workerProfile ? 'Worker Profile & Verification' : 'Become a Service Worker'}
                  </Text>
                  <Text style={styles.menuSubtext}>Earn money offering home services</Text>
                </View>
              </View>
              <Text style={styles.menuChevron}>›</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Section 2: Preferences */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Preferences</Text>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => router.push('/(customer)/preferences' as never)}
            testID="profile-preferences-shortcut"
          >
            <View style={styles.menuItemLeft}>
              <Glyph style={styles.menuIcon}>⚙️</Glyph>
              <View>
                <Text style={styles.menuLabel}>Account Preferences</Text>
                <Text style={styles.menuSubtext}>
                  Language ({profile.preferredLanguage === 'hi' ? 'Hindi' : 'English'}) & Notifications
                </Text>
              </View>
            </View>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => setNotificationModalVisible(true)}
            testID="profile-notifications-shortcut"
          >
            <View style={styles.menuItemLeft}>
              <Glyph style={styles.menuIcon}>🔔</Glyph>
              <View>
                <Text style={styles.menuLabel}>Notification Centre</Text>
                <Text style={styles.menuSubtext}>View past booking alerts and messages</Text>
              </View>
            </View>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Section 3: Security & Session */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionHeader}>Security & Account</Text>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={handlePasswordReset}
            disabled={resettingPassword}
            testID="profile-password-reset-action"
          >
            <View style={styles.menuItemLeft}>
              <Glyph style={styles.menuIcon}>🔒</Glyph>
              <View>
                <Text style={styles.menuLabel}>Reset Password</Text>
                <Text style={styles.menuSubtext}>Receive a secure reset link via email</Text>
              </View>
            </View>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => router.push('/(customer)/delete-account' as never)}
            testID="profile-delete-account-shortcut"
          >
            <View style={styles.menuItemLeft}>
              <Glyph style={styles.menuIcon}>⚠️</Glyph>
              <View>
                <Text style={[styles.menuLabel, { color: colors.status.error }]}>
                  Delete Account
                </Text>
                <Text style={styles.menuSubtext}>Request account removal and data purge</Text>
              </View>
            </View>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Sign Out Button */}
        <View style={styles.actionsContainer}>
          <HBButton
            title="Sign Out"
            variant="outline"
            size="lg"
            onPress={handleLogout}
            style={styles.signOutButton}
            testID="customer-signout-button"
          />
        </View>
      </ScrollView>

      {/* Notification Center Modal */}
      <NotificationCenterModal
        visible={notificationModalVisible}
        onClose={() => setNotificationModalVisible(false)}
      />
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
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  loaderContainer: {
    padding: 20,
  },
  container: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  profileCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.charcoal[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  avatarWrapper: {
    marginBottom: 12,
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.charcoal[100],
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary.DEFAULT,
  },
  avatarText: {
    fontSize: 36,
  },
  userName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  userEmail: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    marginBottom: 14,
  },
  statusPill: {
    backgroundColor: '#ECFDF3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ABEFC6',
  },
  statusText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: '#067647',
  },
  joinDateText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  editProfileButton: {
    backgroundColor: '#F0F4FE',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D0D5DD',
  },
  editProfileButtonText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.primary.DEFAULT,
  },
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeader: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.text.primary,
    marginBottom: 12,
  },
  infoRow: {
    paddingVertical: 6,
  },
  infoLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoValue: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
    fontWeight: typography.weights.medium,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    fontSize: 20,
    marginRight: 12,
    width: 24,
    textAlign: 'center',
  },
  menuLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text.primary,
  },
  menuSubtext: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 2,
  },
  menuChevron: {
    fontSize: 20,
    color: colors.charcoal[400],
    marginLeft: 8,
  },
  roleSwitcherHighlight: {
    backgroundColor: '#F0FDF4',
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  actionsContainer: {
    marginTop: 8,
  },
  signOutButton: {
    borderColor: colors.status.error,
  },
});
