import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
export { ErrorBoundary } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { ServiceUnconfiguredError } from "@/services/errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { colors } from "@/theme/tokens";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (failureCount, error) => {
        if (error instanceof ServiceUnconfiguredError) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

function RootServicesBridge() {
  const router = useRouter();
  useNetworkStatus();

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        router.replace("/(auth)/login");
      } else if (event === "SIGNED_IN" && session?.user) {
        void queryClient.invalidateQueries();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <RootServicesBridge />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.canvas },
            animation: "slide_from_right",
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="scanner/camera" />
          <Stack.Screen name="scanner/preview" />
          <Stack.Screen name="scanner/result" />
          <Stack.Screen name="scanner/history" />
          <Stack.Screen name="marketplace/create" />
          <Stack.Screen name="marketplace/[id]" />
          <Stack.Screen name="marketplace/my-listings" />
          <Stack.Screen name="marketplace/my-claims" />
          <Stack.Screen name="requests/create" />
          <Stack.Screen name="requests/[id]" />
          <Stack.Screen name="transactions/[id]" />
          <Stack.Screen name="transactions/[id]/schedule" />
          <Stack.Screen name="transactions/[id]/report" />
          <Stack.Screen name="messaging/index" />
          <Stack.Screen name="messaging/[id]" />
          <Stack.Screen name="notifications/index" />
          <Stack.Screen name="rewards/achievements" />
          <Stack.Screen name="rewards/catalog" />
          <Stack.Screen name="rewards/redemptions" />
          <Stack.Screen name="impact/index" />
          <Stack.Screen name="profile/settings" />
          <Stack.Screen name="profile/privacy" />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
