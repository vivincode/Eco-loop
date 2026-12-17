"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  HandHeart,
  Leaf,
  MapPin,
  Recycle,
  Share2,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  BinCategoryBadge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  ReusePotentialBadge,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";

export default function ScanReusePage() {
  const router = useRouter();
  const { state, activeScan, startListingFromScan } = useEcoLoop();

  const matchedRequests = useMemo(() => {
    if (!activeScan) return [];
    const scanText = `${activeScan.itemName} ${activeScan.material} ${activeScan.suggestedTitle} ${activeScan.suggestedCategory}`.toLowerCase();

    return state.inNeedRequests.filter((req) => {
      const categoryMatch = req.category === activeScan.suggestedCategory;
      const keywordMatch = req.keywords.some((kw) =>
        scanText.includes(kw.toLowerCase())
      );
      return categoryMatch || keywordMatch;
    });
  }, [activeScan, state.inNeedRequests]);

  if (!activeScan) {
    return (
      <AppShell>
        <EmptyState
          icon={<Camera className="h-6 w-6" />}
          title="Scan an item to see reuse comparisons"
          description="Run a simulated AI scan first to compare recycling vs. hyperlocal reuse impact and discover matching neighborhood requests."
          action={
            <Link href="/scan">
              <Button variant="primary" size="md">
                <Camera className="h-4 w-4" />
                Open AI Snap & Sort
              </Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const recycleCo2 = Number((activeScan.co2SavedKg * 0.4).toFixed(2));
  const reuseCo2 = activeScan.co2SavedKg;
  const recycleKarma = 15;
  const reuseKarma = activeScan.suggestedKarma;

  const handleListForReuse = () => {
    startListingFromScan(activeScan.id);
    router.push("/marketplace/create");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/scan/result"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Scan Results
          </Link>
          <Badge variant="neutral">Simulated AI Impact Estimate</Badge>
        </div>

        <PageHeader
          eyebrow="Step 3 · Reuse vs. Recycling Impact"
          title={`Hyperlocal Reuse for ${activeScan.itemName}`}
          subtitle="Direct neighbor-to-neighbor reuse preserves embodied manufacturing energy and earns higher Eco-Karma."
          actions={
            <Button variant="primary" size="lg" onClick={handleListForReuse}>
              <Share2 className="h-4 w-4" />
              List for Reuse (Scan-to-Share)
            </Button>
          }
        />

        {/* Item Snapshot Strip */}
        <Card padding="sm" className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={activeScan.imageUrl}
              alt={activeScan.itemName}
              className="h-14 w-14 shrink-0 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] object-contain p-1.5"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold text-[#1C2420] truncate">
                {activeScan.suggestedTitle}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <BinCategoryBadge category={activeScan.category} />
                <ReusePotentialBadge potential={activeScan.reusePotential} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-[#5C6B63]">
            <span>Category: {activeScan.suggestedCategory}</span>
            <span>·</span>
            <span className="text-[#1B4332] font-bold">
              Suggested +{reuseKarma} Karma
            </span>
          </div>
        </Card>

        {/* Side-by-Side Comparison: Proper Recycling vs Hyperlocal Reuse */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Proper Recycling */}
          <Card padding="md" className="space-y-4 bg-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 border border-sky-200 text-sky-800">
                  <Recycle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1C2420]">
                    Proper Recycling
                  </h2>
                  <p className="text-xs text-[#5C6B63]">
                    Clean municipal material recovery
                  </p>
                </div>
              </div>
              <Badge variant="blue">Baseline Path</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3">
                <p className="text-[11px] font-semibold text-[#5C6B63]">
                  CO2e Avoided
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-[#1C2420] tabular-nums">
                  {recycleCo2} kg
                </p>
              </div>
              <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3">
                <p className="text-[11px] font-semibold text-[#5C6B63]">
                  Eco-Karma Earned
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-[#1C2420] tabular-nums">
                  +{recycleKarma} pts
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-[#5C6B63]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  Requires collection transport, sorting, pulping/melting, and
                  re-manufacturing energy.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  Best fallback when the item is damaged, soiled, or hazardous.
                </span>
              </li>
            </ul>
          </Card>

          {/* Hyperlocal Reuse */}
          <Card
            padding="md"
            className="space-y-4 border-[#1B4332] bg-gradient-to-br from-[#D8F3DC]/45 via-white to-white shadow-[0_14px_34px_-20px_rgba(27,67,50,0.35)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1B4332]">
                    Hyperlocal Reuse
                  </h2>
                  <p className="text-xs text-[#5C6B63]">
                    Direct neighbor or NGO handoff (&lt; {state.user.radiusKm}{" "}
                    km)
                  </p>
                </div>
              </div>
              <Badge variant="forest">Recommended</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#D8F3DC]/65 border border-[#40916C]/30 p-3">
                <p className="text-[11px] font-semibold text-[#1B4332]">
                  CO2e Avoided
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-[#1B4332] tabular-nums">
                  {reuseCo2} kg
                </p>
              </div>
              <div className="rounded-xl bg-[#D8F3DC]/65 border border-[#40916C]/30 p-3">
                <p className="text-[11px] font-semibold text-[#1B4332]">
                  Eco-Karma Earned
                </p>
                <p className="mt-0.5 text-xl font-extrabold text-[#1B4332] tabular-nums">
                  +{reuseKarma} pts
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-[#1C2420]">
              <li className="flex items-start gap-2">
                <Zap className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                <span>
                  Preserves <strong>2.5×–3× more embodied energy</strong> by
                  skipping industrial reprocessing.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Leaf className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                <span>
                  Displaces a brand-new purchase for a neighbor, school, or
                  small business.
                </span>
              </li>
            </ul>
          </Card>
        </div>

        {/* Reuse Ideas & Auto-Matched In-Need Requests */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Reuse Ideas */}
          <Card padding="md" className="lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                Recommended Reuse Ideas
              </h2>
              <p className="text-xs text-[#5C6B63]">
                Curated second-life uses for {activeScan.itemName}
              </p>
            </div>

            <ul className="space-y-2.5">
              {activeScan.reuseIdeas.map((idea, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/75 p-3.5 text-sm text-[#1C2420]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#D8F3DC] text-[#1B4332] text-xs font-bold">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{idea}</span>
                </li>
              ))}
            </ul>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleListForReuse}
            >
              <Share2 className="h-4 w-4" />
              List for Reuse (Scan-to-Share)
            </Button>
          </Card>

          {/* Auto-Matched In-Need Community Requests */}
          <Card padding="md" className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                  Auto-Matched In-Need Requests
                </h2>
                <p className="text-xs text-[#5C6B63]">
                  Local NGOs, schools, and gardens actively looking for this
                  item
                </p>
              </div>
              <Link
                href="/in-need"
                className="text-xs font-semibold text-[#1B4332] hover:underline"
              >
                All Requests →
              </Link>
            </div>

            {matchedRequests.length === 0 ? (
              <EmptyState
                icon={<HandHeart className="h-5 w-5" />}
                title="No direct NGO match right now"
                description="Neighbors can still claim this item on Explore Nearby! Publish it with Scan-to-Share."
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleListForReuse}
                  >
                    List on Explore Nearby
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {matchedRequests.map((req) => {
                  const pct = Math.min(
                    100,
                    Math.round((req.quantityFulfilled / req.quantityNeeded) * 100)
                  );
                  return (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2]/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="mint">{req.orgType}</Badge>
                            <Badge
                              variant={
                                req.urgency === "Urgent" ? "rose" : "amber"
                              }
                            >
                              {req.urgency}
                            </Badge>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-[#1C2420]">
                            {req.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#40916C]">
                            {req.orgName}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C6B63]">
                          <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                          {req.distanceKm} km
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                        {req.description}
                      </p>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[#5C6B63]">
                            Community Progress
                          </span>
                          <span className="text-[#1B4332] tabular-nums">
                            {req.quantityFulfilled} / {req.quantityNeeded}{" "}
                            fulfilled
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white border border-[#E5E8E2] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#40916C]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleListForReuse}
                        >
                          List & Match This Item
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                        <Link
                          href="/in-need"
                          className="text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332]"
                        >
                          Open In Need Board
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
