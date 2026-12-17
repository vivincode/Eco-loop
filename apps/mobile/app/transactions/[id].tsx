import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Calendar,
  CheckCircle2,
  Flag,
  MapPin,
  MessageSquare,
} from "lucide-react-native";
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ErrorView,
  Input,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import {
  useTransactionActionMutation,
  useTransactionDetail,
} from "@/features/marketplace/useMarketplaceQueries";
import { useGetOrCreateConversation } from "@/features/messaging/useMessaging";
import { getReadableErrorMessage } from "@/services/errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { TransactionStatus } from "@/types/domain";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const STEPS: Array<{ key: TransactionStatus; label: string }> = [
  { key: "CLAIMED", label: "Claimed" },
  { key: "PICKUP_SCHEDULED", label: "Pickup Scheduled" },
  { key: "HANDED_OVER", label: "Handed Over" },
  { key: "COMPLETED", label: "Completed" },
];

export default function TransactionDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const transactionId = typeof params.id === "string" ? params.id : "";

  const txQuery = useTransactionDetail(transactionId);
  const actionMutation = useTransactionActionMutation();
  const conversationMutation = useGetOrCreateConversation();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [cancelSheetOpen, setCancelSheetOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [awardedBanner, setAwardedBanner] = useState<number | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then((res) => {
      setCurrentUserId(res.data.user?.id ?? null);
    });
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="Pickup Transaction" showBack>
        <ServiceUnavailableCard
          serviceName="Transactions"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const tx = txQuery.data;
  const isOwner = Boolean(currentUserId && tx?.owner_id === currentUserId);
  const isClaimer = Boolean(currentUserId && tx?.claimer_id === currentUserId);
  const userAlreadyConfirmed = isOwner
    ? Boolean(tx?.owner_confirmed_handover)
    : isClaimer
      ? Boolean(tx?.claimer_confirmed_handover)
      : false;

  const currentStepIdx = tx
    ? STEPS.findIndex((s) => s.key === tx.status)
    : -1;

  const handleConfirmHandover = async () => {
    if (!tx) return;
    setActionError(null);
    try {
      const res = await actionMutation.mutateAsync({
        transactionId: tx.id,
        action: "confirm_handover",
      });
      if (res.completed && res.eco_karma_awarded > 0) {
        setAwardedBanner(res.eco_karma_awarded);
      }
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleCancelTransaction = async () => {
    if (!tx || !cancelReason.trim()) return;
    setActionError(null);
    try {
      await actionMutation.mutateAsync({
        transactionId: tx.id,
        action: "cancel",
        reason: cancelReason.trim(),
      });
      setCancelSheetOpen(false);
      setCancelReason("");
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleOpenChat = async () => {
    if (!tx) return;
    setActionError(null);
    try {
      const conv = await conversationMutation.mutateAsync({
        ownerId: tx.owner_id,
        participantId: tx.claimer_id,
        listingId: tx.listing_id,
        transactionId: tx.id,
      });
      router.push(`/messaging/${conv.id}`);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const isTerminal =
    tx?.status === "COMPLETED" ||
    tx?.status === "CANCELLED" ||
    tx?.status === "DISPUTED";

  return (
    <ScreenContainer
      title="Pickup Transaction"
      showBack
      refreshing={txQuery.isRefetching}
      onRefresh={() => void txQuery.refetch()}
    >
      {txQuery.isLoading ? (
        <LoadingView message="Loading transaction lifecycle..." />
      ) : txQuery.error || !tx ? (
        <ErrorView
          message={
            txQuery.error
              ? getReadableErrorMessage(txQuery.error)
              : "Transaction not found."
          }
          onRetry={() => void txQuery.refetch()}
        />
      ) : (
        <View style={styles.content}>
          {awardedBanner !== null ? (
            <Card variant="mint" style={styles.awardCard}>
              <Text style={styles.awardTitle}>
                Reuse Completed! +{awardedBanner} Eco-Karma awarded
              </Text>
              <Text style={styles.awardSub}>
                Both parties confirmed the handover and the verified ledger has been updated.
              </Text>
            </Card>
          ) : null}

          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <StatusBadge status={tx.status} />
              <Badge
                label={tx.pickup_preference.replace("_", " ")}
                variant="neutral"
              />
            </View>
            <Text style={styles.title}>
              {tx.listing?.title ?? "Reuse Pickup"}
            </Text>
            <Text style={styles.meta}>
              Owner: {tx.owner?.full_name ?? "Owner"} • Claimer:{" "}
              {tx.claimer?.full_name ?? "Claimer"}
            </Text>
            {tx.listing?.public_area_label ? (
              <View style={styles.infoRow}>
                <MapPin size={15} color={colors.forest} />
                <Text style={styles.infoText}>
                  {tx.handoff_point
                    ? `Handoff: ${tx.handoff_point}`
                    : `Area: ${tx.listing.public_area_label}`}
                </Text>
              </View>
            ) : null}
            {tx.scheduled_at ? (
              <View style={styles.infoRow}>
                <Calendar size={15} color={colors.forest} />
                <Text style={styles.infoText}>
                  Scheduled: {new Date(tx.scheduled_at).toLocaleString()}
                </Text>
              </View>
            ) : null}
            {tx.cancellation_reason ? (
              <Text style={styles.cancelNote}>
                Reason: {tx.cancellation_reason}
              </Text>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Lifecycle Progress</Text>
            <View style={styles.stepper}>
              {STEPS.map((step, idx) => {
                const done =
                  tx.status === "COMPLETED" ||
                  (currentStepIdx >= 0 && idx <= currentStepIdx);
                return (
                  <View key={step.key} style={styles.stepRow}>
                    <View
                      style={[
                        styles.stepDot,
                        done ? styles.stepDotDone : styles.stepDotPending,
                      ]}
                    >
                      {done ? (
                        <CheckCircle2 size={14} color={colors.surface} />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        done && styles.stepLabelDone,
                      ]}
                    >
                      {step.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.confirmMatrix}>
              <Badge
                label={
                  tx.owner_confirmed_handover
                    ? "Owner Confirmed ✓"
                    : "Owner Pending"
                }
                variant={tx.owner_confirmed_handover ? "green" : "neutral"}
              />
              <Badge
                label={
                  tx.claimer_confirmed_handover
                    ? "Claimer Confirmed ✓"
                    : "Claimer Pending"
                }
                variant={tx.claimer_confirmed_handover ? "green" : "neutral"}
              />
            </View>
          </Card>

          {actionError ? <Text style={styles.errText}>{actionError}</Text> : null}

          <View style={styles.actionsCol}>
            {!isTerminal && !userAlreadyConfirmed ? (
              <Button
                title="Confirm Handover"
                size="lg"
                fullWidth
                loading={
                  actionMutation.isPending &&
                  actionMutation.variables?.action === "confirm_handover"
                }
                onPress={() => void handleConfirmHandover()}
              />
            ) : null}

            {tx.status === "CLAIMED" || tx.status === "PICKUP_SCHEDULED" ? (
              <Button
                title={tx.scheduled_at ? "Reschedule Pickup" : "Schedule Pickup"}
                variant="secondary"
                fullWidth
                leftIcon={<Calendar size={18} color={colors.forest} />}
                onPress={() => router.push(`/transactions/${tx.id}/schedule`)}
              />
            ) : null}

            <Button
              title="Message Other Party"
              variant="outline"
              fullWidth
              loading={conversationMutation.isPending}
              leftIcon={<MessageSquare size={18} color={colors.forest} />}
              onPress={() => void handleOpenChat()}
            />

            {!isTerminal && tx.status !== "HANDED_OVER" ? (
              <Button
                title="Cancel Pickup"
                variant="danger"
                fullWidth
                onPress={() => setCancelSheetOpen(true)}
              />
            ) : null}

            <Button
              title="Report / Dispute Issue"
              variant="ghost"
              fullWidth
              leftIcon={<Flag size={16} color={colors.danger} />}
              textStyle={{ color: colors.danger }}
              onPress={() => router.push(`/transactions/${tx.id}/report`)}
            />
          </View>
        </View>
      )}

      <BottomSheetModal
        visible={cancelSheetOpen}
        title="Cancel Pickup Transaction"
        onClose={() => setCancelSheetOpen(false)}
      >
        <Input
          label="Reason for cancellation"
          placeholder="e.g., Unable to meet at scheduled time"
          multiline
          value={cancelReason}
          onChangeText={setCancelReason}
        />
        <Button
          title="Confirm Cancellation"
          variant="danger"
          fullWidth
          disabled={!cancelReason.trim()}
          loading={
            actionMutation.isPending &&
            actionMutation.variables?.action === "cancel"
          }
          onPress={() => void handleCancelTransaction()}
        />
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  awardCard: {
    gap: spacing.xs,
  },
  awardTitle: {
    ...typography.h3,
    color: colors.forest,
  },
  awardSub: {
    ...typography.caption,
    color: colors.charcoal,
  },
  card: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.charcoal,
  },
  meta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  infoText: {
    ...typography.body,
    fontSize: 14,
    color: colors.charcoal,
  },
  cancelNote: {
    ...typography.caption,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
  },
  stepper: {
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotDone: {
    backgroundColor: colors.forest,
  },
  stepDotPending: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  stepLabel: {
    ...typography.body,
    color: colors.mutedText,
  },
  stepLabelDone: {
    color: colors.charcoal,
    fontWeight: "600",
  },
  confirmMatrix: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
    marginTop: spacing.xs,
  },
  errText: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  actionsCol: {
    gap: spacing.sm,
  },
});
