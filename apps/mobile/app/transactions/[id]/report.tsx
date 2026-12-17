import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useSubmitReport } from "@/features/impact/useImpactQueries";
import { useTransactionActionMutation } from "@/features/marketplace/useMarketplaceQueries";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { reportDisputeSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type ReportForm = z.infer<typeof reportDisputeSchema>;

const PRESET_REASONS = [
  "No-show at scheduled pickup",
  "Item condition did not match listing",
  "Unsafe or inappropriate behavior",
  "Suspected hazardous / prohibited item",
];

export default function ReportDisputeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const transactionId = typeof params.id === "string" ? params.id : "";

  const reportMutation = useSubmitReport();
  const txActionMutation = useTransactionActionMutation();
  const [markDisputed, setMarkDisputed] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ReportForm>({
    resolver: zodResolver(reportDisputeSchema),
    defaultValues: {
      reason: PRESET_REASONS[0],
      details: "",
    },
  });

  const currentReason = watch("reason");

  const onSubmit = async (values: ReportForm) => {
    setSubmitError(null);
    try {
      await reportMutation.mutateAsync({
        targetType: "transaction",
        targetId: transactionId,
        transactionId,
        reason: values.reason,
        details: values.details,
      });

      if (markDisputed && transactionId) {
        await txActionMutation
          .mutateAsync({
            transactionId,
            action: "dispute",
            reason: values.reason,
          })
          .catch(() => {});
      }

      setSubmitted(true);
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err));
    }
  };

  if (!isSupabaseConfigured || reportMutation.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Report / Dispute" showBack>
        <ServiceUnavailableCard
          serviceName="Moderation & Disputes"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Report / Dispute" showBack keyboardAvoiding>
      {submitted ? (
        <Card variant="mint" style={styles.doneCard}>
          <Text style={styles.doneTitle}>Report Submitted</Text>
          <Text style={styles.doneText}>
            Your report has been recorded in the EcoLoop moderation queue for review.
          </Text>
          <Button title="Return to Transaction" onPress={() => router.back()} />
        </Card>
      ) : (
        <View style={styles.form}>
          <Text style={styles.sectionLabel}>Select Issue Category</Text>
          <View style={styles.chipsWrap}>
            {PRESET_REASONS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setValue("reason", r)}
                style={[styles.chip, currentReason === r && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    currentReason === r && styles.chipTextActive,
                  ]}
                >
                  {r}
                </Text>
              </Pressable>
            ))}
          </View>

          <Controller
            control={control}
            name="reason"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Reason"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.reason?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="details"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Details"
                placeholder="Describe what happened so moderators can review fairly..."
                multiline
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.details?.message}
              />
            )}
          />

          <Card variant="muted" style={styles.switchCard}>
            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={styles.switchTitle}>
                  Flag transaction as Disputed
                </Text>
                <Text style={styles.switchSub}>
                  Pauses automatic completion while this issue is investigated.
                </Text>
              </View>
              <Switch
                value={markDisputed}
                onValueChange={setMarkDisputed}
                trackColor={{ false: colors.borderStrong, true: colors.mint }}
                thumbColor={colors.forest}
              />
            </View>
          </Card>

          {submitError || reportMutation.errorMessage ? (
            <Text style={styles.errBanner}>
              {submitError ?? reportMutation.errorMessage}
            </Text>
          ) : null}

          <Button
            title="Submit Report"
            variant="danger"
            size="lg"
            fullWidth
            loading={reportMutation.isPending || txActionMutation.isPending}
            onPress={handleSubmit(onSubmit)}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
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
  switchCard: {
    padding: spacing.md,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  switchTitle: {
    ...typography.bodyMedium,
    color: colors.charcoal,
  },
  switchSub: {
    ...typography.caption,
    color: colors.mutedText,
  },
  errBanner: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  doneCard: {
    gap: spacing.md,
  },
  doneTitle: {
    ...typography.h2,
    color: colors.forest,
  },
  doneText: {
    ...typography.body,
    color: colors.charcoal,
  },
});
