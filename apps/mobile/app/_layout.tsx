import "../src/theme/global.css";
import React, { useEffect } from "react";
import { LogBox } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../src/services/queryClient";
import { initAuthListener } from "../src/services/auth.service";
import { WorkerJobAlarm } from "../src/components/WorkerJobAlarm";

// Dev-only: keep warning banners off the bottom buttons (deprecated ImageBackground in a dependency, API error logs).
LogBox.ignoreLogs(["ImageBackground is deprecated", "[API Diagnostics]"]);

export default function RootLayout() {
  useEffect(() => {
    // Initialize Firebase authentication listener to restore session on app start
    const unsubscribe = initAuthListener();
    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "#F8F9FA" },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(customer)" options={{ headerShown: false }} />
          <Stack.Screen name="(worker)" options={{ headerShown: false }} />
        </Stack>
        <WorkerJobAlarm />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
