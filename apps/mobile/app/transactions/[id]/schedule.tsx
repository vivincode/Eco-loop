import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Calendar, ShieldCheck } from "lucide-react-native";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useSchedulePickupMutation } from "@/features/marketplace/useMarketplaceQueries";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { PickupPreference } from "@/types/domain";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const PICKUP_PREFS: Array<{ value: PickupPreference; label: string }> = [
  { value: "APARTMENT_GATE", label: "Apartment Gate" },
  { value: "COMMON_AREA", label: "Common Area" },
  { value: "PUBLIC_LANDMARK", label: "Public Landmark" },
];

function formatInputDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function PickupSchedulingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const transactionId = typeof params.id === "string" ? params.id : "";

  const scheduleMutation = useSchedulePickupMutation();

  const quickSlots = useMemo(() => {
    const now = Date.now();
    const inTwoHours = new Date(now + 2 * 60 * 60 * 1000);
    const tomorrowMorning = new Date(now + 24 * 60 * 60 * 1000);
    tomorrowMorning.setHours(10, 0, 0, 0);
    const tomorrowEvening = new Date(now + 24 * 60 * 60 * 1000);
    tomorrowEvening.setHours(18, 0, 0, 0);
    return [
      { label: "In 2 hours", date: inTwoHours },
      { label: "Tomorrow 10:00 AM", date: tomorrowMorning },
      { label: "Tomorrow 6:00 PM", date: tomorrowEvening },
    ];
  }, []);

  const [pickupPref, setPickupPref] =
    useState<PickupPreference>("APARTMENT_GATE");
  const [handoffLandmark, setHandoffLandmark] = useState("");
  const [dateTimeText, setDateTimeText] = useState(
    formatInputDate(quickSlots[0].date)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="Schedule Pickup" showBack>
        <ServiceUnavailableCard
          serviceName="Pickup Scheduling"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const handleSubmit = async () => {
    setErrorMsg(null);
    const trimmedLandmark = handoffLandmark.trim();
    if (!trimmedLandmark) {
      setErrorMsg("Enter a public gate or landmark for the handoff.");
      return;
    }

    const normalizedDateStr = dateTimeText.trim().replace(" ", "T");
    const parsed = Date.parse(normalizedDateStr);
    if (Number.isNaN(parsed)) {
      setErrorMsg("Enter a valid date/time (YYYY-MM-DD HH:MM).");
      return;
    }

    const fullHandoffPoint = `${pickupPref.replace("_", " ")}: ${trimmedLandmark}`;
    try {
      await scheduleMutation.mutateAsync({
        transactionId,
        scheduledAt: new Date(parsed).toISOString(),
        handoffPoint: fullHandoffPoint,
      });
      router.back();
    } catch (err) {
      setErrorMsg(getReadableErrorMessage(err));
    }
  };

  return (
    <ScreenContainer title="Schedule Pickup" showBack keyboardAvoiding>
      <View style={styles.content}>
        <Card variant="mint" style={styles.safetyCard}>
          <View style={styles.safetyRow}>
            <ShieldCheck size={18} color={colors.forest} />
            <Text style={styles.safetyText}>
              For household safety, choose a well-lit gate, lobby, or public landmark instead of an exact apartment number.
            </Text>
          </View>
        </Card>

        <Text style={styles.sectionLabel}>Safe Pickup Location Type</Text>
        <View style={styles.chipsWrap}>
          {PICKUP_PREFS.map((pref) => (
            <Pressable
              key={pref.value}
              onPress={() => setPickupPref(pref.value)}
              style={[
                styles.chip,
                pickupPref === pref.value && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  pickupPref === pref.value && styles.chipTextActive,
                ]}
              >
                {pref.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Handoff Landmark / Gate"
          placeholder="e.g., Oakwood Society Security Gate 2"
          value={handoffLandmark}
          onChangeText={setHandoffLandmark}
        />

        <Text style={styles.sectionLabel}>Quick Time Slots</Text>
        <View style={styles.chipsWrap}>
          {quickSlots.map((slot) => (
            <Pressable
              key={slot.label}
              onPress={() => setDateTimeText(formatInputDate(slot.date))}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{slot.label}</Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Date & Time (YYYY-MM-DD HH:MM)"
          placeholder="2026-12-18 18:00"
          value={dateTimeText}
          onChangeText={setDateTimeText}
          leftAccessory={<Calendar size={18} color={colors.forest} />}
        />

        {errorMsg ? <Text style={styles.errText}>{errorMsg}</Text> : null}

        <Button
          title="Confirm Pickup Schedule"
          size="lg"
          fullWidth
          loading={scheduleMutation.isPending}
          onPress={() => void handleSubmit()}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  safetyCard: {
    padding: spacing.md,
  },
  safetyRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "flex-start",
  },
  safetyText: {
    ...typography.caption,
    color: colors.forest,
    flex: 1,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.charcoal,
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
  errText: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
