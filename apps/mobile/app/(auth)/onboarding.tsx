import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { useCameraPermissions } from "expo-camera";
import {
  Bell,
  Camera,
  CheckCircle2,
  MapPin,
  Recycle,
  RefreshCw,
  ShieldAlert,
} from "lucide-react-native";
import { Badge, Button, Card, ScreenContainer } from "@/components/ui";
import { isDemoAccountConfigured } from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const PHILOSOPHY_STEPS = [
  {
    order: "1. REUSE FIRST",
    title: "Share usable items locally",
    desc: "Offer clean jars, tools, books, packaging, or craft supplies to neighbors, schools, gardeners, and artisans before throwing anything away.",
    icon: RefreshCw,
    bg: colors.mintSoft,
    fg: colors.forest,
  },
  {
    order: "2. RECYCLE SECOND",
    title: "Match your municipal bin rules",
    desc: "Use Cloud Vision AI + local rules to separate clean recyclables (BLUE) and organics (GREEN) without contaminating batches.",
    icon: Recycle,
    bg: colors.blueBinBg,
    fg: colors.blueBin,
  },
  {
    order: "3. DISPOSE RESPONSIBLY",
    title: "Keep hazardous waste out of regular bins",
    desc: "Batteries, e-waste, and chemical items (RED) are flagged with safety warnings and special drop-off guidance.",
    icon: ShieldAlert,
    bg: colors.redBinBg,
    fg: colors.redBin,
  },
] as const;

export default function OnboardingScreen() {
  const router = useRouter();
  const setHasSeenOnboarding = useAppStore((s) => s.setHasSeenOnboarding);
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();
  const [locationGranted, setLocationGranted] = useState(false);
  const [notificationsGranted, setNotificationsGranted] = useState(false);

  const handleRequestLocation = async () => {
    const res = await Location.requestForegroundPermissionsAsync();
    setLocationGranted(res.status === "granted");
  };

  const handleRequestNotifications = async () => {
    const res = await Notifications.requestPermissionsAsync();
    setNotificationsGranted(res.status === "granted");
  };

  const handleContinue = (target: "/(auth)/register" | "/(auth)/login") => {
    setHasSeenOnboarding(true);
    router.replace(target);
  };

  return (
    <ScreenContainer edges={["top", "bottom"]}>
      <View style={styles.hero}>
        <Badge label="Circular Neighborhood Network" variant="mint" />
        <Text style={styles.heroTitle}>Welcome to EcoLoop</Text>
        <Text style={styles.heroSubtitle}>
          REUSE FIRST → RECYCLE SECOND → DISPOSE RESPONSIBLY
        </Text>
      </View>

      <View style={styles.section}>
        {PHILOSOPHY_STEPS.map((step) => {
          const IconComponent = step.icon;
          return (
            <Card key={step.order} style={styles.stepCard}>
              <View style={styles.stepRow}>
                <View style={[styles.stepIcon, { backgroundColor: step.bg }]}>
                  <IconComponent size={22} color={step.fg} />
                </View>
                <View style={styles.stepBody}>
                  <Text style={styles.stepOrder}>{step.order}</Text>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            </Card>
          );
        })}
      </View>

      <Card variant="muted" style={styles.permCard}>
        <Text style={styles.permTitle}>Optional Device Permissions</Text>
        <Text style={styles.permSubtitle}>
          You can grant these now or later when scanning or browsing nearby items. Exact household coordinates are never stored publicly.
        </Text>

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <Camera size={18} color={colors.forest} />
            <Text style={styles.permLabel}>Camera (AI waste & barcode scan)</Text>
          </View>
          {cameraPerm?.granted ? (
            <CheckCircle2 size={20} color={colors.greenBin} />
          ) : (
            <Button
              title="Allow"
              size="sm"
              variant="outline"
              onPress={() => void requestCameraPerm()}
            />
          )}
        </View>

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <MapPin size={18} color={colors.forest} />
            <Text style={styles.permLabel}>Approximate Location (~250m grid)</Text>
          </View>
          {locationGranted ? (
            <CheckCircle2 size={20} color={colors.greenBin} />
          ) : (
            <Button
              title="Allow"
              size="sm"
              variant="outline"
              onPress={() => void handleRequestLocation()}
            />
          )}
        </View>

        <View style={styles.permRow}>
          <View style={styles.permInfo}>
            <Bell size={18} color={colors.forest} />
            <Text style={styles.permLabel}>Pickup & Request Match Alerts</Text>
          </View>
          {notificationsGranted ? (
            <CheckCircle2 size={20} color={colors.greenBin} />
          ) : (
            <Button
              title="Allow"
              size="sm"
              variant="outline"
              onPress={() => void handleRequestNotifications()}
            />
          )}
        </View>
      </Card>

      <View style={styles.ctaGroup}>
        <Button
          title="Create Account"
          variant="primary"
          size="lg"
          fullWidth
          onPress={() => handleContinue("/(auth)/register")}
        />
        <Button
          title={
            isDemoAccountConfigured
              ? "Sign In / Demo Login"
              : "I Already Have an Account"
          }
          variant="outline"
          size="lg"
          fullWidth
          onPress={() => handleContinue("/(auth)/login")}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginBottom: spacing.xl,
    gap: spacing.sm,
  },
  heroTitle: {
    ...typography.hero,
    color: colors.forest,
  },
  heroSubtitle: {
    ...typography.label,
    color: colors.mint,
  },
  section: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  stepCard: {
    padding: spacing.lg,
  },
  stepRow: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
  },
  stepIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBody: {
    flex: 1,
  },
  stepOrder: {
    ...typography.micro,
    color: colors.mint,
    marginBottom: 2,
  },
  stepTitle: {
    ...typography.h3,
    color: colors.charcoal,
    marginBottom: spacing.xs,
  },
  stepDesc: {
    ...typography.caption,
    color: colors.mutedText,
  },
  permCard: {
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  permTitle: {
    ...typography.h3,
    color: colors.charcoal,
  },
  permSubtitle: {
    ...typography.caption,
    color: colors.mutedText,
  },
  permRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  permInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  permLabel: {
    ...typography.body,
    fontSize: 14,
    color: colors.charcoal,
    flex: 1,
  },
  ctaGroup: {
    gap: spacing.md,
  },
});
