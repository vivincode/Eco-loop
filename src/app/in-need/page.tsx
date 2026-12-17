"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  HandHeart,
  MapPin,
  PlusCircle,
  Sparkles,
  Sprout,
  Store,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  LISTING_CATEGORIES,
  ORG_TYPES,
} from "@/components/marketplace/constants";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";
import {
  InNeedOrgType,
  InNeedRequest,
  ListingCategory,
  MarketplaceListing,
  ScanResult,
} from "@/types/ecoloop";

type OrgFilter = "All" | InNeedOrgType;

function getOrgIcon(orgType: InNeedOrgType) {
  switch (orgType) {
    case "NGO":
      return <HandHeart className="h-3.5 w-3.5" />;
    case "School":
      return <GraduationCap className="h-3.5 w-3.5" />;
    case "Urban Garden":
      return <Sprout className="h-3.5 w-3.5" />;
    case "Small Business":
      return <Store className="h-3.5 w-3.5" />;
  }
}

function getUrgencyVariant(
  urgency: InNeedRequest["urgency"]
): "rose" | "amber" | "mint" {
  if (urgency === "Urgent") return "rose";
  if (urgency === "This Week") return "amber";
  return "mint";
}

function findMatchedListingForRequest(
  req: InNeedRequest,
  userListings: MarketplaceListing[]
): MarketplaceListing | null {
  const availableOwned = userListings.filter(
    (l) => l.status === "Available" && !req.pledgedListingIds.includes(l.id)
  );
  if (availableOwned.length === 0) return null;

  // Prefer exact category match first, then keyword overlap
  const byCategory = availableOwned.find((l) => l.category === req.category);
  if (byCategory) return byCategory;

  const keywords = req.keywords.map((k) => k.toLowerCase());
  const byKeyword = availableOwned.find((l) => {
    const text = `${l.title} ${l.description} ${l.tags.join(" ")}`.toLowerCase();
    return keywords.some((kw) => text.includes(kw));
  });
  return byKeyword ?? null;
}

function findMatchedScanForRequest(
  req: InNeedRequest,
  scans: ScanResult[]
): ScanResult | null {
  const eligible = scans.filter((s) => !s.listedForReuse);
  if (eligible.length === 0) return null;

  const byCategory = eligible.find((s) => s.suggestedCategory === req.category);
  if (byCategory) return byCategory;

  const keywords = req.keywords.map((k) => k.toLowerCase());
  const byKeyword = eligible.find((s) => {
    const text = `${s.itemName} ${s.suggestedTitle} ${s.material}`.toLowerCase();
    return keywords.some((kw) => text.includes(kw));
  });
  return byKeyword ?? null;
}

export default function InNeedBoardPage() {
  const {
    state,
    createListing,
    createInNeedRequest,
    pledgeListingToRequest,
  } = useEcoLoop();

  const [orgFilter, setOrgFilter] = useState<OrgFilter>("All");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Post a Request form state
  const [reqTitle, setReqTitle] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<InNeedOrgType>("NGO");
  const [category, setCategory] = useState<ListingCategory>("Packaging & Boxes");
  const [quantityNeeded, setQuantityNeeded] = useState<number>(10);
  const [urgency, setUrgency] = useState<InNeedRequest["urgency"]>("This Week");
  const [neighborhood, setNeighborhood] = useState(state.user.neighborhood);
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const userListings = useMemo(
    () => state.listings.filter((l) => l.ownerId === state.user.id),
    [state.listings, state.user.id]
  );

  const filteredRequests = useMemo(() => {
    if (orgFilter === "All") return state.inNeedRequests;
    return state.inNeedRequests.filter((r) => r.orgType === orgFilter);
  }, [state.inNeedRequests, orgFilter]);

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim() || !orgName.trim() || !description.trim()) {
      setFormError("Please fill in the request title, organization, and description.");
      return;
    }

    setFormError(null);
    createInNeedRequest({
      title: reqTitle.trim(),
      orgName: orgName.trim(),
      orgType,
      description: description.trim(),
      category,
      quantityNeeded: Math.max(1, Number(quantityNeeded) || 1),
      urgency,
      neighborhood: neighborhood.trim() || state.user.neighborhood,
    });

    setReqTitle("");
    setOrgName("");
    setDescription("");
    setQuantityNeeded(10);
    setDrawerOpen(false);
  };

  const handleQuickListAndMatch = (req: InNeedRequest, scan: ScanResult) => {
    const created = createListing({
      title: scan.suggestedTitle,
      description: `Material: ${scan.material}. Matched directly to ${req.orgName}.`,
      category: scan.suggestedCategory,
      condition: scan.suggestedCondition,
      quantity: "1 item",
      imageUrl: scan.imageUrl,
      pickupLandmark: `${state.user.neighborhood.split(",")[0]} Community Drop Spot`,
      pickupWindow: "Today, 5:00 PM – 7:00 PM",
      ecoKarmaValue: scan.suggestedKarma,
      fromScanId: scan.id,
      tags: ["In-Need Match", scan.category],
    });
    pledgeListingToRequest(req.id, created.id);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Community Needs & NGOs"
          title="In Need Board"
          subtitle="Verified local NGOs, schools, urban gardens, and small studios requesting clean packaging, jars, and compost."
          actions={
            <Button
              variant={drawerOpen ? "outline" : "primary"}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              {drawerOpen ? (
                <>
                  <X className="h-4 w-4" />
                  Close Request Form
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" />
                  Post a Request
                </>
              )}
            </Button>
          }
        />

        {/* Expandable Post a Request Form */}
        {drawerOpen && (
          <Card
            padding="md"
            className="border-[#40916C]/45 bg-white shadow-[0_12px_32px_-12px_rgba(27,67,50,0.18)]"
          >
            <form onSubmit={handleCreateRequest} className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E8E2]">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#1C2420]">
                      Post a Community Resource Request
                    </h2>
                    <p className="text-xs text-[#5C6B63]">
                      Neighbors with matching scanned items will be prompted to pledge.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close request drawer"
                  className="rounded-lg p-1.5 text-[#5C6B63] hover:bg-[#F7F7F2] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="need-title"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    What do you need? *
                  </label>
                  <input
                    id="need-title"
                    type="text"
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    placeholder="e.g., 12 Medium Cardboard Boxes for Art Supply Drive"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="need-org"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Organization / Group Name *
                  </label>
                  <input
                    id="need-org"
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g., Greenwood Youth Art Collective"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="need-org-type"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Org Type
                  </label>
                  <select
                    id="need-org-type"
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value as InNeedOrgType)}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  >
                    {ORG_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="need-category"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Category
                  </label>
                  <select
                    id="need-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ListingCategory)
                    }
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  >
                    {LISTING_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="need-qty"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Quantity Needed
                  </label>
                  <input
                    id="need-qty"
                    type="number"
                    min={1}
                    max={500}
                    value={quantityNeeded}
                    onChange={(e) => setQuantityNeeded(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] tabular-nums focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="need-urgency"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Urgency
                  </label>
                  <select
                    id="need-urgency"
                    value={urgency}
                    onChange={(e) =>
                      setUrgency(e.target.value as InNeedRequest["urgency"])
                    }
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="This Week">This Week</option>
                    <option value="Ongoing">Ongoing</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="need-desc"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Why is it needed? *
                  </label>
                  <input
                    id="need-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Briefly describe how donated items will be reused..."
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="need-neighborhood"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Drop-off Area
                  </label>
                  <input
                    id="need-neighborhood"
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs font-semibold text-rose-600">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDrawerOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Publish Request
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Org Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(["All", ...ORG_TYPES] as const).map((type) => {
            const active = orgFilter === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setOrgFilter(type)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1B4332] text-white border-[#1B4332]"
                    : "bg-white text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
                }`}
              >
                {type !== "All" && getOrgIcon(type)}
                <span>{type === "All" ? "All Organizations" : type}</span>
              </button>
            );
          })}
        </div>

        {/* Request Cards Grid */}
        {filteredRequests.length === 0 ? (
          <EmptyState
            icon={<HandHeart className="h-6 w-6" />}
            title="No active requests for this organization type"
            description="Switch to All Organizations or post a new community request above."
            action={
              <Button variant="secondary" onClick={() => setOrgFilter("All")}>
                Show All Requests
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredRequests.map((req) => {
              const progressPct = Math.min(
                100,
                Math.round((req.quantityFulfilled / req.quantityNeeded) * 100)
              );
              const matchedListing = findMatchedListingForRequest(
                req,
                userListings
              );
              const matchedScan = !matchedListing
                ? findMatchedScanForRequest(req, state.scans)
                : null;
              const alreadyPledged = req.pledgedListingIds.length > 0;
              const isFulfilled = req.quantityFulfilled >= req.quantityNeeded;

              return (
                <Card
                  key={req.id}
                  padding="md"
                  className="flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Top badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="forest">
                          {getOrgIcon(req.orgType)}
                          <span>{req.orgType}</span>
                        </Badge>
                        <Badge variant={getUrgencyVariant(req.urgency)}>
                          {req.urgency}
                        </Badge>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6B63] tabular-nums">
                        <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                        {req.distanceKm.toFixed(1)} km away
                      </span>
                    </div>

                    {/* Title & Org */}
                    <div className="space-y-1">
                      <h2 className="text-base sm:text-lg font-bold text-[#1C2420] leading-snug">
                        {req.title}
                      </h2>
                      <p className="text-xs font-semibold text-[#40916C]">
                        {req.orgName} • {req.neighborhood}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                      {req.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">{req.category}</Badge>
                      {alreadyPledged && (
                        <Badge variant="mint">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pledged by You
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Progress & Simulated Matching */}
                  <div className="space-y-3 pt-3 border-t border-[#E5E8E2]">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#5C6B63]">
                          Fulfillment Progress
                        </span>
                        <span className="font-bold text-[#1C2420] tabular-nums">
                          {req.quantityFulfilled} / {req.quantityNeeded} units (
                          {progressPct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#F7F7F2] border border-[#E5E8E2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#40916C] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Simulated Smart Item Matching */}
                    {matchedListing && !isFulfilled ? (
                      <div className="rounded-xl bg-[#D8F3DC]/60 border border-[#40916C]/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#1B4332]">
                            <Sparkles className="h-3 w-3" />
                            Smart Listing Match Found
                          </p>
                          <p className="text-xs font-semibold text-[#1C2420] truncate mt-0.5">
                            Your listing: &ldquo;{matchedListing.title}&rdquo;
                          </p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          className="shrink-0"
                          onClick={() =>
                            pledgeListingToRequest(req.id, matchedListing.id)
                          }
                        >
                          Match &amp; Pledge (+35 Karma)
                        </Button>
                      </div>
                    ) : matchedScan && !isFulfilled ? (
                      <div className="rounded-xl bg-[#D8F3DC]/60 border border-[#40916C]/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#1B4332]">
                            <Sparkles className="h-3 w-3" />
                            Recent Scan Match
                          </p>
                          <p className="text-xs font-semibold text-[#1C2420] truncate mt-0.5">
                            From scan: &ldquo;{matchedScan.itemName}&rdquo;
                          </p>
                        </div>
                        <Button
                          variant="primary"
                          size="sm"
                          className="shrink-0"
                          onClick={() =>
                            handleQuickListAndMatch(req, matchedScan)
                          }
                        >
                          Match &amp; Pledge (+35 Karma)
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5C6B63]">
                        <span>
                          {alreadyPledged
                            ? "Thank you for supporting this local initiative!"
                            : "Have matching clean items at home?"}
                        </span>
                        <Link
                          href="/marketplace/create"
                          className="font-semibold text-[#1B4332] hover:text-[#40916C] shrink-0"
                        >
                          List an item →
                        </Link>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
