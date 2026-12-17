import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { CheckCircle2, Lock, Trophy } from "lucide-react-native";
import {
  Badge,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useAchievements } from "@/features/rewards/useRewardsQueries";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, radius, spacing, typography } from "@/theme/tokens";

export default function AchievementsScreen() {
  const achievementsQuery = useAchievements();

  if (!isSupabaseConfigured || achievementsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Achievements" showBack>
        <ServiceUnavailableCard
          serviceName="Achievements"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const items = achievementsQuery.data ?? [];

  return (
    <ScreenContainer
      title="Achievements"
      subtitle={`${achievementsQuery.unlockedCount} of ${items.length} unlocked`}
      showBack
      scrollable={false}
    >
      {achievementsQuery.isLoading ? (
        <LoadingView message="Loading achievements..." />
      ) : achievementsQuery.error ? (
        <ErrorView
          message={
            achievementsQuery.errorMessage ?? "Unable to load achievements."
          }
          onRetry={() => void achievementsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyView
          title="No achievements configured"
          description="Achievement milestones will appear once published by the platform."
          icon={<Trophy size={24} color={colors.forest} />}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          refreshing={achievementsQuery.isRefetching}
          onRefresh={() => void achievementsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const unlocked = Boolean(item.unlocked_at);
            return (
              <Card
                variant={unlocked ? "mint" : "default"}
                style={styles.card}
              >
                <View style={styles.row}>
                  <View
                    style={[
                      styles.iconCircle,
                      unlocked ? styles.iconUnlocked : styles.iconLocked,
                    ]}
                  >
                    {unlocked ? (
                      <CheckCircle2 size={22} color={colors.surface} />
                    ) : (
                      <Lock size={20} color={colors.mutedText} />
                    )}
                  </View>
                  <View style={styles.body}>
                    <View style={styles.titleRow}>
                      <Text style={styles.title}>{item.title}</Text>
                      <Badge
                        label={unlocked ? "Unlocked" : `Goal: ${item.threshold}`}
                        variant={unlocked ? "green" : "neutral"}
                      />
                    </View>
                    <Text style={styles.desc}>{item.description}</Text>
                    {unlocked && item.unlocked_at ? (
                      <Text style={styles.unlockedDate}>
                        Unlocked on {new Date(item.unlocked_at).toLocaleDateString()}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Card>
            );
          }}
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
    padding: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  iconUnlocked: {
    backgroundColor: colors.forest,
  },
  iconLocked: {
    backgroundColor: colors.surfaceMuted,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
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
  desc: {
    ...typography.caption,
    color: colors.mutedText,
  },
  unlockedDate: {
    ...typography.micro,
    color: colors.forest,
  },
});
