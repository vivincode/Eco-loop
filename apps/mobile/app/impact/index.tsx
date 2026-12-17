import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { BarChart3, Info, Leaf, Users } from "lucide-react-native";
import {
  Badge,
  Card,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useImpactSummary } from "@/features/impact/useImpactQueries";
import { isSupabaseConfigured } from "@/services/supabase";
import { colors, spacing, typography } from "@/theme/tokens";

export default function NeighborhoodImpactScreen() {
  const impactQuery = useImpactSummary();

  if (!isSupabaseConfigured || impactQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Neighborhood Impact" showBack>
        <ServiceUnavailableCard
          serviceName="Environmental Impact"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const impact = impactQuery.data;

  return (
    <ScreenContainer
      title="Environmental Impact"
      subtitle="Transparent measured activity vs. estimates"
      showBack
      refreshing={impactQuery.isRefetching}
      onRefresh={() => void impactQuery.refetch()}
    >
      {impactQuery.isLoading ? (
        <LoadingView message="Aggregating verified reuse metrics..." />
      ) : impactQuery.error || !impact ? (
        <ErrorView
          message={impactQuery.errorMessage ?? "Unable to load impact summary."}
          onRetry={() => void impactQuery.refetch()}
        />
      ) : (
        <View style={styles.content}>
          <Card variant="mint" style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <BarChart3 size={18} color={colors.forest} />
              <Text style={styles.sectionTitle}>Your Measured Activity</Text>
              <Badge label="MEASURED" variant="green" />
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {impact.measured_items_reused}
                </Text>
                <Text style={styles.metricLbl}>Items Reused</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {impact.measured_completed_exchanges}
                </Text>
                <Text style={styles.metricLbl}>Completed Handovers</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {impact.measured_waste_diverted_kg} kg
                </Text>
                <Text style={styles.metricLbl}>Waste Diverted</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Leaf size={18} color={colors.mint} />
              <Text style={styles.sectionTitle}>Estimated CO₂e Avoided</Text>
              <Badge label="ESTIMATED" variant="amber" />
            </View>
            <Text style={styles.co2Value}>
              {impact.estimated_co2_avoided_kg} kg CO₂e
            </Text>
            <Text style={styles.co2Sub}>
              Derived from measured diverted weight using the EPA WARM composite reuse factor (2.1 kg CO₂e/kg).
            </Text>
          </Card>

          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Users size={18} color={colors.forest} />
              <Text style={styles.sectionTitle}>Community Activity</Text>
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {impact.neighborhood_active_listings}
                </Text>
                <Text style={styles.metricLbl}>Active Reuse Listings</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>
                  {impact.neighborhood_completed_exchanges}
                </Text>
                <Text style={styles.metricLbl}>Total Completed Exchanges</Text>
              </View>
            </View>
          </Card>

          <Card variant="muted" style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Info size={16} color={colors.charcoal} />
              <Text style={styles.methodTitle}>Calculation Methodology</Text>
            </View>
            <Text style={styles.methodNote}>{impact.methodology_note}</Text>
          </Card>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  sectionCard: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  metricsRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  metricBox: {
    flex: 1,
    alignItems: "center",
  },
  metricVal: {
    ...typography.h1,
    color: colors.forest,
  },
  metricLbl: {
    ...typography.micro,
    color: colors.mutedText,
    textAlign: "center",
    marginTop: 2,
  },
  co2Value: {
    ...typography.hero,
    color: colors.charcoal,
  },
  co2Sub: {
    ...typography.caption,
    color: colors.mutedText,
  },
  methodTitle: {
    ...typography.label,
    color: colors.charcoal,
  },
  methodNote: {
    ...typography.caption,
    color: colors.mutedText,
    lineHeight: 19,
  },
});
