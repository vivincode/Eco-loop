import React, { useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Barcode, Sparkles } from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import {
  useBarcodeLookupMutation,
  useClassifyMutation,
} from "@/features/scanner/useScannerWorkflow";
import { isSupabaseConfigured } from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const MUNICIPALITIES = [
  { code: "DEFAULT_URBAN", label: "Default Urban" },
  { code: "BENGALURU_BBMP", label: "Bengaluru (BBMP)" },
  { code: "MUMBAI_BMC", label: "Mumbai (BMC)" },
  { code: "SAN_FRANCISCO_SF", label: "San Francisco (SF)" },
];

export default function ScannerPreviewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    uri?: string;
    mimeType?: string;
    barcode?: string;
  }>();

  const storedMunicipality = useAppStore((s) => s.municipalityCode);
  const setStoredMunicipality = useAppStore((s) => s.setMunicipalityCode);
  const [selectedMunicipality, setSelectedMunicipality] = useState(
    storedMunicipality || "DEFAULT_URBAN"
  );

  const barcodeMutation = useBarcodeLookupMutation();
  const classifyMutation = useClassifyMutation();

  const barcode = typeof params.barcode === "string" ? params.barcode : undefined;
  const imageUri = typeof params.uri === "string" ? params.uri : undefined;
  const mimeType =
    typeof params.mimeType === "string" ? params.mimeType : "image/jpeg";

  useEffect(() => {
    if (!barcode) return;
    barcodeMutation.mutate({ barcode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barcode]);

  const handleAnalyze = async () => {
    setStoredMunicipality(selectedMunicipality);
    const lookupData = barcodeMutation.data;
    try {
      const response = await classifyMutation.mutateAsync({
        localUri: imageUri,
        mimeType,
        barcode,
        municipalityCode: selectedMunicipality,
        productHint: lookupData?.found
          ? {
              name: lookupData.productName ?? undefined,
              packaging: lookupData.packaging ?? undefined,
            }
          : undefined,
      });

      router.replace({
        pathname: "/scanner/result",
        params: {
          scanId: response.scan.id,
          scanJson: JSON.stringify({
            ...response.scan,
            municipal_rule: response.municipal_rule,
          }),
        },
      });
    } catch {
      // Handled reactively via classifyMutation.errorDetails
    }
  };

  const hasInput = Boolean(imageUri || barcode);

  return (
    <ScreenContainer title="Review & Classify" showBack>
      {!hasInput ? (
        <EmptyView
          title="No photo or barcode selected"
          description="Capture an item photo or scan a barcode to run Cloud AI classification."
          actionLabel="Open Scanner"
          onAction={() => router.replace("/(tabs)/scan")}
        />
      ) : (
        <View style={styles.content}>
          {imageUri ? (
            <Card padded={false} style={styles.previewCard}>
              <Image
                source={{ uri: imageUri }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            </Card>
          ) : null}

          {barcode ? (
            <Card style={styles.barcodeCard}>
              <View style={styles.barcodeHeader}>
                <Barcode size={20} color={colors.forest} />
                <Text style={styles.barcodeTitle}>Barcode: {barcode}</Text>
              </View>

              {barcodeMutation.isPending ? (
                <LoadingView message="Looking up product packaging in Open Food Facts..." />
              ) : barcodeMutation.error ? (
                <ErrorView
                  title="Product Lookup Unavailable"
                  message={
                    barcodeMutation.errorDetails?.message ??
                    "Could not reach Open Food Facts."
                  }
                  onRetry={() => barcodeMutation.mutate({ barcode })}
                />
              ) : barcodeMutation.data?.found ? (
                <View style={styles.productDetails}>
                  <Text style={styles.productName}>
                    {barcodeMutation.data.productName || "Unnamed Product"}
                  </Text>
                  {barcodeMutation.data.brands ? (
                    <Text style={styles.productMeta}>
                      Brand: {barcodeMutation.data.brands}
                    </Text>
                  ) : null}
                  {barcodeMutation.data.packaging ? (
                    <Text style={styles.productMeta}>
                      Packaging: {barcodeMutation.data.packaging}
                    </Text>
                  ) : null}
                  {barcodeMutation.data.ecoScoreGrade ? (
                    <Badge
                      label={`Eco-Score: ${barcodeMutation.data.ecoScoreGrade.toUpperCase()}`}
                      variant="mint"
                    />
                  ) : null}
                </View>
              ) : (
                <Text style={styles.notFoundText}>
                  No Open Food Facts packaging record found for this barcode. You can still analyze it with Cloud AI or take a photo.
                </Text>
              )}
            </Card>
          ) : null}

          <Card style={styles.muniCard}>
            <Text style={styles.sectionLabel}>Municipal Disposal Ruleset</Text>
            <View style={styles.muniChips}>
              {MUNICIPALITIES.map((m) => {
                const active = selectedMunicipality === m.code;
                return (
                  <Pressable
                    key={m.code}
                    onPress={() => setSelectedMunicipality(m.code)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {!isSupabaseConfigured || classifyMutation.isServiceUnconfigured ? (
            <ServiceUnavailableCard
              serviceName="Cloud Vision Waste AI"
              missingVars={[
                "EXPO_PUBLIC_SUPABASE_URL",
                "EXPO_PUBLIC_SUPABASE_ANON_KEY",
                "AI_API_KEY (Supabase Edge Function secret)",
              ]}
              description="EcoLoop uses real server-side Cloud Vision AI and municipal disposal tables. Configure the required backend and AI_API_KEY environment variables to analyze items."
            />
          ) : classifyMutation.error ? (
            <ErrorView
              title="Classification Failed"
              message={
                classifyMutation.errorDetails?.message ??
                "Unable to analyze item."
              }
              onRetry={
                classifyMutation.errorDetails?.retryable
                  ? () => void handleAnalyze()
                  : undefined
              }
            />
          ) : null}

          {classifyMutation.isPending ? (
            <Card variant="mint">
              <LoadingView message="Uploading image and analyzing with Cloud AI..." />
            </Card>
          ) : (
            <View style={styles.actions}>
              <Button
                title="Analyze with Cloud AI"
                size="lg"
                fullWidth
                disabled={!isSupabaseConfigured}
                leftIcon={<Sparkles size={18} color={colors.surface} />}
                onPress={() => void handleAnalyze()}
              />
              <Button
                title="Retake / Choose Another"
                variant="outline"
                fullWidth
                onPress={() => router.back()}
              />
            </View>
          )}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  previewCard: {
    overflow: "hidden",
  },
  previewImage: {
    width: "100%",
    height: 280,
    backgroundColor: colors.surfaceMuted,
  },
  barcodeCard: {
    gap: spacing.sm,
  },
  barcodeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  barcodeTitle: {
    ...typography.h3,
    color: colors.charcoal,
  },
  productDetails: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  productName: {
    ...typography.bodyMedium,
    fontWeight: "700",
    color: colors.charcoal,
  },
  productMeta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  notFoundText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  muniCard: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.charcoal,
  },
  muniChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  chipText: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
  },
  chipTextActive: {
    color: colors.surface,
  },
  actions: {
    gap: spacing.md,
  },
});
