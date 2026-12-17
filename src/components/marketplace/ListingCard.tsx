import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Sparkles } from "lucide-react";
import { Badge, Card, ListingStatusBadge } from "@/components/ui/Primitives";
import { MarketplaceListing } from "@/types/ecoloop";

interface ListingCardProps {
  listing: MarketplaceListing;
  isOwner?: boolean;
  isPreview?: boolean;
}

export function ListingCard({
  listing,
  isOwner = false,
  isPreview = false,
}: ListingCardProps) {
  const inner = (
    <Card
      padding="none"
      hover={!isPreview}
      className="flex h-full flex-col overflow-hidden"
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/10] w-full bg-[#F7F7F2] border-b border-[#E5E8E2] overflow-hidden">
        <img
          src={listing.imageUrl || "/demo-items/cardboard-box.svg"}
          alt={listing.title}
          className="h-full w-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <ListingStatusBadge status={listing.status} />
          {isOwner && <Badge variant="forest">Your Listing</Badge>}
        </div>
        <div className="absolute top-3 right-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-xs border border-[#E5E8E2] px-2.5 py-1 text-xs font-semibold text-[#1C2420] shadow-xs tabular-nums">
            <MapPin className="h-3 w-3 text-[#40916C]" />
            {listing.distanceKm.toFixed(1)} km away
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-[#F7F7F2] border border-[#E5E8E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C6B63] truncate">
            {listing.category}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC] px-2.5 py-0.5 text-xs font-bold text-[#1B4332] shrink-0 tabular-nums">
            <Sparkles className="h-3 w-3 text-[#40916C]" />+{listing.ecoKarmaValue}{" "}
            Karma
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-bold text-[#1C2420] leading-snug line-clamp-2 group-hover:text-[#1B4332] transition-colors">
            {listing.title || "Untitled Reuse Item"}
          </h3>
          <p className="text-xs text-[#5C6B63] line-clamp-2 leading-relaxed">
            {listing.description || "Clean household item ready for neighborhood reuse."}
          </p>
        </div>

        <div className="mt-auto pt-3 border-t border-[#E5E8E2] flex items-center justify-between gap-2 text-xs text-[#5C6B63]">
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold text-[#1C2420] truncate">
              {listing.ownerNeighborhood}
            </p>
            <p className="flex items-center gap-1 truncate">
              <Clock className="h-3 w-3 shrink-0 text-[#40916C]" />
              <span className="truncate">{listing.pickupWindow}</span>
            </p>
          </div>

          {!isPreview && (
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] text-[#1B4332] group-hover:bg-[#1B4332] group-hover:text-white group-hover:border-[#1B4332] transition-colors">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          )}
        </div>
      </div>
    </Card>
  );

  if (isPreview) {
    return <div className="group">{inner}</div>;
  }

  return (
    <Link
      href={`/marketplace/${listing.id}`}
      className="group block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#40916C] rounded-2xl"
    >
      {inner}
    </Link>
  );
}
