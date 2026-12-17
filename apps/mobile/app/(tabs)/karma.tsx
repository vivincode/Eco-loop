import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Award,
  BarChart3,
  Gift,
  Receipt,
  Trophy,
} from "lucide-react-native";
import {
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useEcoTransactions } from "@/features/rewards/useRewardsQueries";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function EcoKarmaDashboardScreen() {
  const router = useRouter();
  const ecoQuery = useEcoTransactions();

  if (!isSupabaseConfigured || ecoQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer edges={[]}>
        <ServiceUnavailableCard
          serviceName="Eco-Karma Ledger"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const navCards = [
    {
      title: "Achievements",
      subtitle: "Milestones & badges",
      icon: Trophy,
      route: "/rewards/achievements" as const,
    },
    {
      title: "Reward Catalog",
      subtitle: "Redeem local perks",
      icon: Gift,
      route: "/rewards/catalog" as const,
    },
    {
      title: "Redemptions",
      subtitle: "Voucher codes",
      icon: Receipt,
      route: "/rewards/redemptions" as const,
    },
    {
      title: "Impact Report",
      subtitle: "Measured vs. CO₂e est.",
      icon: BarChart3,
      route: "/impact" as const,
    },
  ];

  return (
    <ScreenContainer
      edges={[]}
      refreshing={ecoQuery.isRefetching}
      onRefresh={() => void ecoQuery.refetch()}
    >
      <Card variant="mint" style={styles.balanceCard}>
        <View style={styles.balanceRow}>
          <View style={styles.balanceIcon}>
            <Award size={28} color={colors.surface} />
          </View>
          <View style={styles.balanceBody}>
            <Text style={styles.balanceLabel}>Verified Eco-Karma Balance</Text>
            <Text style={styles.balanceValue}>{ecoQuery.balance} pts</Text>
            <Text style={styles.balanceHint}>
              Computed directly from server-verified eco_transactions
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.navGrid}>
        {navCards.map((item) => {
          const IconComponent = item.icon;
          return (
            <Card
              key={item.title}
              onPress={() => router.push(item.route)}
              style={styles.navCard}
            >
              <IconComponent size={22} color={colors.forest} />
              <Text style={styles.navTitle}>{item.title}</Text>
              <Text style={styles.navSub}>{item.subtitle}</Text>
            </Card>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>Eco-Karma Ledger</Text>

      {ecoQuery.isLoading ? (
        <LoadingView message="Loading Eco-Karma transactions..." />
      ) : ecoQuery.error ? (
        <ErrorView
          message={ecoQuery.errorMessage ?? "Unable to load Eco-Karma ledger."}
          onRetry={() => void ecoQuery.refetch()}
        />
      ) : (ecoQuery.data ?? []).length === 0 ? (
        <EmptyView
          title="No Eco-Karma transactions yet"
          description="Complete a dual-confirmed reuse handover or verified diversion to earn your first Eco-Karma points."
          actionLabel="Explore Items"
          onAction={() => router.push("/(tabs)/explore")}
        />
      ) : (
        <View style={styles.txList}>
          {(ecoQuery.data ?? []).map((tx) => (
            <Card key={tx.id} style={styles.txCard}>
              <View style={styles.txRow}>
                <View style={styles.txInfo}>
                  <Text style={styles.txType}>
                    {tx.tx_type.replace(/_/g, " ")}
                  </Text>
                  <Text style={styles.txMeta}>
                    {new Date(tx.created_at).toLocaleString()}
                    {tx.estimated_weight_kg
                      ? ` • ${tx.estimated_weight_kg} kg`
                      : ""}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.txPoints,
                    {
                      color:
                        tx.points_delta >= 0 ? colors.greenBin : colors.danger,
                    },
                  ]}
                >
                  {tx.points_delta >= 0 ? `+${tx.points_delta}` : tx.points_delta}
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
  balanceCard: {
    marginBottom: spacing.lg,
  },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  balanceIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceBody: {
    flex: 1,
  },
  balanceLabel: {
    ...typography.label,
    color: colors.forest,
  },
  balanceValue: {
    ...typography.hero,
    color: colors.charcoal,
  },
  balanceHint: {
    ...typography.micro,
    color: colors.mutedText,
    marginTop: 2,
  },
  navGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  navCard: {
    width: "47.5%",
    gap: spacing.xs,
    padding: spacing.md,
  },
  navTitle: {
    ...typography.bodyMedium,
    fontWeight: "700",
    color: colors.charcoal,
  },
  navSub: {
    ...typography.caption,
    color: colors.mutedText,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
    marginBottom: spacing.md,
  },
  txList: {
    gap: spacing.sm,
  },
  txCard: {
    padding: spacing.md,
  },
  txRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  txInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  txType: {
    ...typography.bodyMedium,
    color: colors.charcoal,
  },
  txMeta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  txPoints: {
    ...typography.h3,
    fontWeight: "700",
  },
});
