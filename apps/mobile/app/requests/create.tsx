import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MapPin } from "lucide-react-native";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useCreateCommunityRequest } from "@/features/requests/useRequestsQueries";
import { useLocationResolver } from "@/hooks/useLocationResolver";
import { isSupabaseConfigured } from "@/services/supabase";
import { SearchRadiusMeters } from "@/types/domain";
import { createRequestSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type CreateRequestForm = z.infer<typeof createRequestSchema>;

const CATEGORIES = [
  "Glass & Jars",
  "Cardboard & Paper",
  "Containers & Plastics",
  "Garden & Compost",
  "Books & Stationery",
  "Textiles & Crafts",
  "Electronics & Cables",
];

const RADII: SearchRadiusMeters[] = [500, 1000, 2000, 5000];

const PRESET_AREAS = [
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru", lat: 12.9352, lng: 77.6245 },
  { label: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
  { label: "Mission District, SF", lat: 37.7599, lng: -122.4148 },
];

export default function CreateRequestScreen() {
  const router = useRouter();
  const createMutation = useCreateCommunityRequest();
  const {
    manualLocation,
    loading: gpsLoading,
    error: gpsError,
    requestApproximateGps,
    setManualArea,
  } = useLocationResolver();

  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
    label: string;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreateRequestForm>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: {
      title: "",
      description: "",
      category: CATEGORIES[0],
      requiredQuantity: 10,
      neighborhoodLabel: manualLocation?.label ?? "",
      searchRadiusM: 2000,
      expiresInDays: 14,
    },
  });

  const activeCoords = coords ?? manualLocation;

  const handleUseGps = async () => {
    const res = await requestApproximateGps();
    if (res) {
      setCoords({
        latitude: res.latitude,
        longitude: res.longitude,
        label: res.label,
      });
    }
  };

  const onSubmit = async (values: CreateRequestForm) => {
    setSubmitError(null);
    if (!activeCoords) {
      setSubmitError("Select an approximate area or tap Use GPS first.");
      return;
    }
    try {
      const result = await createMutation.mutateAsync({
        title: values.title,
        description: values.description,
        category: values.category,
        requiredQuantity: values.requiredQuantity,
        neighborhoodLabel: values.neighborhoodLabel,
        searchRadiusM: values.searchRadiusM,
        expiresInDays: values.expiresInDays,
        latitude: activeCoords.latitude,
        longitude: activeCoords.longitude,
      });
      router.replace(`/requests/${result.request.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to publish request."
      );
    }
  };

  if (!isSupabaseConfigured || createMutation.isServiceUnconfigured) {
    return (
      <ScreenContainer title="Post Community Request" showBack>
        <ServiceUnavailableCard
          serviceName="Community Requests"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Post Community Request" showBack keyboardAvoiding>
      <View style={styles.form}>
        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="What do you need?"
              placeholder="e.g., 20 Clean Glass Jars for Community Kitchen"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.title?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Purpose & Details"
              placeholder="Explain how your school, garden, or project will reuse these items..."
              multiline
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.description?.message}
            />
          )}
        />

        <Text style={styles.sectionLabel}>Category</Text>
        <Controller
          control={control}
          name="category"
          render={({ field: { onChange, value } }) => (
            <View style={styles.chipsWrap}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => onChange(cat)}
                  style={[styles.chip, value === cat && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      value === cat && styles.chipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        />

        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Controller
              control={control}
              name="requiredQuantity"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Required Quantity"
                  keyboardType="number-pad"
                  value={String(value)}
                  onChangeText={(txt) => {
                    const num = parseInt(txt, 10);
                    onChange(Number.isFinite(num) ? num : 1);
                  }}
                  onBlur={onBlur}
                  error={errors.requiredQuantity?.message}
                />
              )}
            />
          </View>
          <View style={styles.col}>
            <Controller
              control={control}
              name="expiresInDays"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Active for (days)"
                  keyboardType="number-pad"
                  value={String(value)}
                  onChangeText={(txt) => {
                    const num = parseInt(txt, 10);
                    onChange(Number.isFinite(num) ? num : 14);
                  }}
                  onBlur={onBlur}
                  error={errors.expiresInDays?.message}
                />
              )}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Match Search Radius</Text>
        <Controller
          control={control}
          name="searchRadiusM"
          render={({ field: { onChange, value } }) => (
            <View style={styles.chipsWrap}>
              {RADII.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => onChange(r)}
                  style={[styles.chip, value === r && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      value === r && styles.chipTextActive,
                    ]}
                  >
                    {r >= 1000 ? `${r / 1000} km` : `${r} m`}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        />

        <Card variant="muted" style={styles.locationCard}>
          <View style={styles.locationHeader}>
            <MapPin size={16} color={colors.forest} />
            <Text style={styles.sectionLabel}>Approximate Location</Text>
          </View>
          <Text style={styles.helperText}>
            {activeCoords
              ? `Selected: ${activeCoords.label}`
              : "Tap Use GPS or choose a neighborhood area."}
          </Text>
          <View style={styles.chipsWrap}>
            <Button
              title={gpsLoading ? "Locating..." : "Use GPS"}
              size="sm"
              variant="secondary"
              loading={gpsLoading}
              onPress={() => void handleUseGps()}
            />
            {PRESET_AREAS.map((area) => (
              <Pressable
                key={area.label}
                onPress={() => {
                  setCoords(null);
                  setManualArea(area.lat, area.lng, area.label);
                  setValue("neighborhoodLabel", area.label);
                }}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{area.label}</Text>
              </Pressable>
            ))}
          </View>
          {gpsError ? <Text style={styles.errText}>{gpsError}</Text> : null}
        </Card>

        <Controller
          control={control}
          name="neighborhoodLabel"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Neighborhood Label"
              placeholder="e.g., Indiranagar Sector 2"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.neighborhoodLabel?.message}
            />
          )}
        />

        {submitError || createMutation.errorMessage ? (
          <Text style={styles.errBanner}>
            {submitError ?? createMutation.errorMessage}
          </Text>
        ) : null}

        <Button
          title="Post Request & Find Matches"
          size="lg"
          fullWidth
          loading={createMutation.isPending}
          onPress={handleSubmit(onSubmit)}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xs,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.charcoal,
    marginBottom: spacing.xs,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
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
  twoCol: {
    flexDirection: "row",
    gap: spacing.md,
  },
  col: {
    flex: 1,
  },
  locationCard: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  locationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  helperText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  errText: {
    ...typography.caption,
    color: colors.danger,
  },
  errBanner: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
});
