import React, { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import * as ImagePicker from "expo-image-picker";
import { Camera, MapPin, Trash2 } from "lucide-react-native";
import {
  Button,
  Card,
  Input,
  ScreenContainer,
  ServiceUnavailableCard,
} from "@/components/ui";
import { useCreateListingMutation } from "@/features/marketplace/useMarketplaceQueries";
import { useScanHistory } from "@/features/scanner/useScannerWorkflow";
import { useLocationResolver } from "@/hooks/useLocationResolver";
import { getReadableErrorMessage } from "@/services/errors";
import { ListingPartialUploadError } from "@/services/marketplaceService";
import { isSupabaseConfigured } from "@/services/supabase";
import { ListingType, PickupPreference } from "@/types/domain";
import { createListingSchema } from "@/utils/validators";
import { colors, radius, spacing, typography } from "@/theme/tokens";

type CreateListingForm = z.infer<typeof createListingSchema>;

const CATEGORIES = [
  "Glass & Jars",
  "Cardboard & Paper",
  "Containers & Plastics",
  "Electronics & Cables",
  "Garden & Compost",
  "Books & Stationery",
  "Textiles & Crafts",
  "Furniture & Home",
];

const CONDITIONS = ["Like New", "Clean & Usable", "Gently Used", "For Parts/Craft"];

const LISTING_TYPES: Array<{ value: ListingType; label: string }> = [
  { value: "FREE_GIVEAWAY", label: "Free Giveaway" },
  { value: "LENDING", label: "Lending" },
  { value: "EXCHANGE", label: "Exchange" },
];

const PICKUP_PREFS: Array<{ value: PickupPreference; label: string }> = [
  { value: "APARTMENT_GATE", label: "Apartment Gate" },
  { value: "COMMON_AREA", label: "Common Area" },
  { value: "PUBLIC_LANDMARK", label: "Public Landmark" },
];

const PRESET_AREAS = [
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru", lat: 12.9352, lng: 77.6245 },
  { label: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
  { label: "Mission District, SF", lat: 37.7599, lng: -122.4148 },
];

export default function CreateListingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ scanId?: string }>();
  const scanId = typeof params.scanId === "string" ? params.scanId : undefined;

  const historyQuery = useScanHistory(30);
  const createMutation = useCreateListingMutation();
  const {
    manualLocation,
    loading: gpsLoading,
    error: gpsError,
    requestApproximateGps,
    setManualArea,
  } = useLocationResolver();

  const [photos, setPhotos] = useState<Array<{ uri: string; mimeType?: string }>>([]);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number; label: string } | null>(
    null
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [prefilledFromScan, setPrefilledFromScan] = useState(false);

  const matchedScan = useMemo(
    () => (scanId ? (historyQuery.data ?? []).find((s) => s.id === scanId) : undefined),
    [historyQuery.data, scanId]
  );

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreateListingForm>({
    resolver: zodResolver(createListingSchema),
    defaultValues: {
      title: "",
      description: "",
      category: CATEGORIES[0],
      material: "",
      quantity: "1",
      condition: "Clean & Usable",
      listingType: "FREE_GIVEAWAY",
      publicAreaLabel: manualLocation?.label ?? "",
      pickupPreference: "APARTMENT_GATE",
      availabilityNotes: "",
      estimatedWeightKg: undefined,
      expiresInDays: 14,
    },
  });

  useEffect(() => {
    if (matchedScan && !prefilledFromScan) {
      setValue("title", matchedScan.item_name);
      setValue("material", matchedScan.material);
      if (matchedScan.reuse_suggestions.length > 0) {
        setValue(
          "description",
          `Clean item ready for reuse. Suggested uses: ${matchedScan.reuse_suggestions.join("; ")}`
        );
      }
      if (matchedScan.estimated_weight_kg) {
        setValue("estimatedWeightKg", matchedScan.estimated_weight_kg);
      }
      setPrefilledFromScan(true);
    }
  }, [matchedScan, prefilledFromScan, setValue]);

  const activeCoords = coords ?? manualLocation;

  const handleUseGps = async () => {
    const resolved = await requestApproximateGps();
    if (resolved) {
      setCoords({
        latitude: resolved.latitude,
        longitude: resolved.longitude,
        label: resolved.label,
      });
    }
  };

  const handlePickPhotos = async () => {
    const remaining = 4 - photos.length;
    if (remaining <= 0) return;

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setSubmitError("Photo library permission is required to attach item photos.");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (!res.canceled && res.assets.length > 0) {
      setPhotos((prev) => [
        ...prev,
        ...res.assets.slice(0, remaining).map((a) => ({
          uri: a.uri,
          mimeType: a.mimeType ?? "image/jpeg",
        })),
      ]);
    }
  };

  const onSubmit = async (values: CreateListingForm) => {
    setSubmitError(null);
    if (!activeCoords) {
      setSubmitError("Select an approximate area or tap Use GPS before publishing.");
      return;
    }
    try {
      const created = await createMutation.mutateAsync({
        scanId: scanId ?? null,
        title: values.title,
        description: values.description,
        category: values.category,
        material: values.material,
        quantity: values.quantity,
        condition: values.condition,
        listingType: values.listingType,
        publicAreaLabel: values.publicAreaLabel,
        pickupPreference: values.pickupPreference,
        availabilityNotes: values.availabilityNotes,
        estimatedWeightKg: values.estimatedWeightKg,
        expiresInDays: values.expiresInDays,
        latitude: activeCoords.latitude,
        longitude: activeCoords.longitude,
        photos,
      });
      router.replace(`/marketplace/${created.id}`);
    } catch (err) {
      if (err instanceof ListingPartialUploadError) {
        router.replace(`/marketplace/${err.listingId}`);
        return;
      }
      setSubmitError(getReadableErrorMessage(err));
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="Create Reuse Listing" showBack>
        <ServiceUnavailableCard
          serviceName="Marketplace"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer title="Create Reuse Listing" showBack keyboardAvoiding>
      <View style={styles.form}>
        <Card style={styles.photoCard}>
          <Text style={styles.sectionLabel}>Item Photos (up to 4)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.photoRow}
          >
            {photos.map((photo, idx) => (
              <View key={`${photo.uri}-${idx}`} style={styles.photoThumbWrap}>
                <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
                <Pressable
                  onPress={() =>
                    setPhotos((prev) => prev.filter((_, i) => i !== idx))
                  }
                  style={styles.removePhotoBtn}
                >
                  <Trash2 size={14} color={colors.surface} />
                </Pressable>
              </View>
            ))}
            {photos.length < 4 ? (
              <Pressable
                onPress={() => void handlePickPhotos()}
                style={styles.addPhotoBox}
              >
                <Camera size={22} color={colors.forest} />
                <Text style={styles.addPhotoText}>Add Photo</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </Card>

        <Controller
          control={control}
          name="title"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Item Title"
              placeholder="e.g., 6 Clean Glass Mason Jars (500ml)"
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
              label="Description & Condition"
              placeholder="Describe cleanliness, dimensions, or intended reuse..."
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
              name="material"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Material"
                  placeholder="e.g., Glass, Cardboard"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.material?.message}
                />
              )}
            />
          </View>
          <View style={styles.col}>
            <Controller
              control={control}
              name="quantity"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Quantity"
                  placeholder="e.g., 6 jars"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.quantity?.message}
                />
              )}
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Condition</Text>
        <Controller
          control={control}
          name="condition"
          render={({ field: { onChange, value } }) => (
            <View style={styles.chipsWrap}>
              {CONDITIONS.map((cond) => (
                <Pressable
                  key={cond}
                  onPress={() => onChange(cond)}
                  style={[styles.chip, value === cond && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      value === cond && styles.chipTextActive,
                    ]}
                  >
                    {cond}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        />

        <Text style={styles.sectionLabel}>Listing Type</Text>
        <Controller
          control={control}
          name="listingType"
          render={({ field: { onChange, value } }) => (
            <View style={styles.chipsWrap}>
              {LISTING_TYPES.map((lt) => (
                <Pressable
                  key={lt.value}
                  onPress={() => onChange(lt.value)}
                  style={[styles.chip, value === lt.value && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      value === lt.value && styles.chipTextActive,
                    ]}
                  >
                    {lt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        />

        <Card variant="muted" style={styles.locationCard}>
          <View style={styles.locationHeader}>
            <MapPin size={16} color={colors.forest} />
            <Text style={styles.sectionLabel}>
              Approximate Location (~250m grid)
            </Text>
          </View>
          <Text style={styles.helperText}>
            {activeCoords
              ? `Selected: ${activeCoords.label}`
              : "Use GPS or pick a neighborhood area. Exact address is never stored."}
          </Text>
          <View style={styles.chipsWrap}>
            <Button
              title={gpsLoading ? "Getting GPS..." : "Use Approximate GPS"}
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
                  setValue("publicAreaLabel", area.label);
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
          name="publicAreaLabel"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Public Handoff Area Label"
              placeholder="e.g., Main Gate, Indiranagar Metro"
              helperText="Only use a safe public gate or landmark — never your exact door number."
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.publicAreaLabel?.message}
            />
          )}
        />

        <Text style={styles.sectionLabel}>Safe Pickup Preference</Text>
        <Controller
          control={control}
          name="pickupPreference"
          render={({ field: { onChange, value } }) => (
            <View style={styles.chipsWrap}>
              {PICKUP_PREFS.map((pref) => (
                <Pressable
                  key={pref.value}
                  onPress={() => onChange(pref.value)}
                  style={[styles.chip, value === pref.value && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      value === pref.value && styles.chipTextActive,
                    ]}
                  >
                    {pref.label}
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
              name="estimatedWeightKg"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Est. Weight (kg)"
                  placeholder="Optional e.g. 1.5"
                  keyboardType="decimal-pad"
                  value={value !== undefined ? String(value) : ""}
                  onChangeText={(txt) => {
                    const num = Number(txt);
                    onChange(txt.trim() && Number.isFinite(num) ? num : undefined);
                  }}
                  onBlur={onBlur}
                  error={errors.estimatedWeightKg?.message}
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
                  label="Expires in (days)"
                  keyboardType="number-pad"
                  value={String(value)}
                  onChangeText={(txt) => {
                    const parsed = parseInt(txt, 10);
                    onChange(Number.isFinite(parsed) ? parsed : 14);
                  }}
                  onBlur={onBlur}
                  error={errors.expiresInDays?.message}
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="availabilityNotes"
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Availability Notes (optional)"
              placeholder="e.g., Weekdays after 6 PM or weekend mornings"
              value={value ?? ""}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.availabilityNotes?.message}
            />
          )}
        />

        {submitError ? <Text style={styles.errBanner}>{submitError}</Text> : null}

        <Button
          title="Publish Reuse Listing"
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
  photoCard: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  photoRow: {
    gap: spacing.sm,
    alignItems: "center",
  },
  photoThumbWrap: {
    position: "relative",
  },
  photoThumb: {
    width: 84,
    height: 84,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  removePhotoBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(220,38,38,0.88)",
    alignItems: "center",
    justifyContent: "center",
  },
  addPhotoBox: {
    width: 84,
    height: 84,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.mint,
    backgroundColor: colors.mintTint,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addPhotoText: {
    ...typography.micro,
    color: colors.forest,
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
