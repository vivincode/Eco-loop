"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Compass,
  HandHeart,
  MapPin,
  PlusCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ListingCard } from "@/components/marketplace/ListingCard";
import {
  LISTING_CATEGORIES,
  RADIUS_OPTIONS,
} from "@/components/marketplace/constants";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { ListingCategory, ListingStatus } from "@/types/ecoloop";

type CategoryFilter = "All" | ListingCategory;
type StatusFilter = "All" | Extract<ListingStatus, "Available" | "Claimed">;

export default function ExploreMarketplacePage() {
  const { state } = useEcoLoop();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("All");
  const [maxRadiusKm, setMaxRadiusKm] = useState<number>(3);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return state.listings.filter((item) => {
      if (item.distanceKm > maxRadiusKm) return false;
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }
      if (statusFilter !== "All" && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.ownerName,
          item.ownerNeighborhood,
          item.category,
          ...item.tags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [state.listings, maxRadiusKm, selectedCategory, statusFilter, searchQuery]);

  const availableCount = useMemo(
    () =>
      filteredListings.filter((item) => item.status === "Available").length,
    [filteredListings]
  );

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setMaxRadiusKm(5);
    setStatusFilter("All");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow={`Hyperlocal Reuse • ${state.user.neighborhood}`}
          title="Explore Nearby"
          subtitle="Browse clean packaging, jars, compost, books, and maker supplies shared by neighbors within walking distance."
          actions={
            <>
              <Link href="/in-need">
                <Button variant="outline" size="md">
                  <HandHeart className="h-4 w-4 text-[#40916C]" />
                  In Need Board
                </Button>
              </Link>
              <Link href="/marketplace/create">
                <Button variant="primary" size="md">
                  <PlusCircle className="h-4 w-4" />
                  Share Item
                </Button>
              </Link>
            </>
          }
        />

        {/* Search & Filter Controls */}
        <Card padding="md" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search input */}
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6B63]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search boxes, mason jars, compost, textbooks..."
                aria-label="Search nearby listings"
                className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/70 pl-10 pr-4 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/70 focus:border-[#40916C] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Radius selector */}
            <div className="md:col-span-3 flex items-center gap-2">
              <label
                htmlFor="radius-select"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6B63] shrink-0"
              >
                <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                Radius:
              </label>
              <select
                id="radius-select"
                value={maxRadiusKm}
                onChange={(e) => setMaxRadiusKm(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/70 px-3 py-2 text-sm font-semibold text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
              >
                {RADIUS_OPTIONS.map((km) => (
                  <option key={km} value={km}>
                    Within {km} km
                  </option>
                ))}
              </select>
            </div>

            {/* Status filter */}
            <div className="md:col-span-3 flex items-center gap-1 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-1">
              {(["All", "Available", "Claimed"] as const).map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#1B4332] text-white shadow-xs"
                        : "text-[#5C6B63] hover:text-[#1C2420]"
                    }`}
                  >
                    {status}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6B63] shrink-0 pr-1">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#40916C]" />
              Category:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === "All"
                  ? "bg-[#1B4332] text-white border-[#1B4332]"
                  : "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
              }`}
            >
              All Categories
            </button>
            {LISTING_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1B4332] text-white border-[#1B4332]"
                      : "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Results Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6B63]">
          <p>
            Showing{" "}
            <span className="font-bold text-[#1C2420] tabular-nums">
              {filteredListings.length}
            </span>{" "}
            {filteredListings.length === 1 ? "listing" : "listings"} within{" "}
            <span className="font-semibold text-[#1C2420]">
              {maxRadiusKm} km
            </span>{" "}
            ({availableCount} available now)
          </p>

          {(searchQuery ||
            selectedCategory !== "All" ||
            statusFilter !== "All" ||
            maxRadiusKm < 3) && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 font-semibold text-[#1B4332] hover:text-[#40916C] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset filters
            </button>
          )}
        </div>

        {/* Listings Grid */}
        {filteredListings.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" />}
            title="No nearby listings match those filters"
            description="Try widening your walking radius to 5 km or clearing the category filter to discover more neighborhood items."
            action={
              <Button variant="secondary" onClick={resetFilters}>
                <RotateCcw className="h-4 w-4" />
                Reset All Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredListings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isOwner={listing.ownerId === state.user.id}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
