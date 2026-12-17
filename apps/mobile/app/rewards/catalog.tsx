import React, { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Gift } from "lucide-react-native";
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
} from "@/components/ui";
import {
  useEcoTransactions,
  useRedeemReward,
  useRewardCatalog,
} from "@/features/rewards/useRewardsQueries";
import { isSupabaseConfigured } from "@/services/supabase";
import { RewardCatalogItem } from "@/types/domain";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function RewardCatalogScreen() {
  const router = useRouter();
  const catalogQuery = useRewardCatalog();
  const ecoQuery = useEcoTransactions();
  const redeemMutation = useRedeemReward();

  const [selectedReward, setSelectedReward] =
    useState<RewardCatalogItem | null>(null);
  const [redeemedCode, setRedeemedCode] = useState<string | null>(null);

  if (!isSupabaseConfigured || catalogQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Reward Catalog" showBack>
        <ServiceUnavailableCard
          serviceName="Reward Catalog"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const handleConfirmRedeem = async () => {
    if (!selectedReward) return;
    try {
      const res = await redeemMutation.mutateAsync(selectedReward.id);
      setRedeemedCode(res.redemption.voucher_code);
      setSelectedReward(null);
    } catch {
      setSelectedReward(null);
    }
  };

  const rewards = catalogQuery.data ?? [];

  return (
    <ScreenContainer
      title="Reward Catalog"
      subtitle={`Available Balance: ${ecoQuery.balance} pts`}
      showBack
      scrollable={false}
      rightAction={
        <Button
          title="My Vouchers"
          size="sm"
          variant="outline"
          onPress={() => router.push("/rewards/redemptions")}
        />
      }
    >
      {redeemedCode ? (
        <Card variant="mint" style={styles.bannerCard}>
          <Text style={styles.bannerTitle}>Reward Redeemed!</Text>
          <Text style={styles.bannerSub}>
            Voucher code: <Text style={styles.codeBold}>{redeemedCode}</Text>
          </Text>
        </Card>
      ) : null}

      {redeemMutation.errorMessage ? (
        <Text style={styles.errBanner}>{redeemMutation.errorMessage}</Text>
      ) : null}

      {catalogQuery.isLoading ? (
        <LoadingView message="Loading local partner rewards..." />
      ) : catalogQuery.error ? (
        <ErrorView
          message={
            catalogQuery.errorMessage ?? "Unable to load reward catalog."
          }
          onRetry={() => void catalogQuery.refetch()}
        />
      ) : rewards.length === 0 ? (
        <EmptyView
          title="No active rewards available"
          description="Check back soon for new local sustainability partner vouchers."
          icon={<Gift size={24} color={colors.forest} />}
        />
      ) : (
        <FlatList
          data={rewards}
          keyExtractor={(item) => item.id}
          refreshing={catalogQuery.isRefetching}
          onRefresh={() => {
            void catalogQuery.refetch();
            void ecoQuery.refetch();
          }}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const canAfford = ecoQuery.balance >= item.points_cost;
            const inStock = item.stock_remaining > 0;
            return (
              <Card style={styles.card}>
                <View style={styles.headerRow}>
                  <Text style={styles.partner}>{item.partner_name}</Text>
                  <Badge
                    label={`${item.points_cost} pts`}
                    variant={canAfford ? "mint" : "neutral"}
                  />
                </View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.desc}>{item.description}</Text>
                <View style={styles.footerRow}>
                  <Text style={styles.stock}>
                    {inStock
                      ? `${item.stock_remaining} remaining`
                      : "Out of stock"}
                  </Text>
                  <Button
                    title={
                      !inStock
                        ? "Out of Stock"
                        : !canAfford
                          ? "Insufficient Points"
                          : "Redeem"
                    }
                    size="sm"
                    disabled={!canAfford || !inStock}
                    onPress={() => setSelectedReward(item)}
                  />
                </View>
              </Card>
            );
          }}
        />
      )}

      <ConfirmDialog
        visible={Boolean(selectedReward)}
        title="Confirm Redemption"
        message={
          selectedReward
            ? `Redeem "${selectedReward.title}" from ${selectedReward.partner_name} for ${selectedReward.points_cost} Eco-Karma points?`
            : ""
        }
        confirmLabel="Redeem Now"
        loading={redeemMutation.isPending}
        onConfirm={() => void handleConfirmRedeem()}
        onCancel={() => setSelectedReward(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  bannerCard: {
    marginBottom: spacing.md,
    gap: 4,
  },
  bannerTitle: {
    ...typography.h3,
    color: colors.forest,
  },
  bannerSub: {
    ...typography.body,
    color: colors.charcoal,
  },
  codeBold: {
    fontWeight: "700",
    color: colors.forest,
  },
  errBanner: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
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
  },
  partner: {
    ...typography.label,
    color: colors.mint,
  },
  title: {
    ...typography.h3,
    color: colors.charcoal,
  },
  desc: {
    ...typography.body,
    fontSize: 14,
    color: colors.mutedText,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
  },
  stock: {
    ...typography.caption,
    color: colors.subtleText,
  },
});
