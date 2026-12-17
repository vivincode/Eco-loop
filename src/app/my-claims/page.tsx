"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Compass,
  Inbox,
  KeyRound,
  MapPin,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListingStatusBadge,
  PageHeader,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";

export default function MyClaimsPage() {
  const { state } = useEcoLoop();

  const myClaims = useMemo(
    () => state.listings.filter((item) => item.claimedById === state.user.id),
    [state.listings, state.user.id]
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Neighborhood Pickups"
          title="My Claims"
          subtitle="Items you've reserved from neighbors nearby. Check your pickup window, landmark, and 4-digit handoff code."
          actions={
            <Link href="/marketplace">
              <Button variant="primary">
                <Compass className="h-4 w-4" />
                Explore Nearby
              </Button>
            </Link>
          }
        />

        {myClaims.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-6 w-6" />}
            title="You haven't claimed any neighbor items yet"
            description="Browse Explore Nearby to claim clean cardboard boxes, sanitized glass jars, or compost supplies within walking distance."
            action={
              <Link href="/marketplace">
                <Button variant="primary">
                  <Compass className="h-4 w-4" />
                  Browse Explore Nearby
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {myClaims.map((listing) => (
              <Card
                key={listing.id}
                padding="md"
                className="flex flex-col justify-between space-y-4"
              >
                <div className="flex gap-4">
                  <div className="h-24 w-24 shrink-0 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-2.5 flex items-center justify-center">
                    <img
                      src={listing.imageUrl}
                      alt={listing.title}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ListingStatusBadge status={listing.status} />
                      <Badge variant="mint">
                        <Sparkles className="h-3 w-3" />+{listing.ecoKarmaValue}{" "}
                        Karma
                      </Badge>
                    </div>
                    <Link
                      href={`/marketplace/${listing.id}`}
                      className="block hover:text-[#1B4332] transition-colors"
                    >
                      <h2 className="text-base font-bold text-[#1C2420] leading-snug line-clamp-2">
                        {listing.title}
                      </h2>
                    </Link>
                    <p className="text-xs text-[#5C6B63]">
                      Shared by{" "}
                      <span className="font-semibold text-[#1C2420]">
                        {listing.ownerName}
                      </span>{" "}
                      • {listing.ownerNeighborhood} (
                      {listing.distanceKm.toFixed(1)} km)
                    </p>
                  </div>
                </div>

                {/* Pickup Logistics Box */}
                <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3.5 space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <Clock className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#5C6B63]">
                        Pickup Slot:{" "}
                      </span>
                      <span className="font-bold text-[#1C2420]">
                        {listing.pickupSlot || listing.pickupWindow}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#5C6B63]">
                        Landmark:{" "}
                      </span>
                      <span className="font-semibold text-[#1C2420]">
                        {listing.pickupLandmark}
                      </span>
                    </div>
                  </div>
                  {listing.pickupCode && (
                    <div className="flex items-center justify-between pt-1.5 border-t border-[#E5E8E2]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C6B63]">
                        <KeyRound className="h-3.5 w-3.5 text-[#40916C]" />
                        4-Digit Handoff Code
                      </span>
                      <span className="font-mono font-extrabold text-sm tracking-widest text-[#1B4332] bg-[#D8F3DC] px-2.5 py-0.5 rounded-md tabular-nums">
                        {listing.pickupCode}
                      </span>
                    </div>
                  )}
                </div>

                <Link href={`/pickup/${listing.id}`} className="block">
                  <Button
                    variant={
                      listing.status === "Picked Up" ? "secondary" : "primary"
                    }
                    fullWidth
                  >
                    {listing.status === "Picked Up"
                      ? "View Pickup Confirmation"
                      : "Coordinate Pickup"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
