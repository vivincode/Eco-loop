import React, { useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Package, Plus } from "lucide-react-native";
import {
  BottomSheetModal,
  Button,
  Card,
  ConfirmDialog,
  EmptyView,
  ErrorView,
  Input,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import {
  useDeleteOrCancelListingMutation,
  useMyListings,
  useUpdateListingMutation,
} from "@/features/marketplace/useMarketplaceQueries";
import { getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { Listing } from "@/types/domain";
import { colors, spacing, typography } from "@/theme/tokens";

export default function MyListingsScreen() {
  const router = useRouter();
  const listingsQuery = useMyListings({ enabled: isSupabaseConfigured });
  const updateMutation = useUpdateListingMutation();
  const deleteMutation = useDeleteOrCancelListingMutation();

  const [editingItem, setEditingItem] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer title="My Listings" showBack>
        <ServiceUnavailableCard
          serviceName="My Listings"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const listings = listingsQuery.data ?? [];

  const handleOpenEdit = (item: Listing) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditNotes(item.availability_notes ?? "");
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    await updateMutation.mutateAsync({
      listingId: editingItem.id,
      patch: {
        title: editTitle.trim(),
        availabilityNotes: editNotes.trim() || null,
      },
    });
    setEditingItem(null);
  };

  const handleConfirmDelete = async () => {
    if (!cancelTargetId) return;
    await deleteMutation.mutateAsync(cancelTargetId);
    setCancelTargetId(null);
  };

  return (
    <ScreenContainer
      title="My Listings"
      showBack
      scrollable={false}
      rightAction={
        <Button
          title="New"
          size="sm"
          leftIcon={<Plus size={14} color={colors.surface} />}
          onPress={() => router.push("/marketplace/create")}
        />
      }
    >
      {listingsQuery.isLoading ? (
        <LoadingView message="Loading your listings..." />
      ) : listingsQuery.error ? (
        <ErrorView
          message={getReadableErrorMessage(listingsQuery.error)}
          onRetry={() => void listingsQuery.refetch()}
        />
      ) : listings.length === 0 ? (
        <EmptyView
          title="No listings posted yet"
          description="Share clean containers, jars, books, or supplies with neighbors to keep them in reuse."
          icon={<Package size={24} color={colors.forest} />}
          actionLabel="Create Listing"
          onAction={() => router.push("/marketplace/create")}
        />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          refreshing={listingsQuery.isRefetching}
          onRefresh={() => void listingsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card
              onPress={() => router.push(`/marketplace/${item.id}`)}
              style={styles.card}
            >
              <View style={styles.headerRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.title}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={styles.meta}>
                {item.category} • {item.quantity} • {item.public_area_label}
              </Text>
              <View style={styles.actionsRow}>
                <Button
                  title="Edit"
                  size="sm"
                  variant="outline"
                  onPress={() => handleOpenEdit(item)}
                  style={styles.btn}
                />
                {item.status === "AVAILABLE" || item.status === "EXPIRED" ? (
                  <Button
                    title="Delete / Cancel"
                    size="sm"
                    variant="danger"
                    onPress={() => setCancelTargetId(item.id)}
                    style={styles.btn}
                  />
                ) : null}
              </View>
            </Card>
          )}
        />
      )}

      <BottomSheetModal
        visible={Boolean(editingItem)}
        title="Quick Edit Listing"
        onClose={() => setEditingItem(null)}
      >
        <Input label="Title" value={editTitle} onChangeText={setEditTitle} />
        <Input
          label="Availability Notes"
          value={editNotes}
          onChangeText={setEditNotes}
          placeholder="e.g., Weekdays after 6 PM"
        />
        <Button
          title="Save Changes"
          fullWidth
          loading={updateMutation.isPending}
          disabled={!editTitle.trim()}
          onPress={() => void handleSaveEdit()}
        />
      </BottomSheetModal>

      <ConfirmDialog
        visible={Boolean(cancelTargetId)}
        title="Remove Listing?"
        message="Unclaimed listings are deleted permanently; claimed listings are cancelled."
        confirmLabel="Confirm"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setCancelTargetId(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    gap: spacing.sm,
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
  meta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  actionsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  btn: {
    flex: 1,
  },
});
