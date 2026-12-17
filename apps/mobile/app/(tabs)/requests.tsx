import React, { useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { HandHeart, MapPin, Plus } from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyView,
  ErrorView,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import { useOpenRequests } from "@/features/requests/useRequestsQueries";
import { useLocationResolver } from "@/hooks/useLocationResolver";
import { isSupabaseConfigured } from "@/services/supabase";
import { SearchRadiusMeters } from "@/types/domain";
import { formatApproximateDistance } from "@/utils/privacy";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const CATEGORIES = [
  "ALL",
  "Glass & Jars",
  "Cardboard & Paper",
  "Containers & Plastics",
  "Garden & Compost",
  "Books & Stationery",
  "Textiles & Crafts",
];

const RADII: Array<SearchRadiusMeters | undefined> = [
  undefined,
  500,
  1000,
  2000,
  5000,
];

export default function InNeedBoardScreen() {
  const router = useRouter();
  const { manualLocation } = useLocationResolver();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedRadius, setSelectedRadius] = useState<
    SearchRadiusMeters | undefined
  >(undefined);
  const [onlyMine, setOnlyMine] = useState(false);

  const requestsQuery = useOpenRequests({
    category: selectedCategory === "ALL" ? undefined : selectedCategory,
    includeMine: onlyMine,
    userLat: manualLocation?.latitude,
    userLng: manualLocation?.longitude,
    maxDistanceMeters: manualLocation ? selectedRadius : undefined,
  });

  if (!isSupabaseConfigured || requestsQuery.isServiceUnconfigured) {
    return (
      <ScreenContainer edges={[]}>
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

  const requests = requestsQuery.data ?? [];

  return (
    <ScreenContainer
      edges={[]}
      scrollable={false}
      contentContainerStyle={styles.container}
    >
      <View style={styles.topActionBar}>
        <View style={styles.titleWrap}>
          <Text style={styles.subtitle}>
            Neighbors, schools & gardens seeking reusable supplies
          </Text>
        </View>
        <Button
          title="Post Request"
          size="sm"
          leftIcon={<Plus size={16} color={colors.surface} />}
          onPress={() => router.push("/requests/create")}
        />
      </View>

      <View style={styles.filters}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            onPress={() => setOnlyMine((v) => !v)}
            style={[styles.chip, onlyMine && styles.chipActive]}
          >
            <Text style={[styles.chipText, onlyMine && styles.chipTextActive]}>
              My Requests
            </Text>
          </Pressable>
          {RADII.map((r) => {
            const active = selectedRadius === r;
            const label = r
              ? r >= 1000
                ? `${r / 1000} km`
                : `${r} m`
              : "Any Distance";
            return (
              <Pressable
                key={label}
                onPress={() => setSelectedRadius(r)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {requestsQuery.isLoading ? (
        <LoadingView message="Loading community requests..." />
      ) : requestsQuery.error ? (
        <ErrorView
          message={requestsQuery.errorMessage ?? "Unable to load requests."}
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : requests.length === 0 ? (
        <EmptyView
          title="No open requests right now"
          description="Need glass jars, cardboard boxes, or garden pots? Post a community request and EcoLoop will match nearby listings."
          icon={<HandHeart size={24} color={colors.forest} />}
          actionLabel="Post a Request"
          onAction={() => router.push("/requests/create")}
        />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          refreshing={requestsQuery.isRefetching}
          onRefresh={() => void requestsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Card
              onPress={() => router.push(`/requests/${item.id}`)}
              style={styles.requestCard}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <StatusBadge status={item.status} />
              </View>

              <Text style={styles.cardDesc} numberOfLines={2}>
                {item.description}
              </Text>

              <View style={styles.metaRow}>
                <Badge label={item.category} variant="mint" />
                <Badge
                  label={`${item.fulfilled_quantity}/${item.required_quantity} needed`}
                  variant="neutral"
                />
                {item.requester_account_type ? (
                  <Badge
                    label={item.requester_account_type.replace("_", " ")}
                    variant="neutral"
                  />
                ) : null}
              </View>

              <View style={styles.locationRow}>
                <MapPin size={14} color={colors.forest} />
                <Text style={styles.locationText}>
                  {item.neighborhood_label} •{" "}
                  {item.approx_distance_meters !== null &&
                  item.approx_distance_meters !== undefined
                    ? formatApproximateDistance(item.approx_distance_meters)
                    : `Radius ${item.search_radius_m >= 1000 ? `${item.search_radius_m / 1000} km` : `${item.search_radius_m} m`}`}
                </Text>
              </View>
            </Card>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: spacing.sm,
  },
  topActionBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.mutedText,
  },
  filters: {
    gap: spacing.xs,
  },
  chipRow: {
    gap: spacing.xs,
    paddingVertical: 2,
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
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  requestCard: {
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  cardDesc: {
    ...typography.body,
    fontSize: 14,
    color: colors.mutedText,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  locationText: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
});
