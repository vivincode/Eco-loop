import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ShoppingBag } from "lucide-react-native";
import {
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import { useMyClaims } from "@/features/marketplace/useMarketplaceQueries";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, spacing, typography } from "@/theme/tokens";

export default function MyClaimsScreen() {
  const router = useRouter();
  const claimsQuery = useMyClaims({ enabled: isSupabaseConfigured });

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="My Claims" showBack>
        <ServiceUnavailableCard
          serviceName="My Claims"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const claims = claimsQuery.data ?? [];

  return (
    <ScreenContainer
      title="My Claims & Pickups"
      showBack
      scrollable={false}
    >
      {claimsQuery.isLoading ? (
        <LoadingView message="Loading your claimed items..." />
      ) : claimsQuery.error ? (
        <ErrorView
          message={getReadableErrorMessage(claimsQuery.error)}
          onRetry={() => void claimsQuery.refetch()}
        />
      ) : claims.length === 0 ? (
        <EmptyView
          title="No claimed items yet"
          description="Browse nearby reusable items on Explore and claim what you can put to good use."
          icon={<ShoppingBag size={24} color={colors.forest} />}
          actionLabel="Explore Nearby"
          onAction={() => router.replace("/(tabs)/explore")}
        />
      ) : (
        <FlatList
          data={claims}
          keyExtractor={(item) => item.id}
          refreshing={claimsQuery.isRefetching}
          onRefresh={() => void claimsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card
              onPress={() => router.push(`/transactions/${item.id}`)}
              style={styles.card}
            >
              <View style={styles.headerRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.listing?.title ?? "Claimed Item"}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={styles.meta}>
                {item.listing?.public_area_label ?? "Pickup area"} •{" "}
                {item.pickup_preference.replace("_", " ")}
              </Text>
              {item.scheduled_at ? (
                <Text style={styles.scheduleText}>
                  Scheduled: {new Date(item.scheduled_at).toLocaleString()}
                </Text>
              ) : (
                <Text style={styles.scheduleText}>
                  Tap to schedule pickup or confirm handover
                </Text>
              )}
            </Card>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  meta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  scheduleText: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
});
