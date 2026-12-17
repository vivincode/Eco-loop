import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import {
  useCancelCommunityRequest,
  useOpenRequests,
  useRequestMatches,
  useUpdateRequestMatchStatus,
} from "@/features/requests/useRequestsQueries";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { colors, spacing, typography } from "@/theme/tokens";

export default function RequestDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const requestId = typeof params.id === "string" ? params.id : "";

  const requestsQuery = useOpenRequests({
    statuses: ["OPEN", "MATCHED", "FULFILLED", "EXPIRED", "CANCELLED"],
  });
  const matchesQuery = useRequestMatches(requestId);
  const cancelMutation = useCancelCommunityRequest();
  const matchStatusMutation = useUpdateRequestMatchStatus(requestId);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then((res) => {
      setCurrentUserId(res.data.user?.id ?? null);
    });
  }, []);

  const requestItem = useMemo(
    () => (requestsQuery.data ?? []).find((r) => r.id === requestId) ?? null,
    [requestsQuery.data, requestId]
  );

  if (!isSupabaseConfigured || requestsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Request Details" showBack>
        <ServiceUnavailableCard
          serviceName="Community Requests"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const isRequester = Boolean(
    currentUserId && requestItem?.requester_id === currentUserId
  );
  const canCancel =
    isRequester &&
    (requestItem?.status === "OPEN" || requestItem?.status === "MATCHED");

  const handleConfirmCancel = async () => {
    if (!requestItem) return;
    await cancelMutation.mutateAsync(requestItem.id);
    setCancelConfirmOpen(false);
  };

  return (
    <ScreenContainer
      title="Community Request"
      showBack
      refreshing={requestsQuery.isRefetching || matchesQuery.isRefetching}
      onRefresh={() => {
        void requestsQuery.refetch();
        void matchesQuery.refetch();
      }}
    >
      {requestsQuery.isLoading ? (
        <LoadingView message="Loading community request..." />
      ) : requestsQuery.error ? (
        <ErrorView
          message={requestsQuery.errorMessage ?? "Unable to load request."}
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : !requestItem ? (
        <EmptyView
          title="Request not found"
          description="This request may have expired or been removed."
          actionLabel="Back to In Need Board"
          onAction={() => router.back()}
        />
      ) : (
        <View style={styles.content}>
          <Card style={styles.card}>
            <View style={styles.headerRow}>
              <StatusBadge status={requestItem.status} />
              <Badge label={requestItem.category} variant="mint" />
            </View>
            <Text style={styles.title}>{requestItem.title}</Text>
            <Text style={styles.desc}>{requestItem.description}</Text>
            <Text style={styles.meta}>
              Needed: {requestItem.fulfilled_quantity} /{" "}
              {requestItem.required_quantity} • {requestItem.neighborhood_label}
            </Text>
            <Text style={styles.meta}>
              Expires: {new Date(requestItem.expires_at).toLocaleDateString()}
            </Text>
          </Card>

          {canCancel ? (
            <Button
              title="Cancel Request"
              variant="danger"
              onPress={() => setCancelConfirmOpen(true)}
            />
          ) : null}

          <Text style={styles.sectionTitle}>Matched Nearby Listings</Text>

          {matchesQuery.isLoading ? (
            <LoadingView message="Checking matched listings..." />
          ) : matchesQuery.error ? (
            <ErrorView
              message={matchesQuery.errorMessage ?? "Unable to load matches."}
              onRetry={() => void matchesQuery.refetch()}
            />
          ) : (matchesQuery.data ?? []).length === 0 ? (
            <EmptyView
              title="No automated matches yet"
              description="When neighbors post matching reusable items nearby, they will appear here."
            />
          ) : (
            <View style={styles.matchesList}>
              {(matchesQuery.data ?? []).map((match) => (
                <Card
                  key={match.id}
                  onPress={
                    match.listing
                      ? () => router.push(`/marketplace/${match.listing!.id}`)
                      : undefined
                  }
                  style={styles.matchCard}
                >
                  <View style={styles.headerRow}>
                    <Text style={styles.matchTitle} numberOfLines={1}>
                      {match.listing?.title ?? "Matched Listing"}
                    </Text>
                    <StatusBadge status={match.status} />
                  </View>
                  <Text style={styles.meta}>
                    Match score: {Math.round(match.match_score * 100)}% •{" "}
                    {match.listing?.public_area_label ?? "Nearby"}
                  </Text>
                  {isRequester && match.status === "PENDING" ? (
                    <View style={styles.matchActions}>
                      <Button
                        title="Accept Match"
                        size="sm"
                        loading={matchStatusMutation.isPending}
                        onPress={() =>
                          void matchStatusMutation.mutateAsync({
                            matchId: match.id,
                            status: "ACCEPTED",
                          })
                        }
                        style={styles.flex}
                      />
                      <Button
                        title="Dismiss"
                        size="sm"
                        variant="outline"
                        loading={matchStatusMutation.isPending}
                        onPress={() =>
                          void matchStatusMutation.mutateAsync({
                            matchId: match.id,
                            status: "DISMISSED",
                          })
                        }
                        style={styles.flex}
                      />
                    </View>
                  ) : null}
                </Card>
              ))}
            </View>
          )}
        </View>
      )}

      <ConfirmDialog
        visible={cancelConfirmOpen}
        title="Cancel Request?"
        message="This will close your open community request and stop matching."
        confirmLabel="Cancel Request"
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelConfirmOpen(false)}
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    ...typography.h1,
    color: colors.charcoal,
  },
  desc: {
    ...typography.body,
    color: colors.charcoal,
  },
  meta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
    marginTop: spacing.sm,
  },
  matchesList: {
    gap: spacing.md,
  },
  matchCard: {
    gap: spacing.sm,
  },
  matchTitle: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  matchActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
