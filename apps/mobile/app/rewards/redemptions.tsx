import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Receipt } from "lucide-react-native";
import {
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import { useRewardRedemptions } from "@/features/rewards/useRewardsQueries";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function RedemptionHistoryScreen() {
  const router = useRouter();
  const redemptionsQuery = useRewardRedemptions();

  if (!isSupabaseConfigured || redemptionsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Redemption History" showBack>
        <ServiceUnavailableCard
          serviceName="Redemption History"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const redemptions = redemptionsQuery.data ?? [];

  return (
    <ScreenContainer title="Redemption History" showBack scrollable={false}>
      {redemptionsQuery.isLoading ? (
        <LoadingView message="Loading your redeemed vouchers..." />
      ) : redemptionsQuery.error ? (
        <ErrorView
          message={
            redemptionsQuery.errorMessage ??
            "Unable to load redemption history."
          }
          onRetry={() => void redemptionsQuery.refetch()}
        />
      ) : redemptions.length === 0 ? (
        <EmptyView
          title="No rewards redeemed yet"
          description="Browse the Reward Catalog to spend your earned Eco-Karma points."
          icon={<Receipt size={24} color={colors.forest} />}
          actionLabel="Open Reward Catalog"
          onAction={() => router.replace("/rewards/catalog")}
        />
      ) : (
        <FlatList
          data={redemptions}
          keyExtractor={(item) => item.id}
          refreshing={redemptionsQuery.isRefetching}
          onRefresh={() => void redemptionsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.reward?.title ?? "Partner Reward"}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              {item.reward?.partner_name ? (
                <Text style={styles.partner}>{item.reward.partner_name}</Text>
              ) : null}
              <View style={styles.voucherBox}>
                <Text style={styles.voucherLabel}>Voucher Code</Text>
                <Text style={styles.voucherCode}>{item.voucher_code}</Text>
              </View>
              <Text style={styles.date}>
                Issued: {new Date(item.created_at).toLocaleString()}
              </Text>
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
  partner: {
    ...typography.caption,
    color: colors.mint,
    fontWeight: "600",
  },
  voucherBox: {
    backgroundColor: colors.mintTint,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.mintSoft,
    padding: spacing.md,
    marginVertical: spacing.xs,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  voucherLabel: {
    ...typography.label,
    color: colors.forest,
  },
  voucherCode: {
    ...typography.h3,
    color: colors.charcoal,
    letterSpacing: 1,
  },
  date: {
    ...typography.micro,
    color: colors.subtleText,
  },
});
