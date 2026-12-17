"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  Leaf,
  Lightbulb,
  Recycle,
  Share2,
  Sparkles,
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

export default function ScanResultPage() {
  const router = useRouter();
  const { activeScan, logSortAction, startListingFromScan } = useEcoLoop();
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  if (!activeScan) {
    return (
      <AppShell>
        <EmptyState
          icon={<Camera className="h-6 w-6" />}
          title="No active scan result yet"
          description="Scan a household item or pick a Quick-Pick demo sample (like the Cardboard Delivery Box) to inspect simulated AI classification and reuse guidance."
          action={
            <Link href="/scan">
              <Button variant="primary" size="md">
                <Camera className="h-4 w-4" />
                Go to AI Snap & Sort
              </Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const togglePrepStep = (index: number) => {
    setCheckedSteps((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const handleListForReuse = () => {
    startListingFromScan(activeScan.id);
    router.push("/marketplace/create");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/scan"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Scan Another Item
          </Link>
          <Badge variant="amber">
            <Cpu className="h-3 w-3" />
            Simulated AI Prediction
          </Badge>
        </div>

        <PageHeader
          eyebrow="Step 2 · Classification & Prep Guidance"
          title={activeScan.itemName}
          subtitle={activeScan.binLabel}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant={activeScan.sortLogged ? "secondary" : "outline"}
                size="md"
                disabled={Boolean(activeScan.sortLogged)}
                onClick={() => logSortAction(activeScan.id)}
              >
                {activeScan.sortLogged ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#1B4332]" />
                    Clean Sort Logged (+15 Karma)
                  </>
                ) : (
                  <>
                    <Recycle className="h-4 w-4" />
                    Log Clean Sort (+15 Eco-Karma)
                  </>
                )}
              </Button>

              <Link href="/scan/reuse">
                <Button variant="secondary" size="md">
                  View Reuse Recommendations
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          }
        />

        {/* Highlighted Fresh Mint Scan-to-Share Banner */}
        <div className="rounded-2xl border border-[#40916C]/40 bg-[#D8F3DC] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm sm:text-base font-bold text-[#1B4332]">
                  {activeScan.reusePotential === "Low"
                    ? "Check safe recovery & drop-off options"
                    : `High-impact reuse match: Earn +${activeScan.suggestedKarma} Eco-Karma`}
                </p>
                <Badge variant="forest">
                  {activeScan.co2SavedKg} kg CO2e saved
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-[#1B4332]/85 leading-relaxed">
                {activeScan.reusePotential === "Low"
                  ? "This item requires safe disposal rather than household reuse. Log your clean sort or inspect details."
                  : "Skip pulping or landfill—pre-fill a neighbor listing in one click with Scan-to-Share."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="primary"
              size="lg"
              onClick={handleListForReuse}
            >
              <Share2 className="h-4 w-4" />
              List for Reuse (Scan-to-Share)
            </Button>
          </div>
        </div>

        {/* Main Result Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Photo + Material + Confidence */}
          <Card padding="md" className="lg:col-span-5 space-y-5">
            <div className="relative aspect-[4/3] w-full rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2] flex items-center justify-center p-5 overflow-hidden">
              <img
                src={activeScan.imageUrl}
                alt={activeScan.itemName}
                className="max-h-full max-w-full object-contain rounded-xl"
              />
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#E5E8E2] px-2.5 py-1 text-[11px] font-bold text-[#1C2420] shadow-xs">
                <Cpu className="h-3 w-3 text-[#40916C]" />
                Simulated AI Prediction
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <BinCategoryBadge category={activeScan.category} />
              <ReusePotentialBadge potential={activeScan.reusePotential} />
            </div>

            <div className="space-y-3 rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2] p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                  Detected Material (Simulated)
                </p>
                <p className="text-sm font-bold text-[#1C2420] mt-0.5">
                  {activeScan.material}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-[#5C6B63]">
                    Simulated Confidence Score
                  </span>
                  <span className="text-[#1B4332] font-bold tabular-nums">
                    {activeScan.confidence}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={activeScan.confidence}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Simulated AI prediction confidence"
                  className="h-2.5 w-full rounded-full bg-white border border-[#E5E8E2] overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#40916C] to-[#1B4332] transition-all duration-500"
                    style={{ width: `${activeScan.confidence}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white border border-[#E5E8E2] p-2.5">
                  <p className="text-[11px] text-[#5C6B63]">Est. Weight</p>
                  <p className="text-sm font-bold text-[#1C2420] tabular-nums">
                    {activeScan.weightKg} kg
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-[#E5E8E2] p-2.5">
                  <p className="text-[11px] text-[#5C6B63]">CO2e Avoided</p>
                  <p className="text-sm font-bold text-[#1B4332] tabular-nums">
                    {activeScan.co2SavedKg} kg
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Right: 3-Step Preparation Checklist + Disposal Tip + Next Actions */}
          <div className="lg:col-span-7 space-y-5">
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                    3-Step Clean Preparation Checklist
                  </h2>
                  <p className="text-xs text-[#5C6B63]">
                    Follow these steps before placing in{" "}
                    <strong className="text-[#1C2420]">
                      {activeScan.category}
                    </strong>{" "}
                    or sharing with a neighbor.
                  </p>
                </div>
                <Badge variant="mint">Zero Contamination</Badge>
              </div>

              <div className="space-y-2.5">
                {activeScan.prepSteps.map((stepText, idx) => {
                  const checked = Boolean(checkedSteps[idx]);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => togglePrepStep(idx)}
                      className={`w-full text-left flex items-start gap-3 rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        checked
                          ? "bg-[#D8F3DC]/45 border-[#40916C]/40"
                          : "bg-[#F7F7F2]/70 border-[#E5E8E2] hover:border-[#40916C]/45"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold mt-0.5 transition-colors ${
                          checked
                            ? "bg-[#1B4332] text-white"
                            : "bg-white text-[#1B4332] border border-[#40916C]/40"
                        }`}
                      >
                        {checked ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-sm leading-relaxed ${
                          checked
                            ? "text-[#1B4332] line-through opacity-80"
                            : "text-[#1C2420]"
                        }`}
                      >
                        {stepText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Disposal & Circularity Tip */}
            <Card padding="md" className="bg-[#F7F7F2] border-[#E5E8E2] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-[#1B4332]">
                <Lightbulb className="h-4 w-4 text-[#40916C]" />
                Circularity & Disposal Tip
              </div>
              <p className="text-sm text-[#1C2420] leading-relaxed">
                {activeScan.disposalTip}
              </p>
            </Card>

            {/* Bottom Action Bar */}
            <Card padding="md" className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#5C6B63]">
                <Leaf className="h-4 w-4 text-[#40916C] shrink-0" />
                <span>
                  Compare recycling vs. reuse impact or match with local NGOs.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link href="/scan/reuse">
                  <Button variant="outline" size="md">
                    View Reuse Recommendations
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleListForReuse}
                >
                  List for Reuse
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
