import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, LogOut } from "lucide-react-native";
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useRegisterPushToken } from "@/features/messaging/useMessaging";
import {
  fetchCurrentProfile,
  signOutUser,
  updateCurrentProfile,
} from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import { PickupPreference } from "@/types/domain";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const MUNICIPALITIES = [
  { code: "DEFAULT_URBAN", label: "Default Urban" },
  { code: "BENGALURU_BBMP", label: "Bengaluru (BBMP)" },
  { code: "MUMBAI_BMC", label: "Mumbai (BMC)" },
  { code: "SAN_FRANCISCO_SF", label: "San Francisco (SF)" },
];

const PICKUP_OPTIONS: Array<{ value: PickupPreference; label: string }> = [
  { value: "APARTMENT_GATE", label: "Apartment Gate" },
  { value: "COMMON_AREA", label: "Common Area" },
  { value: "PUBLIC_LANDMARK", label: "Public Landmark" },
];

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const storeMunicipality = useAppStore((s) => s.municipalityCode);
  const setStoreMunicipality = useAppStore((s) => s.setMunicipalityCode);
  const setStorePickup = useAppStore((s) => s.setPreferredPickup);

  const profileQuery = useQuery({
    queryKey: ["profile", "current"],
    queryFn: fetchCurrentProfile,
    enabled: isSupabaseConfigured,
  });

  const pushMutation = useRegisterPushToken();
  const [municipality, setMunicipality] = useState(storeMunicipality);
  const [pickupOptions, setPickupOptions] = useState<PickupPreference[]>([
    "APARTMENT_GATE",
  ]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    if (p.municipality_code) setMunicipality(p.municipality_code);
    if (p.preferred_pickup_options?.length) {
      setPickupOptions(p.preferred_pickup_options);
    }
  }, [profileQuery.data]);

  const togglePickupOption = (pref: PickupPreference) => {
    setPickupOptions((prev) => {
      if (prev.includes(pref)) {
        return prev.length > 1 ? prev.filter((p) => p !== pref) : prev;
      }
      return [...prev, pref];
    });
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await updateCurrentProfile({
        municipalityCode: municipality,
        preferredPickupOptions: pickupOptions,
      });
      setStoreMunicipality(municipality);
      if (pickupOptions[0]) setStorePickup(pickupOptions[0]);
      await queryClient.invalidateQueries({ queryKey: ["profile", "current"] });
      setStatusMsg("Settings saved.");
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterPush = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await pushMutation.mutateAsync();
    if (res.registered) {
      setStatusMsg("Android push notifications enabled.");
    } else {
      setStatusMsg(res.reason ?? `Push status: ${res.status}`);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOutUser();
      setSignOutOpen(false);
      router.replace("/(auth)/login");
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
      setSignOutOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="Settings" showBack>
        <ServiceUnavailableCard
          serviceName="Account Settings"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Settings" showBack>
      {profileQuery.isLoading ? (
        <LoadingView message="Loading settings..." />
      ) : profileQuery.error ? (
        <ErrorView
          message={getReadableErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <View style={styles.content}>
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Municipality Ruleset</Text>
            <Text style={styles.helperText}>
              Used by Cloud Vision AI to match your local GREEN/BLUE/RED disposal bins.
            </Text>
            <View style={styles.chipsWrap}>
              {MUNICIPALITIES.map((m) => {
                const active = municipality === m.code;
                return (
                  <Pressable
                    key={m.code}
                    onPress={() => setMunicipality(m.code)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Preferred Pickup Locations</Text>
            <View style={styles.chipsWrap}>
              {PICKUP_OPTIONS.map((opt) => {
                const active = pickupOptions.includes(opt.value);
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => togglePickupOption(opt.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Button
            title="Save Preferences"
            size="lg"
            fullWidth
            loading={saving}
            onPress={() => void handleSaveSettings()}
          />

          <Card variant="muted" style={styles.card}>
            <Text style={styles.sectionTitle}>Android Push Notifications</Text>
            <Text style={styles.helperText}>
              Register this device for claim, pickup schedule, and request match alerts.
            </Text>
            <Button
              title="Enable Push Notifications"
              variant="outline"
              loading={pushMutation.isPending}
              leftIcon={<Bell size={18} color={colors.forest} />}
              onPress={() => void handleRegisterPush()}
            />
          </Card>

          {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}
          {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

          <Button
            title="Sign Out"
            variant="danger"
            fullWidth
            leftIcon={<LogOut size={18} color={colors.surface} />}
            onPress={() => setSignOutOpen(true)}
          />

          <Text style={styles.creditsText}>
            This app was crafted by Vivin M, Rohan Kumar, Sukesh, Varshana Shree, Suruthika
          </Text>
        </View>
      )}

      <ConfirmDialog
        visible={signOutOpen}
        title="Sign Out?"
        message="You will need to sign back in to access your EcoLoop profile and pickups."
        confirmLabel="Sign Out"
        destructive
        loading={signingOut}
        onConfirm={() => void handleSignOut()}
        onCancel={() => setSignOutOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
  },
  helperText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  chipText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
  },
  chipTextActive: {
    color: colors.surface,
  },
  statusText: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
  errText: {
    ...typography.caption,
    color: colors.danger,
  },
  creditsText: {
    ...typography.caption,
    color: colors.mutedText,
    textAlign: "center",
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
});
