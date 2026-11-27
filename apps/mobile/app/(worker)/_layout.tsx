import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { colors } from '../../src/theme/colors';

export default function WorkerLayout() {
  const router = useRouter();
  const { isInitialized, isLoading, isAuthenticated, isWorker, isCustomer } = useAuth();

  // Route protection for all worker screens
  React.useEffect(() => {
    if (!isInitialized || isLoading) return;

    if (!isAuthenticated) {
      router.replace('/(auth)');
      return;
    }

    // Allow access if user is already a worker OR if user is a customer entering onboarding
    if (!isWorker && !isCustomer) {
      router.replace('/(auth)');
    }
  }, [isInitialized, isLoading, isAuthenticated, isWorker, isCustomer, router]);

  if (!isInitialized || isLoading || !isAuthenticated || (!isWorker && !isCustomer)) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary.DEFAULT} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="booking-detail" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
