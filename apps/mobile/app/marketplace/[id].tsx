import React, { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MapPin, MessageSquare, ShieldCheck } from "lucide-react-native";
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  ErrorView,
  Input,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import {
  useClaimMutation,
  useDeleteOrCancelListingMutation,
  useListingDetail,
  useUpdateListingMutation,
} from "@/features/marketplace/useMarketplaceQueries";
import { useGetOrCreateConversation } from "@/features/messaging/useMessaging";
import { getReadableErrorMessage } from "@/services/errors";
import { getSupabaseClient, isSupabaseConfigured } from "@/services/supabase";
import { PickupPreference } from "@/types/domain";
import { formatApproximateDistance } from "@/utils/privacy";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const PICKUP_PREFS: Array<{ value: PickupPreference; label: string }> = [
  { value: "APARTMENT_GATE", label: "Apartment Gate" },
  { value: "COMMON_AREA", label: "Common Area" },
  { value: "PUBLIC_LANDMARK", label: "Public Landmark" },
];

export default function ListingDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = typeof params.id === "string" ? params.id : "";

  const detailQuery = useListingDetail(listingId);
  const claimMutation = useClaimMutation();
  const updateMutation = useUpdateListingMutation();
  const deleteOrCancelMutation = useDeleteOrCancelListingMutation();
  const conversationMutation = useGetOrCreateConversation();

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [claimSheetOpen, setClaimSheetOpen] = useState(false);
  const [claimPref, setClaimPref] = useState<PickupPreference>("APARTMENT_GATE");
  const [scheduledWindow, setScheduledWindow] = useState("");
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.auth.getUser().then((res) => {
      setCurrentUserId(res.data.user?.id ?? null);
    });
  }, []);

  useEffect(() => {
    const item = detailQuery.data;
    if (item) {
      setClaimPref(item.pickup_preference);
      setEditTitle(item.title);
      setEditDescription(item.description);
    }
  }, [detailQuery.data]);

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="Item Details" showBack>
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

  const listing = detailQuery.data;
  const isOwner = Boolean(currentUserId && listing?.owner_id === currentUserId);

  const handleClaim = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      const tx = await claimMutation.mutateAsync({
        listingId: listing.id,
        pickupPreference: claimPref,
        scheduledWindow: scheduledWindow.trim() || undefined,
      });
      setClaimSheetOpen(false);
      router.replace(`/transactions/${tx.id}`);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleMessageOwner = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      const conv = await conversationMutation.mutateAsync({
        ownerId: listing.owner_id,
        listingId: listing.id,
      });
      router.push(`/messaging/${conv.id}`);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleSaveEdit = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        listingId: listing.id,
        patch: {
          title: editTitle.trim(),
          description: editDescription.trim(),
        },
      });
      setEditSheetOpen(false);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleDeleteOrCancel = async () => {
    if (!listing) return;
    setActionError(null);
    try {
      const res = await deleteOrCancelMutation.mutateAsync(listing.id);
      setCancelConfirmOpen(false);
      if (res.action === "deleted") {
        router.back();
      }
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
      setCancelConfirmOpen(false);
    }
  };

  return (
    <ScreenContainer
      title="Item Details"
      showBack
      refreshing={detailQuery.isRefetching}
      onRefresh={() => void detailQuery.refetch()}
    >
      {detailQuery.isLoading ? (
        <LoadingView message="Loading item details..." />
      ) : detailQuery.error || !listing ? (
        <ErrorView
          message={
            detailQuery.error
              ? getReadableErrorMessage(detailQuery.error)
              : "Listing could not be found."
          }
          onRetry={() => void detailQuery.refetch()}
        />
      ) : (
        <View style={styles.content}>
          {(listing.images ?? []).length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.gallery}
            >
              {(listing.images ?? []).map((img) =>
                img.signed_url ? (
                  <Image
                    key={img.id}
                    source={{ uri: img.signed_url }}
                    style={styles.galleryImage}
                  />
                ) : null
              )}
            </ScrollView>
          ) : null}

          <Card style={styles.card}>
            <View style={styles.badgeRow}>
              <StatusBadge status={listing.status} />
              <Badge
                label={listing.listing_type.replace("_", " ")}
                variant="mint"
              />
            </View>
            <Text style={styles.title}>{listing.title}</Text>
            <Text style={styles.description}>{listing.description}</Text>

            <View style={styles.specsGrid}>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Category</Text>
                <Text style={styles.specVal}>{listing.category}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Material</Text>
                <Text style={styles.specVal}>{listing.material}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Quantity</Text>
                <Text style={styles.specVal}>{listing.quantity}</Text>
              </View>
              <View style={styles.specItem}>
                <Text style={styles.specLabel}>Condition</Text>
                <Text style={styles.specVal}>{listing.condition}</Text>
              </View>
            </View>
          </Card>

          <Card variant="muted" style={styles.card}>
            <View style={styles.locationRow}>
              <MapPin size={18} color={colors.forest} />
              <View style={styles.flex}>
                <Text style={styles.specVal}>{listing.public_area_label}</Text>
                <Text style={styles.metaText}>
                  {formatApproximateDistance(listing.approx_distance_meters)} •{" "}
                  {listing.pickup_preference.replace("_", " ")}
                </Text>
              </View>
            </View>
            {listing.availability_notes ? (
              <Text style={styles.metaText}>
                Availability: {listing.availability_notes}
              </Text>
            ) : null}
          </Card>

          <Card style={styles.card}>
            <View style={styles.ownerRow}>
              <View style={styles.flex}>
                <Text style={styles.specLabel}>Offered by</Text>
                <Text style={styles.ownerName}>
                  {listing.owner?.full_name || listing.owner_name || "EcoLoop Neighbor"}
                </Text>
              </View>
              {listing.owner ? (
                <Badge
                  label={
                    listing.owner.role_verified
                      ? `${listing.owner.account_type.replace("_", " ")} • Verified`
                      : listing.owner.account_type.replace("_", " ")
                  }
                  variant={listing.owner.role_verified ? "mint" : "neutral"}
                  icon={
                    listing.owner.role_verified ? (
                      <ShieldCheck size={12} color={colors.forest} />
                    ) : undefined
                  }
                />
              ) : null}
            </View>
          </Card>

          {actionError ? <Text style={styles.errText}>{actionError}</Text> : null}

          {isOwner ? (
            <View style={styles.actionsCol}>
              <Button
                title="Edit Listing"
                variant="outline"
                fullWidth
                onPress={() => setEditSheetOpen(true)}
              />
              {listing.status === "AVAILABLE" || listing.status === "EXPIRED" ? (
                <Button
                  title="Delete / Cancel Listing"
                  variant="danger"
                  fullWidth
                  onPress={() => setCancelConfirmOpen(true)}
                />
              ) : null}
            </View>
          ) : (
            <View style={styles.actionsCol}>
              {listing.status === "AVAILABLE" ? (
                <Button
                  title="Claim Item"
                  size="lg"
                  fullWidth
                  onPress={() => setClaimSheetOpen(true)}
                />
              ) : null}
              <Button
                title="Message Owner"
                variant="outline"
                fullWidth
                loading={conversationMutation.isPending}
                leftIcon={<MessageSquare size={18} color={colors.forest} />}
                onPress={() => void handleMessageOwner()}
              />
            </View>
          )}
        </View>
      )}

      <BottomSheetModal
        visible={claimSheetOpen}
        title="Claim Item for Pickup"
        onClose={() => setClaimSheetOpen(false)}
      >
        <Text style={styles.sheetLabel}>Safe Handoff Location</Text>
        <View style={styles.chipsWrap}>
          {PICKUP_PREFS.map((p) => (
            <Pressable
              key={p.value}
              onPress={() => setClaimPref(p.value)}
              style={[styles.chip, claimPref === p.value && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  claimPref === p.value && styles.chipTextActive,
                ]}
              >
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Input
          label="Preferred Pickup Window (optional)"
          placeholder="e.g., Today 5:30 PM - 6:30 PM"
          value={scheduledWindow}
          onChangeText={setScheduledWindow}
        />

        <Button
          title="Confirm Claim"
          size="lg"
          fullWidth
          loading={claimMutation.isPending}
          onPress={() => void handleClaim()}
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={editSheetOpen}
        title="Edit Listing"
        onClose={() => setEditSheetOpen(false)}
      >
        <Input label="Title" value={editTitle} onChangeText={setEditTitle} />
        <Input
          label="Description"
          multiline
          value={editDescription}
          onChangeText={setEditDescription}
        />
        <Button
          title="Save Updates"
          fullWidth
          loading={updateMutation.isPending}
          disabled={!editTitle.trim() || !editDescription.trim()}
          onPress={() => void handleSaveEdit()}
        />
      </BottomSheetModal>

      <ConfirmDialog
        visible={cancelConfirmOpen}
        title="Remove Listing?"
        message="If this listing has never been claimed it will be deleted; otherwise it will be marked cancelled."
        confirmLabel="Confirm"
        destructive
        loading={deleteOrCancelMutation.isPending}
        onConfirm={() => void handleDeleteOrCancel()}
        onCancel={() => setCancelConfirmOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
  gallery: {
    gap: spacing.sm,
  },
  galleryImage: {
    width: 280,
    height: 210,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceMuted,
  },
  card: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  title: {
    ...typography.h1,
    color: colors.charcoal,
  },
  description: {
    ...typography.body,
    color: colors.charcoal,
  },
  specsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  specItem: {
    width: "46%",
  },
  specLabel: {
    ...typography.micro,
    color: colors.mutedText,
  },
  specVal: {
    ...typography.bodyMedium,
    color: colors.charcoal,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  metaText: {
    ...typography.caption,
    color: colors.mutedText,
  },
  ownerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  ownerName: {
    ...typography.h3,
    color: colors.charcoal,
  },
  errText: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  actionsCol: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  sheetLabel: {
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
});
