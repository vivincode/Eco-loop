import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import MapView, { Circle } from "react-native-maps";
import {
  List,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react-native";
import {
  Badge,
  Button,
  Card,
  EmptyView,
  ErrorView,
  Input,
  LoadingView,
  ScreenContainer,
  ServiceUnavailableCard,
  StatusBadge,
} from "@/components/ui";
import { useNearbyListings } from "@/features/marketplace/useMarketplaceQueries";
import { useLocationResolver } from "@/hooks/useLocationResolver";
import { ServiceUnconfiguredError, getReadableErrorMessage } from "@/services/errors";
import { isSupabaseConfigured } from "@/services/supabase";
import { useAppStore } from "@/stores/appStore";
import { Listing, ListingType, SearchRadiusMeters } from "@/types/domain";
import { formatApproximateDistance, snapToApproximateGrid } from "@/utils/privacy";
import { colors, radius, spacing, typography } from "@/theme/tokens";

const CATEGORIES = [
  "ALL",
  "Glass & Jars",
  "Cardboard & Paper",
  "Containers & Plastics",
  "Electronics & Cables",
  "Garden & Compost",
  "Books & Stationery",
  "Textiles & Crafts",
  "Furniture & Home",
];

const LISTING_TYPES: Array<{ value: "ALL" | ListingType; label: string }> = [
  { value: "ALL", label: "All Types" },
  { value: "FREE_GIVEAWAY", label: "Free Giveaway" },
  { value: "LENDING", label: "Lending" },
  { value: "EXCHANGE", label: "Exchange" },
];

const RADII: SearchRadiusMeters[] = [500, 1000, 2000, 5000];

const PRESET_AREAS = [
  { label: "Indiranagar, Bengaluru", lat: 12.9784, lng: 77.6408 },
  { label: "Koramangala, Bengaluru", lat: 12.9352, lng: 77.6245 },
  { label: "Bandra West, Mumbai", lat: 19.0596, lng: 72.8295 },
  { label: "Mission District, SF", lat: 37.7599, lng: -122.4148 },
];

function hashListingAngle(id: string): number {
  let acc = 0;
  for (let i = 0; i < id.length; i++) {
    acc = (acc * 31 + id.charCodeAt(i)) % 360;
  }
  return (acc * Math.PI) / 180;
}

function approximateZoneCenter(
  baseLat: number,
  baseLng: number,
  listing: Listing
): { latitude: number; longitude: number } {
  const distanceM = Math.max(150, listing.approx_distance_meters ?? 350);
  const angle = hashListingAngle(listing.id);
  const dLat = (distanceM * Math.cos(angle)) / 111320;
  const dLng =
    (distanceM * Math.sin(angle)) /
    (111320 * Math.max(0.2, Math.cos((baseLat * Math.PI) / 180)));
  return snapToApproximateGrid(baseLat + dLat, baseLng + dLng);
}

export default function ExploreNearbyScreen() {
  const router = useRouter();
  const radiusMeters = useAppStore((s) => s.searchRadiusMeters);
  const setRadiusMeters = useAppStore((s) => s.setSearchRadiusMeters);
  const {
    manualLocation,
    loading: gpsLoading,
    error: gpsError,
    requestApproximateGps,
    setManualArea,
  } = useLocationResolver();

  const [gpsCoords, setGpsCoords] = useState<{
    latitude: number;
    longitude: number;
    label: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedType, setSelectedType] = useState<"ALL" | ListingType>("ALL");
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [showAreaPicker, setShowAreaPicker] = useState(false);

  const activeCoords = gpsCoords ?? manualLocation;

  const queryParams = useMemo(
    () =>
      activeCoords
        ? {
            latitude: activeCoords.latitude,
            longitude: activeCoords.longitude,
            radiusMeters,
            category: selectedCategory === "ALL" ? undefined : selectedCategory,
            listingType: selectedType === "ALL" ? undefined : selectedType,
            query: searchQuery.trim() || undefined,
            sort: "distance" as const,
          }
        : null,
    [activeCoords, radiusMeters, selectedCategory, selectedType, searchQuery]
  );

  const listingsQuery = useNearbyListings(queryParams, {
    enabled: isSupabaseConfigured && Boolean(queryParams),
  });

  const handleUseGps = async () => {
    const resolved = await requestApproximateGps();
    if (resolved) {
      setGpsCoords({
        latitude: resolved.latitude,
        longitude: resolved.longitude,
        label: resolved.label,
      });
      setShowAreaPicker(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <ScreenContainer edges={[]}>
        <ServiceUnavailableCard
          serviceName="Marketplace Discovery"
          missingVars={[
            "EXPO_PUBLIC_SUPABASE_URL",
            "EXPO_PUBLIC_SUPABASE_ANON_KEY",
          ]}
        />
      </ScreenContainer>
    );
  }

  const listings = listingsQuery.data ?? [];

  return (
    <ScreenContainer
      edges={[]}
      scrollable={false}
      contentContainerStyle={styles.container}
    >
      <View style={styles.locationBar}>
        <View style={styles.locationInfo}>
          <MapPin size={16} color={colors.forest} />
          <Text style={styles.locationLabel} numberOfLines={1}>
            {activeCoords
              ? activeCoords.label
              : "Set approximate area to search"}
          </Text>
        </View>
        <View style={styles.locationActions}>
          <Button
            title={gpsLoading ? "Locating..." : "Use GPS"}
            size="sm"
            variant="secondary"
            loading={gpsLoading}
            onPress={() => void handleUseGps()}
          />
          <Button
            title="Area"
            size="sm"
            variant="outline"
            onPress={() => setShowAreaPicker((v) => !v)}
          />
        </View>
      </View>

      {gpsError ? <Text style={styles.gpsError}>{gpsError}</Text> : null}

      {showAreaPicker ? (
        <Card variant="muted" style={styles.areaPickerCard}>
          <Text style={styles.areaPickerTitle}>Select Neighborhood Area</Text>
          <View style={styles.areaChips}>
            {PRESET_AREAS.map((area) => (
              <Pressable
                key={area.label}
                onPress={() => {
                  setGpsCoords(null);
                  setManualArea(area.lat, area.lng, area.label);
                  setShowAreaPicker(false);
                }}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{area.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      <View style={styles.searchRow}>
        <Input
          placeholder="Search jars, cardboard, plants..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftAccessory={<Search size={18} color={colors.subtleText} />}
          containerStyle={styles.searchInput}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Toggle map or list"
          onPress={() => setViewMode((m) => (m === "list" ? "map" : "list"))}
          style={styles.viewToggleBtn}
        >
          {viewMode === "list" ? (
            <MapIcon size={20} color={colors.forest} />
          ) : (
            <List size={20} color={colors.forest} />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create reuse listing"
          onPress={() => router.push("/marketplace/create")}
          style={styles.createBtn}
        >
          <Plus size={20} color={colors.surface} />
        </Pressable>
      </View>

      <View style={styles.filtersBlock}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {RADII.map((r) => {
            const active = radiusMeters === r;
            return (
              <Pressable
                key={r}
                onPress={() => setRadiusMeters(r)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {r >= 1000 ? `${r / 1000} km` : `${r} m`}
                </Text>
              </Pressable>
            );
          })}
          {LISTING_TYPES.map((t) => {
            const active = selectedType === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => setSelectedType(t.value)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {t.label}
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
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {!activeCoords ? (
        <EmptyView
          title="Choose an approximate area"
          description="Tap Use GPS or Area above to discover reusable items within 500m to 5km. Coordinates are snapped to ~250m cells for household privacy."
          icon={<MapPin size={24} color={colors.forest} />}
          actionLabel="Use Approximate GPS"
          onAction={() => void handleUseGps()}
        />
      ) : listingsQuery.isLoading ? (
        <LoadingView message="Searching nearby reuse listings..." />
      ) : listingsQuery.error ? (
        listingsQuery.error instanceof ServiceUnconfiguredError ? (
          <ServiceUnavailableCard
            serviceName="Nearby Listings"
            missingVars={[
              "EXPO_PUBLIC_SUPABASE_URL",
              "EXPO_PUBLIC_SUPABASE_ANON_KEY",
            ]}
          />
        ) : (
          <ErrorView
            message={getReadableErrorMessage(listingsQuery.error)}
            onRetry={() => void listingsQuery.refetch()}
          />
        )
      ) : viewMode === "map" ? (
        <View style={styles.mapWrapper}>
          <View style={styles.privacyBanner}>
            <ShieldCheck size={14} color={colors.forest} />
            <Text style={styles.privacyText}>
              Map displays ~250m approximate neighborhood zones — never exact household pins.
            </Text>
          </View>
          <MapView
            style={styles.map}
            initialRegion={{
              latitude: activeCoords.latitude,
              longitude: activeCoords.longitude,
              latitudeDelta: Math.max(0.015, (radiusMeters / 111320) * 2.5),
              longitudeDelta: Math.max(0.015, (radiusMeters / 111320) * 2.5),
            }}
          >
            <Circle
              center={{
                latitude: activeCoords.latitude,
                longitude: activeCoords.longitude,
              }}
              radius={radiusMeters}
              strokeColor="rgba(27,67,50,0.65)"
              fillColor="rgba(64,145,108,0.08)"
              strokeWidth={2}
            />
            {listings.map((item) => {
              const zone = approximateZoneCenter(
                activeCoords.latitude,
                activeCoords.longitude,
                item
              );
              return (
                <Circle
                  key={item.id}
                  center={zone}
                  radius={220}
                  strokeColor={colors.forest}
                  fillColor="rgba(27,67,50,0.22)"
                  strokeWidth={1.5}
                />
              );
            })}
          </MapView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.mapCarousel}
            contentContainerStyle={styles.mapCarouselContent}
          >
            {listings.map((item) => (
              <Card
                key={item.id}
                onPress={() => router.push(`/marketplace/${item.id}`)}
                style={styles.mapItemCard}
              >
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {item.public_area_label} •{" "}
                  {formatApproximateDistance(item.approx_distance_meters)}
                </Text>
                <Badge
                  label={item.listing_type.replace("_", " ")}
                  variant="mint"
                />
              </Card>
            ))}
          </ScrollView>
        </View>
      ) : listings.length === 0 ? (
        <EmptyView
          title="No nearby items match your filters"
          description="Try widening the search radius or posting a community request on the In Need Board."
          actionLabel="Post Reuse Listing"
          onAction={() => router.push("/marketplace/create")}
        />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          refreshing={listingsQuery.isRefetching}
          onRefresh={() => void listingsQuery.refetch()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const thumb = item.images?.[0]?.signed_url;
            return (
              <Card
                onPress={() => router.push(`/marketplace/${item.id}`)}
                style={styles.listingCard}
              >
                <View style={styles.listingRow}>
                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Text style={styles.thumbText}>{item.category.slice(0, 2).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={styles.listingBody}>
                    <View style={styles.listingHeaderRow}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <StatusBadge status={item.status} />
                    </View>
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {item.category} • {item.quantity} ({item.condition})
                    </Text>
                    <Text style={styles.cardDistance} numberOfLines={1}>
                      {item.public_area_label} •{" "}
                      {formatApproximateDistance(item.approx_distance_meters)}
                    </Text>
                    <View style={styles.listingBadges}>
                      <Badge
                        label={item.listing_type.replace("_", " ")}
                        variant="mint"
                      />
                    </View>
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
  container: {
    flex: 1,
    gap: spacing.sm,
  },
  locationBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  locationInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flex: 1,
  },
  locationLabel: {
    ...typography.caption,
    fontWeight: "600",
    color: colors.charcoal,
    flex: 1,
  },
  locationActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  gpsError: {
    ...typography.caption,
    color: colors.amber,
  },
  areaPickerCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  areaPickerTitle: {
    ...typography.label,
    color: colors.charcoal,
  },
  areaChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    marginBottom: 0,
  },
  viewToggleBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  createBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  filtersBlock: {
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
  listingCard: {
    padding: spacing.md,
  },
  listingRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  thumb: {
    width: 78,
    height: 78,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  thumbPlaceholder: {
    width: 78,
    height: 78,
    borderRadius: radius.md,
    backgroundColor: colors.mintSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbText: {
    ...typography.h3,
    color: colors.forest,
  },
  listingBody: {
    flex: 1,
    gap: 4,
  },
  listingHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.xs,
  },
  cardTitle: {
    ...typography.h3,
    color: colors.charcoal,
    flex: 1,
  },
  cardMeta: {
    ...typography.caption,
    color: colors.mutedText,
  },
  cardDistance: {
    ...typography.caption,
    color: colors.forest,
    fontWeight: "600",
  },
  listingBadges: {
    flexDirection: "row",
    marginTop: 2,
  },
  mapWrapper: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  privacyBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: colors.mintTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  privacyText: {
    ...typography.micro,
    color: colors.forest,
    flex: 1,
  },
  map: {
    flex: 1,
  },
  mapCarousel: {
    position: "absolute",
    bottom: spacing.md,
    left: 0,
    right: 0,
  },
  mapCarouselContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  mapItemCard: {
    width: 220,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
