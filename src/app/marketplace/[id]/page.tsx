"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Leaf,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  PICKUP_SLOT_PRESETS,
  formatRelativeDate,
} from "@/components/marketplace/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListingStatusBadge,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";

export default function ListingDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const listingId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const { state, claimListing, simulateNeighborClaim } = useEcoLoop();

  const listing = useMemo(
    () => state.listings.find((item) => item.id === listingId),
    [state.listings, listingId]
  );

  const slotOptions = useMemo(() => {
    if (!listing) return [...PICKUP_SLOT_PRESETS];
    const unique = new Set<string>([
      listing.pickupWindow,
      ...PICKUP_SLOT_PRESETS,
    ]);
    return Array.from(unique);
  }, [listing]);

  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const activeSlot = selectedSlot || listing?.pickupWindow || PICKUP_SLOT_PRESETS[0];

  if (!listing) {
    return (
      <AppShell>
        <div className="py-8">
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title="Listing not found"
            description="This neighborhood listing may have been removed or reset during the demo."
            action={
              <Link href="/marketplace">
                <Button variant="primary">Back to Explore Nearby</Button>
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  const isOwner = listing.ownerId === state.user.id;
  const ownerInitials = listing.ownerName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleClaimItem = () => {
    claimListing(listing.id, activeSlot);
    router.push(`/pickup/${listing.id}`);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Back navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Explore Nearby
          </Link>

          <span className="text-xs text-[#5C6B63]">
            Listed {formatRelativeDate(listing.createdAt)}
          </span>
        </div>

        {/* Two-column detail layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left column: Image + Reuse tags + Description */}
          <div className="lg:col-span-7 space-y-5">
            <Card padding="none" className="overflow-hidden">
              <div className="relative aspect-[16/10] w-full bg-[#F7F7F2] border-b border-[#E5E8E2]">
                <img
                  src={listing.imageUrl}
                  alt={listing.title}
                  className="h-full w-full object-contain p-6 sm:p-8"
                />
                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                  <ListingStatusBadge status={listing.status} />
                  {isOwner && <Badge variant="forest">Your Listing</Badge>}
                </div>
                <div className="absolute top-4 right-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-xs border border-[#E5E8E2] px-3 py-1 text-xs font-bold text-[#1C2420] shadow-xs tabular-nums">
                    <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                    {listing.distanceKm.toFixed(1)} km away
                  </span>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">{listing.category}</Badge>
                    <Badge variant="mint">{listing.condition}</Badge>
                    <Badge variant="neutral">Qty: {listing.quantity}</Badge>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2420] leading-tight">
                    {listing.title}
                  </h1>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#5C6B63]">
                    Item Notes & Condition
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[#1C2420] leading-relaxed">
                    {listing.description}
                  </p>
                </div>

                {/* Reuse tags */}
                {listing.tags.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#E5E8E2]">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#5C6B63]">
                      <Tag className="h-3.5 w-3.5 text-[#40916C]" />
                      Reuse Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {listing.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center rounded-full bg-[#F7F7F2] border border-[#E5E8E2] px-3 py-1 text-xs font-semibold text-[#1C2420]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Environmental savings note */}
                <div className="rounded-xl bg-[#D8F3DC]/45 border border-[#40916C]/25 p-3.5 flex items-start gap-3">
                  <Leaf className="h-4.5 w-4.5 text-[#1B4332] shrink-0 mt-0.5" />
                  <p className="text-xs text-[#1B4332] leading-relaxed">
                    Direct hyperlocal reuse avoids virgin packaging & transport
                    emissions — saving an estimated{" "}
                    <strong className="font-bold">1.45 kg CO2e</strong> once
                    pickup is confirmed.
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right column: Neighbor profile, pickup logistics, Eco-Karma & Actions */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-6">
            {/* Neighbor Profile Card */}
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1B4332] text-sm font-bold text-[#D8F3DC]">
                    {ownerInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C2420] truncate">
                      {listing.ownerName}
                      {isOwner ? " (You)" : ""}
                    </p>
                    <p className="text-xs text-[#5C6B63] truncate">
                      {listing.ownerNeighborhood}
                    </p>
                  </div>
                </div>
                <Badge variant="mint">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Neighbor
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C2420]">
                      Pickup Landmark
                    </p>
                    <p className="text-[#5C6B63]">
                      {listing.pickupLandmark} ({listing.distanceKm.toFixed(1)} km away)
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#1C2420]">
                      Preferred Window
                    </p>
                    <p className="text-[#5C6B63]">{listing.pickupWindow}</p>
                  </div>
                </div>
              </div>

              {/* Eco-Karma Reward Preview */}
              <div className="rounded-xl bg-[#1B4332] text-white p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#D8F3DC]">
                    Circular Handoff Reward
                  </p>
                  <p className="text-sm font-semibold">
                    Awarded upon pickup confirmation
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#D8F3DC] px-3 py-1.5 text-sm font-extrabold text-[#1B4332] tabular-nums shrink-0">
                  <Sparkles className="h-4 w-4" />+{listing.ecoKarmaValue}
                </div>
              </div>
            </Card>

            {/* Action Card */}
            <Card padding="md" className="space-y-4">
              {/* Case 1: Owned by current user & Available */}
              {isOwner && listing.status === "Available" && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-[#1C2420]">
                      Your Listing is Live
                    </h2>
                    <p className="text-xs text-[#5C6B63] leading-relaxed">
                      Neighbors in {state.user.neighborhood} can now claim this
                      item. For the live Expo Demo, you can simulate Maya Lin
                      claiming it right away.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      onClick={() => simulateNeighborClaim(listing.id)}
                    >
                      <UserCheck className="h-4 w-4" />
                      Simulate Neighbor Claim
                    </Button>
                    <Link href="/my-listings" className="block">
                      <Button variant="outline" size="md" fullWidth>
                        Manage in My Listings
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {/* Case 2: Owned by neighbor & Available */}
              {!isOwner && listing.status === "Available" && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-[#1C2420]">
                      Choose Pickup Slot
                    </h2>
                    <p className="text-xs text-[#5C6B63]">
                      Reserve this item and lock in a convenient handoff window.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {slotOptions.slice(0, 4).map((slot) => {
                      const selected = activeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? "border-[#1B4332] bg-[#D8F3DC]/60 text-[#1B4332]"
                              : "border-[#E5E8E2] bg-[#F7F7F2]/60 text-[#1C2420] hover:border-[#40916C]/45"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <CalendarClock className="h-4 w-4 text-[#40916C] shrink-0" />
                            <span>{slot}</span>
                          </span>
                          {selected && (
                            <CheckCircle2 className="h-4 w-4 text-[#1B4332] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={handleClaimItem}
                  >
                    Claim Item
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              )}

              {/* Case 3: Claimed or Picked Up */}
              {(listing.status === "Claimed" ||
                listing.status === "Picked Up") && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E5E8E2] bg-[#F7F7F2] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#5C6B63]">
                        Status
                      </span>
                      <ListingStatusBadge status={listing.status} />
                    </div>
                    {listing.claimedByName && (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#5C6B63]">Claimed by</span>
                        <span className="font-bold text-[#1C2420]">
                          {listing.claimedByName}
                        </span>
                      </div>
                    )}
                    {listing.pickupSlot && (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#5C6B63]">Pickup slot</span>
                        <span className="font-semibold text-[#1C2420]">
                          {listing.pickupSlot}
                        </span>
                      </div>
                    )}
                    {listing.pickupCode && (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#5C6B63]">4-digit code</span>
                        <span className="font-mono font-bold text-[#1B4332] bg-[#D8F3DC] px-2 py-0.5 rounded-md tabular-nums">
                          {listing.pickupCode}
                        </span>
                      </div>
                    )}
                  </div>

                  <Link href={`/pickup/${listing.id}`} className="block">
                    <Button variant="primary" size="lg" fullWidth>
                      Open Pickup Coordination
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
