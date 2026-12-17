import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Leaf } from "lucide-react-native";
import {
  Button,
  OfflineBanner,
  ServiceUnavailableCard,
} from "@/components/ui";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function SplashScreen() {
  const router = useRouter();
  const hasSeenOnboarding = useAppStore((s) => s.hasSeenOnboarding);
  const [statusMessage, setStatusMessage] = useState("Checking session...");
  const [unconfigured, setUnconfigured] = useState(false);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (!isSupabaseConfigured) {
        if (!active) return;
        setUnconfigured(true);
        setStatusMessage("Backend environment variables not configured.");
        return;
      }

      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          if (active) setUnconfigured(true);
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active) return;
        if (session?.user) {
          router.replace("/(tabs)/home");
        } else if (!hasSeenOnboarding) {
          router.replace("/(auth)/onboarding");
        } else {
          router.replace("/(auth)/login");
        }
      } catch {
        if (!active) return;
        if (!hasSeenOnboarding) {
          router.replace("/(auth)/onboarding");
        } else {
          router.replace("/(auth)/login");
        }
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [hasSeenOnboarding, router]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <OfflineBanner />
      <View style={styles.container}>
        <View style={styles.logoCircle}>
          <Leaf size={44} color={colors.surface} />
        </View>
        <Text style={styles.brand}>EcoLoop</Text>
        <Text style={styles.tagline}>
          Reuse First • Recycle Second • Dispose Responsibly
        </Text>

        {unconfigured ? (
          <View style={styles.unconfiguredWrap}>
            <ServiceUnavailableCard
              serviceName="Supabase Backend"
              missingVars={[
                "EXPO_PUBLIC_SUPABASE_URL",
                "EXPO_PUBLIC_SUPABASE_ANON_KEY",
              ]}
            />
            <Button
              title={hasSeenOnboarding ? "Continue to Sign In" : "View App Overview"}
              variant="outline"
              fullWidth
              onPress={() =>
                router.replace(
                  hasSeenOnboarding ? "/(auth)/login" : "/(auth)/onboarding"
                )
              }
            />
          </View>
        ) : (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color={colors.forest} />
            <Text style={styles.status}>{statusMessage}</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  logoCircle: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  brand: {
    ...typography.hero,
    color: colors.forest,
    marginBottom: spacing.xs,
  },
  tagline: {
    ...typography.caption,
    color: colors.mutedText,
    textAlign: "center",
    marginBottom: spacing.xxl,
  },
  loaderWrap: {
    alignItems: "center",
    gap: spacing.md,
  },
  status: {
    ...typography.body,
    color: colors.mutedText,
  },
  unconfiguredWrap: {
    width: "100%",
    gap: spacing.md,
  },
});
