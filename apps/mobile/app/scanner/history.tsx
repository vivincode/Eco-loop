import React from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { History } from "lucide-react-native";
import {
  Badge,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  WasteStreamBadge,
} from "@/components/ui";
import { useScanHistory } from "@/features/scanner/useScannerWorkflow";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, spacing, typography } from "@/theme/tokens";

export default function ScanHistoryScreen() {
  const router = useRouter();
  const historyQuery = useScanHistory(30);

  if (!isSupabaseConfigured || historyQuery.errorDetails?.kind === "SERVICE_UNCONFIGURED") {
    return (
      <ScreenContainer title="Scan History" showBack>
        <ServiceUnavailableCard
          serviceName="Scan History"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const scans = historyQuery.data ?? [];

  return (
    <ScreenContainer
      title="Scan History"
      subtitle="Your Cloud AI waste classifications"
      showBack
      scrollable={false}
    >
      {historyQuery.isLoading ? (
        <LoadingView message="Loading your scan history..." />
      ) : historyQuery.error ? (
        <ErrorView
          message={
            historyQuery.errorDetails?.message ??
            "Unable to load scan history."
          }
          onRetry={() => void historyQuery.refetch()}
        />
      ) : scans.length === 0 ? (
        <EmptyView
          title="No scans yet"
          description="Scan an item photo or product barcode to get local bin rules and reuse ideas."
          icon={<History size={24} color={colors.forest} />}
          actionLabel="Open Scanner"
          onAction={() => router.replace("/(tabs)/scan")}
        />
      ) : (
        <FlatList
          data={scans}
          keyExtractor={(item) => item.id}
          refreshing={historyQuery.isRefetching}
          onRefresh={() => void historyQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const category = item.user_confirmed_category ?? item.waste_category;
            return (
              <Card
                onPress={() =>
                  router.push({
                    pathname: "/scanner/result",
                    params: { scanId: item.id },
                  })
                }
                style={styles.card}
              >
                <View style={styles.headerRow}>
                  <WasteStreamBadge category={category} compact />
                  <Badge
                    label={item.reuse_potential}
                    variant={item.reuse_potential === "HIGH" ? "mint" : "neutral"}
                  />
                </View>
                <Text style={styles.title}>{item.item_name}</Text>
                <Text style={styles.meta}>
                  {item.material} • {new Date(item.created_at).toLocaleString()}
                </Text>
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
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    ...typography.h3,
    color: colors.charcoal,
  },
  meta: {
    ...typography.caption,
    color: colors.mutedText,
  },
});
