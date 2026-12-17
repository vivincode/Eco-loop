import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  Camera,
  Compass,
  HandHeart,
  Leaf,
  MessageSquare,
  Package,
  ShoppingBag,
} from "lucide-react-native";
import {
  Badge,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useImpactSummary } from "@/features/impact/useImpactQueries";
import { useEcoTransactions } from "@/features/rewards/useRewardsQueries";
import { fetchCurrentProfile } from "@/services/authService";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function HomeDashboardScreen() {
  const router = useRouter();

  const profileQuery = useQuery({
    queryKey: ["profile", "current"],
    queryFn: fetchCurrentProfile,
    enabled: isSupabaseConfigured,
  });

  const impactQuery = useImpactSummary();
  const ecoQuery = useEcoTransactions();

  const refreshing =
    profileQuery.isRefetching || impactQuery.isRefetching || ecoQuery.isRefetching;

  const handleRefresh = () => {
    void profileQuery.refetch();
    void impactQuery.refetch();
    void ecoQuery.refetch();
  };

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer edges={[]}>
        <ServiceUnavailableCard
          serviceName="Supabase Backend"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const quickActions = [
    {
      label: "Scan Waste",
      subtitle: "AI & barcode guide",
      icon: Camera,
      bg: colors.mintSoft,
      fg: colors.forest,
      route: "/(tabs)/scan" as const,
    },
    {
      label: "Explore Nearby",
      subtitle: "Free & lendable items",
      icon: Compass,
      bg: colors.blueBinBg,
      fg: colors.blueBin,
      route: "/(tabs)/explore" as const,
    },
    {
      label: "In Need Board",
      subtitle: "Community requests",
      icon: HandHeart,
      bg: colors.amberBg,
      fg: colors.amber,
      route: "/(tabs)/requests" as const,
    },
    {
      label: "Eco-Karma",
      subtitle: "Points & rewards",
      icon: Award,
      bg: colors.greenBinBg,
      fg: colors.greenBin,
      route: "/(tabs)/karma" as const,
    },
  ];

  const profile = profileQuery.data;

  return (
    <ScreenContainer
      edges={[]}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    >
      {profileQuery.isLoading ? (
        <LoadingView message="Loading your EcoLoop dashboard..." />
      ) : profileQuery.error ? (
        <ErrorView
          message={getReadableErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <View style={styles.greetingBlock}>
          <View style={styles.greetingRow}>
            <View style={styles.greetingText}>
              <Text style={styles.greeting}>
                {profile?.full_name ? `Hello, ${profile.full_name}` : "Welcome back"}
              </Text>
              <Text style={styles.subGreeting}>
                {profile?.neighborhood_label
                  ? `${profile.neighborhood_label} • ${profile.municipality_code}`
                  : "Reuse First → Recycle Second → Dispose Responsibly"}
              </Text>
            </View>
            {profile?.account_type ? (
              <Badge
                label={
                  profile.role_verified
                    ? `${profile.account_type.replace("_", " ")} • Verified`
                    : profile.account_type.replace("_", " ")
                }
                variant={profile.role_verified ? "mint" : "neutral"}
              />
            ) : null}
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        {quickActions.map((action) => {
          const IconComponent = action.icon;
          return (
            <Card
              key={action.label}
              onPress={() => router.push(action.route)}
              style={styles.actionCard}
            >
              <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                <IconComponent size={22} color={action.fg} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
              <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
            </Card>
          );
        })}
      </View>

      <View style={styles.shortcutRow}>
        <Card
          variant="muted"
          onPress={() => router.push("/marketplace/my-listings")}
          style={styles.shortcutCard}
        >
          <Package size={18} color={colors.forest} />
          <Text style={styles.shortcutText}>My Listings</Text>
        </Card>
        <Card
          variant="muted"
          onPress={() => router.push("/marketplace/my-claims")}
          style={styles.shortcutCard}
        >
          <ShoppingBag size={18} color={colors.forest} />
          <Text style={styles.shortcutText}>My Claims</Text>
        </Card>
        <Card
          variant="muted"
          onPress={() => router.push("/messaging")}
          style={styles.shortcutCard}
        >
          <MessageSquare size={18} color={colors.forest} />
          <Text style={styles.shortcutText}>Messages</Text>
        </Card>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Your Impact Snapshot</Text>
        <Pressable onPress={() => router.push("/impact")}>
          <Text style={styles.seeAll}>Full Impact</Text>
        </Pressable>
      </View>

      {impactQuery.isLoading ? (
        <LoadingView message="Calculating verified impact..." />
      ) : impactQuery.isServiceUnconfigured ? (
        <ServiceUnavailableCard
          serviceName="Impact Service"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      ) : impactQuery.error ? (
        <ErrorView
          message={impactQuery.errorMessage ?? "Failed to load impact summary."}
          onRetry={() => void impactQuery.refetch()}
        />
      ) : impactQuery.data ? (
        <Card variant="mint" style={styles.impactCard}>
          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>
                {impactQuery.data.measured_items_reused}
              </Text>
              <Text style={styles.metricLabel}>Items Reused (Measured)</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>
                {impactQuery.data.measured_waste_diverted_kg} kg
              </Text>
              <Text style={styles.metricLabel}>Diverted (Measured)</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>
                {impactQuery.data.estimated_co2_avoided_kg} kg
              </Text>
              <Text style={styles.metricLabel}>CO₂e (Estimated)</Text>
            </View>
          </View>
          <View style={styles.neighborhoodStrip}>
            <Leaf size={14} color={colors.forest} />
            <Text style={styles.neighborhoodText}>
              {impactQuery.data.neighborhood_active_listings} active listings •{" "}
              {impactQuery.data.neighborhood_completed_exchanges} completed neighborhood exchanges
            </Text>
          </View>
        </Card>
      ) : (
        <EmptyView
          title="No exchanges yet"
          description="Complete your first item giveaway or pickup to see measured waste diversion here."
          actionLabel="Explore Nearby"
          onAction={() => router.push("/(tabs)/explore")}
        />
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent Eco-Karma Ledger</Text>
        <Pressable onPress={() => router.push("/(tabs)/karma")}>
          <Text style={styles.seeAll}>Balance: {ecoQuery.balance} pts</Text>
        </Pressable>
      </View>

      {ecoQuery.isLoading ? (
        <LoadingView message="Loading Eco-Karma ledger..." />
      ) : ecoQuery.error ? (
        <ErrorView
          message={ecoQuery.errorMessage ?? "Unable to load Eco-Karma ledger."}
          onRetry={() => void ecoQuery.refetch()}
        />
      ) : (ecoQuery.data ?? []).length === 0 ? (
        <EmptyView
          title="No Eco-Karma entries yet"
          description="Eco-Karma points are awarded automatically when both parties confirm a reuse handover."
          actionLabel="Create Reuse Listing"
          onAction={() => router.push("/marketplace/create")}
        />
      ) : (
        <View style={styles.ledgerList}>
          {(ecoQuery.data ?? []).slice(0, 3).map((tx) => (
            <Card key={tx.id} style={styles.ledgerCard}>
              <View style={styles.ledgerRow}>
                <View style={styles.ledgerInfo}>
                  <Text style={styles.ledgerType}>
                    {tx.tx_type.replace(/_/g, " ")}
                  </Text>
                  <Text style={styles.ledgerDate}>
                    {new Date(tx.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.ledgerDelta,
                    {
                      color:
                        tx.points_delta >= 0 ? colors.greenBin : colors.danger,
                    },
                  ]}
                >
                  {tx.points_delta >= 0 ? `+${tx.points_delta}` : tx.points_delta} pts
                </Text>
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  greetingBlock: {
    marginBottom: spacing.xl,
  },
  greetingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  greetingText: {
    flex: 1,
  },
  greeting: {
    ...typography.h1,
    color: colors.charcoal,
  },
  subGreeting: {
    ...typography.caption,
    color: colors.mutedText,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
    marginBottom: spacing.md,
  },
  seeAll: {
    ...typography.caption,
    fontWeight: "700",
    color: colors.forest,
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  actionCard: {
    width: "47.5%",
    padding: spacing.md,
  },
  actionIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  actionLabel: {
    ...typography.bodyMedium,
    fontWeight: "700",
    color: colors.charcoal,
  },
  actionSubtitle: {
    ...typography.caption,
    color: colors.mutedText,
    marginTop: 2,
  },
  shortcutRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  shortcutCard: {
    flex: 1,
    padding: spacing.md,
    alignItems: "center",
    gap: spacing.xs,
  },
  shortcutText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
    textAlign: "center",
  },
  impactCard: {
    gap: spacing.md,
  },
  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  metricBox: {
    flex: 1,
    alignItems: "center",
  },
  metricDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.mintSoft,
  },
  metricValue: {
    ...typography.h2,
    color: colors.forest,
  },
  metricLabel: {
    ...typography.micro,
    color: colors.mutedText,
    textAlign: "center",
    marginTop: 2,
  },
  neighborhoodStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.mintSoft,
    paddingTop: spacing.sm,
  },
  neighborhoodText: {
    ...typography.caption,
    color: colors.forest,
    flex: 1,
  },
  ledgerList: {
    gap: spacing.sm,
  },
  ledgerCard: {
    padding: spacing.md,
  },
  ledgerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  ledgerInfo: {
    flex: 1,
  },
  ledgerType: {
    ...typography.bodyMedium,
    color: colors.charcoal,
  },
  ledgerDate: {
    ...typography.caption,
    color: colors.mutedText,
  },
  ledgerDelta: {
    ...typography.bodyMedium,
    fontWeight: "700",
  },
});
