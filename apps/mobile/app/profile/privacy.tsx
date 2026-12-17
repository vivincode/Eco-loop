import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { MapPin, ShieldCheck, Trash2 } from "lucide-react-native";
import {
  Button,
  Card,
  ConfirmDialog,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useLocationResolver } from "@/hooks/useLocationResolver";
import {
  requestAccountDeletion,
  updateCurrentProfile,
} from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const PRESET_AREAS = [
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru", lat: 12.9352, lng: 77.6245 },
  { label: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
  { label: "Mission District, SF", lat: 37.7599, lng: -122.4148 },
];

export default function PrivacyControlsScreen() {
  const router = useRouter();
  const {
    manualLocation,
    permissionStatus,
    loading: gpsLoading,
    error: gpsError,
    requestApproximateGps,
    setManualArea,
  } = useLocationResolver();

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleUpdateGps = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    const resolved = await requestApproximateGps();
    if (!resolved) return;
    if (isSupabaseConfigured) {
      try {
        await updateCurrentProfile({
          approxLat: resolved.latitude,
          approxLng: resolved.longitude,
          locationPermissionGranted: true,
        });
        setStatusMsg(
          `Saved snapped ~250m coordinates (${resolved.latitude.toFixed(
            4
          )}, ${resolved.longitude.toFixed(4)}).`
        );
      } catch (err) {
        setErrorMsg(getReadableErrorMessage(err));
      }
    }
  };

  const handleSelectManual = async (area: {
    label: string;
    lat: number;
    lng: number;
  }) => {
    setManualArea(area.lat, area.lng, area.label);
    setStatusMsg(`Manual neighborhood area set to ${area.label}.`);
    setErrorMsg(null);
    if (isSupabaseConfigured) {
      try {
        await updateCurrentProfile({
          neighborhoodLabel: area.label,
          approxLat: area.lat,
          approxLng: area.lng,
        });
      } catch (err) {
        setErrorMsg(getReadableErrorMessage(err));
      }
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setDeleting(true);
    setErrorMsg(null);
    try {
      await requestAccountDeletion();
      setDeleteConfirmOpen(false);
      router.replace("/(auth)/login");
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
      setDeleteConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ScreenContainer title="Privacy Controls" showBack>
      <View style={styles.content}>
        <Card variant="mint" style={styles.card}>
          <View style={styles.row}>
            <ShieldCheck size={20} color={colors.forest} />
            <Text style={styles.title}>Location Privacy Guarantee</Text>
          </View>
          <Text style={styles.body}>
            EcoLoop snaps all GPS and manual coordinates to a ~250-meter grid cell before persisting them. Exact household coordinates and apartment numbers are never exposed in public listings or maps.
          </Text>
        </Card>

        <Card style={styles.card}>
          <View style={styles.row}>
            <MapPin size={18} color={colors.forest} />
            <Text style={styles.title}>Approximate Location Status</Text>
          </View>
          <Text style={styles.body}>
            GPS Permission: {permissionStatus}
          </Text>
          <Text style={styles.body}>
            Active Manual Area: {manualLocation?.label ?? "Not set"}
          </Text>

          <Button
            title={gpsLoading ? "Resolving GPS..." : "Refresh Approximate GPS"}
            variant="secondary"
            loading={gpsLoading}
            onPress={() => void handleUpdateGps()}
          />
          {gpsError ? <Text style={styles.errText}>{gpsError}</Text> : null}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.title}>Manual Area Selector</Text>
          <View style={styles.chipsWrap}>
            {PRESET_AREAS.map((area) => {
              const active = manualLocation?.label === area.label;
              return (
                <Pressable
                  key={area.label}
                  onPress={() => void handleSelectManual(area)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {area.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}
        {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

        {!isSupabaseConfigured ? (
          <ServiceUnavailableCard
            serviceName="Account Deletion"
            missingVars={[
              "EXPO_PUBLIC_SUPABASE_URL",
              "EXPO_PUBLIC_SUPABASE_ANON_KEY",
            ]}
          />
        ) : (
          <Card style={styles.dangerCard}>
            <Text style={styles.dangerTitle}>Delete EcoLoop Account</Text>
            <Text style={styles.body}>
              Anonymizes your profile name, removes your neighborhood label, clears push tokens and approximate coordinates, and signs you out.
            </Text>
            <Button
              title="Request Account Deletion"
              variant="danger"
              leftIcon={<Trash2 size={16} color={colors.surface} />}
              onPress={() => setDeleteConfirmOpen(true)}
            />
          </Card>
        )}
      </View>

      <ConfirmDialog
        visible={deleteConfirmOpen}
        title="Delete Account?"
        message="This will anonymize your personal profile data and sign you out immediately. This action cannot be undone."
        confirmLabel="Delete Account"
        destructive
        loading={deleting}
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setDeleteConfirmOpen(false)}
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  title: {
    ...typography.h3,
    color: colors.charcoal,
  },
  body: {
    ...typography.body,
    fontSize: 14,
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
  dangerCard: {
    gap: spacing.sm,
    borderColor: "#FCA5A5",
  },
  dangerTitle: {
    ...typography.h3,
    color: colors.danger,
  },
});
