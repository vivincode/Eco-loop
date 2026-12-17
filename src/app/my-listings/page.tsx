"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  Package,
  PlusCircle,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { formatRelativeDate } from "@/components/marketplace/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListingStatusBadge,
  PageHeader,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { ListingStatus } from "@/types/ecoloop";

type StatusTab = "All" | ListingStatus;

const STATUS_TABS: StatusTab[] = ["All", "Available", "Claimed", "Picked Up"];

export default function MyListingsPage() {
  const { state, simulateNeighborClaim } = useEcoLoop();
  const [activeTab, setActiveTab] = useState<StatusTab>("All");

  const myListings = useMemo(
    () => state.listings.filter((item) => item.ownerId === state.user.id),
    [state.listings, state.user.id]
  );

  const counts = useMemo(
    () => ({
      All: myListings.length,
      Available: myListings.filter((l) => l.status === "Available").length,
      Claimed: myListings.filter((l) => l.status === "Claimed").length,
      "Picked Up": myListings.filter((l) => l.status === "Picked Up").length,
    }),
    [myListings]
  );

  const filteredListings = useMemo(() => {
    if (activeTab === "All") return myListings;
    return myListings.filter((item) => item.status === activeTab);
  }, [myListings, activeTab]);

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="My Reuse Activity"
          title="My Listings"
          subtitle="Track items you've shared with neighbors, simulate live claims for the Expo Demo, and coordinate handoffs."
          actions={
            <>
              <Link href="/scan">
                <Button variant="outline">Scan-to-Share</Button>
              </Link>
              <Link href="/marketplace/create">
                <Button variant="primary">
                  <PlusCircle className="h-4 w-4" />
                  New Listing
                </Button>
              </Link>
            </>
          }
        />

        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E8E2] pb-3">
          {STATUS_TABS.map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1B4332] text-white border-[#1B4332] shadow-xs"
                    : "bg-white text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? "bg-[#D8F3DC] text-[#1B4332]"
                      : "bg-[#F7F7F2] text-[#5C6B63]"
                  }`}
                >
                  {counts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Listings */}
        {filteredListings.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title={
              myListings.length === 0
                ? "You haven't shared any items yet"
                : `No ${activeTab.toLowerCase()} listings right now`
            }
            description={
              myListings.length === 0
                ? "Scan a cardboard box or glass jar with Snap & Sort, or create a listing directly to earn Eco-Karma."
                : "Switch status tabs above or publish a new reuse item."
            }
            action={
              <Link href="/marketplace/create">
                <Button variant="primary">
                  <PlusCircle className="h-4 w-4" />
                  Create a Listing
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {filteredListings.map((listing) => (
              <Card key={listing.id} padding="md" className="overflow-hidden">
                <div className="flex flex-col md:flex-row gap-5 items-stretch">
                  {/* Thumbnail */}
                  <Link
                    href={`/marketplace/${listing.id}`}
                    className="w-full md:w-44 aspect-[16/10] md:aspect-square shrink-0 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] overflow-hidden flex items-center justify-center p-3 hover:border-[#40916C]/50 transition-colors"
                  >
                    <img
                      src={listing.imageUrl}
                      alt={listing.title}
                      className="h-full w-full object-contain"
                    />
                  </Link>

                  {/* Middle Info */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ListingStatusBadge status={listing.status} />
                        <Badge variant="neutral">{listing.category}</Badge>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC] px-2.5 py-0.5 text-xs font-bold text-[#1B4332] tabular-nums">
                          <Sparkles className="h-3 w-3 text-[#40916C]" />+
                          {listing.ecoKarmaValue} Karma
                        </span>
                        <span className="text-xs text-[#5C6B63]">
                          • {formatRelativeDate(listing.createdAt)}
                        </span>
                      </div>

                      <Link
                        href={`/marketplace/${listing.id}`}
                        className="block group"
                      >
                        <h2 className="text-lg font-bold text-[#1C2420] group-hover:text-[#1B4332] transition-colors">
                          {listing.title}
                        </h2>
                      </Link>

                      <p className="text-xs sm:text-sm text-[#5C6B63] line-clamp-2">
                        {listing.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#5C6B63]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                        {listing.pickupLandmark}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#40916C]" />
                        {listing.pickupSlot || listing.pickupWindow}
                      </span>
                    </div>
                  </div>

                  {/* Right Action Column */}
                  <div className="md:w-72 shrink-0 flex flex-col justify-center gap-3 md:border-l md:border-[#E5E8E2] md:pl-5 pt-3 md:pt-0 border-t md:border-t-0 border-[#E5E8E2]">
                    {listing.status === "Available" && (
                      <div className="space-y-2.5">
                        <div className="rounded-xl bg-[#D8F3DC]/55 border border-[#40916C]/30 px-3 py-2">
                          <p className="text-[11px] font-semibold text-[#1B4332]">
                            Expo Demo: Simulate Maya claiming this item
                          </p>
                        </div>
                        <Button
                          variant="primary"
                          size="md"
                          fullWidth
                          onClick={() => simulateNeighborClaim(listing.id)}
                        >
                          <UserCheck className="h-4 w-4" />
                          Simulate Neighbor Claim
                        </Button>
                        <Link
                          href={`/marketplace/${listing.id}`}
                          className="block"
                        >
                          <Button variant="outline" size="sm" fullWidth>
                            View Listing Details
                          </Button>
                        </Link>
                      </div>
                    )}

                    {listing.status === "Claimed" && (
                      <div className="space-y-3">
                        <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-amber-900">
                              Claimed by
                            </span>
                            <span className="font-bold text-[#1C2420] truncate">
                              {listing.claimedByName || "Neighbor"}
                            </span>
                          </div>
                          {listing.pickupCode && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-900">
                                <KeyRound className="h-3.5 w-3.5" />
                                Pickup Code
                              </span>
                              <span className="font-mono font-extrabold text-sm tracking-widest text-[#1B4332] bg-white border border-amber-200 px-2 py-0.5 rounded-md tabular-nums">
                                {listing.pickupCode}
                              </span>
                            </div>
                          )}
                        </div>

                        <Link
                          href={`/pickup/${listing.id}`}
                          className="block"
                        >
                          <Button variant="primary" size="md" fullWidth>
                            Coordinate Pickup
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    )}

                    {listing.status === "Picked Up" && (
                      <div className="space-y-2.5">
                        <div className="rounded-xl bg-[#D8F3DC]/60 border border-[#40916C]/30 p-3 flex items-center gap-2.5 text-xs font-semibold text-[#1B4332]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            Handoff confirmed (+{listing.ecoKarmaValue} Karma)
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Link href={`/pickup/${listing.id}`}>
                            <Button variant="outline" size="sm" fullWidth>
                              Receipt
                            </Button>
                          </Link>
                          <Link href="/impact">
                            <Button variant="secondary" size="sm" fullWidth>
                              <BarChart3 className="h-3.5 w-3.5" />
                              Impact
                            </Button>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
