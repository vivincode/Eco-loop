import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  AlertTriangle,
  CheckCircle2,
  Recycle,
  RefreshCw,
  ShieldAlert,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  WasteStreamBadge,
} from "@/components/ui";
import {
  useConfirmCategoryMutation,
  useScanHistory,
} from "@/features/scanner/useScannerWorkflow";
import {
  ScanClassificationResult,
  WasteCategoryCode,
} from "@/types/domain";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const CATEGORIES: WasteCategoryCode[] = ["GREEN", "BLUE", "RED"];

export default function ScannerResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    scanId?: string;
    scanJson?: string;
  }>();

  const historyQuery = useScanHistory(30);
  const confirmMutation = useConfirmCategoryMutation();
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const fallbackScan = useMemo<ScanClassificationResult | null>(() => {
    if (!params.scanJson) return null;
    try {
      return JSON.parse(params.scanJson) as ScanClassificationResult;
    } catch {
      return null;
    }
  }, [params.scanJson]);

  const scan = useMemo<ScanClassificationResult | null>(() => {
    const match = (historyQuery.data ?? []).find(
      (item) => item.id === params.scanId
    );
    return match ?? fallbackScan;
  }, [historyQuery.data, params.scanId, fallbackScan]);

  if (!scan && historyQuery.isLoading) {
    return (
      <ScreenContainer title="Classification Result" showBack>
        <LoadingView message="Loading scan classification..." />
      </ScreenContainer>
    );
  }

  if (!scan) {
    return (
      <ScreenContainer title="Classification Result" showBack>
        <EmptyView
          title="Scan record not found"
          description="Return to the scanner or view your scan history."
          actionLabel="Open Scan History"
          onAction={() => router.replace("/scanner/history")}
        />
      </ScreenContainer>
    );
  }

  const effectiveCategory =
    scan.user_confirmed_category ?? scan.waste_category;
  const isHazardous = effectiveCategory === "RED";
  const confidencePct =
    scan.confidence <= 1
      ? Math.round(scan.confidence * 100)
      : Math.round(scan.confidence);

  const handleConfirmCategory = async (category: WasteCategoryCode) => {
    setConfirmError(null);
    try {
      await confirmMutation.mutateAsync({
        scanId: scan.id,
        confirmedCategory: category,
      });
    } catch (err) {
      setConfirmError(
        err instanceof Error ? err.message : "Unable to update category."
      );
    }
  };

  return (
    <ScreenContainer title="AI Analysis Result" showBack>
      <View style={styles.content}>
        <Card style={styles.summaryCard}>
          <View style={styles.badgeRow}>
            <WasteStreamBadge category={effectiveCategory} />
            <Badge label={`${confidencePct}% confidence`} variant="neutral" />
          </View>

          <Text style={styles.itemTitle}>{scan.item_name}</Text>
          <Text style={styles.materialText}>
            Material: {scan.material} • Reuse potential: {scan.reuse_potential}
          </Text>

          {scan.estimated_weight_kg ? (
            <Text style={styles.weightText}>
              Estimated weight: {scan.estimated_weight_kg} kg
            </Text>
          ) : null}

          <Text style={styles.modelMeta}>
            Analyzed by {scan.ai_provider} ({scan.ai_model})
          </Text>
        </Card>

        {scan.requires_user_confirmation || scan.user_confirmed_category ? (
          <Card
            variant={scan.requires_user_confirmation ? "default" : "mint"}
            style={styles.confirmCard}
          >
            <View style={styles.confirmHeader}>
              <CheckCircle2 size={18} color={colors.forest} />
              <Text style={styles.sectionTitle}>
                {scan.requires_user_confirmation
                  ? "Confirm or Correct Waste Stream"
                  : `Confirmed as ${effectiveCategory}`}
              </Text>
            </View>
            <Text style={styles.helperText}>
              {scan.requires_user_confirmation
                ? "Confidence is moderate or the item may have mixed materials. Confirm the correct bin before disposal."
                : "You verified this waste stream classification."}
            </Text>
            <View style={styles.confirmBtns}>
              {CATEGORIES.map((cat) => (
                <Button
                  key={cat}
                  title={cat}
                  size="sm"
                  variant={effectiveCategory === cat ? "primary" : "outline"}
                  loading={
                    confirmMutation.isPending &&
                    confirmMutation.variables?.confirmedCategory === cat
                  }
                  onPress={() => void handleConfirmCategory(cat)}
                  style={styles.confirmBtn}
                />
              ))}
            </View>
            {confirmError ? (
              <ErrorView message={confirmError} />
            ) : null}
          </Card>
        ) : null}

        {scan.safety_warnings.length > 0 || isHazardous ? (
          <Card style={styles.warningCard}>
            <View style={styles.cardTitleRow}>
              <ShieldAlert size={20} color={colors.redBin} />
              <Text style={[styles.sectionTitle, { color: colors.redBin }]}>
                Safety & Hazardous Guidance
              </Text>
            </View>
            {isHazardous ? (
              <Text style={styles.warningText}>
                Hazardous or special-handling items (RED stream) cannot be listed for household peer-to-peer reuse. Follow local drop-off rules below.
              </Text>
            ) : null}
            {scan.safety_warnings.map((w, idx) => (
              <Text key={idx} style={styles.warningText}>
                • {w}
              </Text>
            ))}
          </Card>
        ) : null}

        {scan.contamination_observations.length > 0 ? (
          <Card style={styles.listCard}>
            <View style={styles.cardTitleRow}>
              <AlertTriangle size={18} color={colors.amber} />
              <Text style={styles.sectionTitle}>Contamination Check</Text>
            </View>
            {scan.contamination_observations.map((obs, idx) => (
              <Text key={idx} style={styles.bulletText}>
                • {obs}
              </Text>
            ))}
          </Card>
        ) : null}

        {scan.preparation_instructions.length > 0 ? (
          <Card style={styles.listCard}>
            <View style={styles.cardTitleRow}>
              <Recycle size={18} color={colors.blueBin} />
              <Text style={styles.sectionTitle}>Preparation Before Disposal</Text>
            </View>
            {scan.preparation_instructions.map((step, idx) => (
              <Text key={idx} style={styles.bulletText}>
                {idx + 1}. {step}
              </Text>
            ))}
          </Card>
        ) : null}

        {scan.reuse_suggestions.length > 0 && !isHazardous ? (
          <Card variant="mint" style={styles.listCard}>
            <View style={styles.cardTitleRow}>
              <RefreshCw size={18} color={colors.forest} />
              <Text style={styles.sectionTitle}>Reuse Ideas (Reuse First)</Text>
            </View>
            {scan.reuse_suggestions.map((idea, idx) => (
              <Text key={idx} style={styles.bulletText}>
                • {idea}
              </Text>
            ))}
          </Card>
        ) : null}

        {scan.municipal_rule ? (
          <Card style={styles.listCard}>
            <Text style={styles.sectionTitle}>
              Municipal Rule • {scan.municipal_rule.municipality_name}
            </Text>
            <Text style={styles.binLabel}>
              Bin: {scan.municipal_rule.bin_name}
            </Text>
            <Text style={styles.bulletText}>
              {scan.municipal_rule.preparation_notes}
            </Text>
            {scan.municipal_rule.special_facility_guidance ? (
              <Text style={styles.facilityNote}>
                Special facility: {scan.municipal_rule.special_facility_guidance}
              </Text>
            ) : null}
          </Card>
        ) : null}

        <View style={styles.ctaGroup}>
          <Button
            title={
              isHazardous
                ? "Reuse Listing Disabled for RED Hazardous Items"
                : "Create Reuse Listing"
            }
            size="lg"
            fullWidth
            disabled={isHazardous}
            onPress={() =>
              router.push({
                pathname: "/marketplace/create",
                params: { scanId: scan.id },
              })
            }
          />
          <Button
            title="View Scan History"
            variant="outline"
            fullWidth
            onPress={() => router.push("/scanner/history")}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  summaryCard: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "center",
  },
  itemTitle: {
    ...typography.h1,
    color: colors.charcoal,
  },
  materialText: {
    ...typography.bodyMedium,
    color: colors.mutedText,
  },
  weightText: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
  modelMeta: {
    ...typography.micro,
    color: colors.subtleText,
  },
  confirmCard: {
    gap: spacing.sm,
  },
  confirmHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  helperText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  confirmBtns: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  confirmBtn: {
    flex: 1,
  },
  warningCard: {
    backgroundColor: colors.redBinBg,
    borderColor: "#FCA5A5",
    gap: spacing.xs,
  },
  warningText: {
    ...typography.body,
    fontSize: 14,
    color: colors.redBin,
  },
  listCard: {
    gap: spacing.xs,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.charcoal,
  },
  bulletText: {
    ...typography.body,
    fontSize: 14,
    color: colors.charcoal,
  },
  binLabel: {
    ...typography.bodyMedium,
    color: colors.forest,
    fontWeight: "700",
  },
  facilityNote: {
    ...typography.caption,
    color: colors.amber,
    backgroundColor: colors.amberBg,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
  },
  ctaGroup: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
});
