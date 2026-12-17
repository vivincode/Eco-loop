"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  HandHeart,
  Leaf,
  MapPin,
  Package,
  Recycle,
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
  StatCard,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";

export default function DashboardPage() {
  const router = useRouter();
  const {
    state,
    totalKarma,
    availableKarma,
    totalCo2SavedKg,
    totalWeightDivertedKg,
    activeScan,
    demoChecklist,
    setActiveScanId,
  } = useEcoLoop();

  const firstName = state.user.name.split(" ")[0] || state.user.name;

  const demoSteps = [
    {
      number: 1,
      title: "1. Scan Cardboard Box",
      description: "Pick the Expo Demo sample or upload an item photo.",
      done: demoChecklist.scannedCardboard,
      href: "/scan",
      cta: "Start: Scan Cardboard Box",
    },
    {
      number: 2,
      title: "2. List for Reuse",
      description: "Use Scan-to-Share to publish your scanned item nearby.",
      done: demoChecklist.publishedFromScan,
      href: activeScan ? "/scan/result" : "/scan",
      cta: activeScan ? "Continue: List for Reuse" : "Scan Item First",
    },
    {
      number: 3,
      title: "3. Simulate Neighbor Claim",
      description: "Trigger Maya Lin's instant pickup claim in My Listings.",
      done: demoChecklist.neighborClaimed,
      href: "/my-listings",
      cta: "Next: Simulate Neighbor Claim",
    },
    {
      number: 4,
      title: "4. Confirm Pickup",
      description: "Complete handoff to earn Eco-Karma & CO2 impact.",
      done: demoChecklist.pickupConfirmed,
      href: "/my-listings",
      cta: "Finish: Confirm Pickup",
    },
  ];

  const completedSteps = demoSteps.filter((s) => s.done).length;
  const nextIncompleteStep = demoSteps.find((s) => !s.done);

  const nearbyAvailable = state.listings
    .filter((l) => l.status === "Available")
    .slice(0, 3);

  const recentScans = state.scans.slice(0, 4);

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow={`${state.user.neighborhood} · ${state.user.radiusKm} km radius`}
          title={`Welcome back, ${firstName}`}
          subtitle="Sort household waste cleanly with simulated AI or pass intact items to neighbors and local schools."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/marketplace">
                <Button variant="outline" size="md">
                  <Compass className="h-4 w-4" />
                  Explore Nearby
                </Button>
              </Link>
              <Link href="/scan">
                <Button variant="primary" size="md">
                  <Camera className="h-4 w-4" />
                  Snap & Sort
                </Button>
              </Link>
            </div>
          }
        />

        {/* Expo 2-Minute Demo Guide Card */}
        <Card
          padding="md"
          className="border-[#40916C]/35 bg-gradient-to-br from-white via-white to-[#D8F3DC]/35"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5E8E2]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="forest">
                  <Award className="h-3.5 w-3.5" />
                  Expo 2-Minute Demo Guide
                </Badge>
                <span className="text-xs font-bold text-[#1B4332] tabular-nums">
                  {completedSteps} of 4 completed
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#1C2420]">
                {nextIncompleteStep
                  ? "Experience the complete circular reuse loop"
                  : "Full EcoLoop demo completed!"}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                {nextIncompleteStep
                  ? `Next up: ${nextIncompleteStep.title} — ${nextIncompleteStep.description}`
                  : "You completed Scan → List → Neighbor Claim → Confirm Pickup. Explore your updated impact & rewards."}
              </p>
            </div>

            <div className="shrink-0">
              {nextIncompleteStep ? (
                <Link href={nextIncompleteStep.href}>
                  <Button variant="primary" size="md">
                    {nextIncompleteStep.cta}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <Link href="/impact">
                  <Button variant="secondary" size="md">
                    View Updated Impact
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {demoSteps.map((step) => {
              const isNext = nextIncompleteStep?.number === step.number;
              return (
                <Link
                  key={step.number}
                  href={step.href}
                  className={`rounded-xl border p-3.5 transition-all ${
                    step.done
                      ? "bg-[#D8F3DC]/60 border-[#40916C]/40"
                      : isNext
                      ? "bg-white border-[#1B4332] shadow-xs"
                      : "bg-[#F7F7F2] border-[#E5E8E2] hover:border-[#40916C]/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                        step.done
                          ? "bg-[#1B4332] text-white"
                          : isNext
                          ? "bg-[#D8F3DC] text-[#1B4332] border border-[#40916C]"
                          : "bg-white text-[#5C6B63] border border-[#E5E8E2]"
                      }`}
                    >
                      {step.done ? <Check className="h-3 w-3" /> : step.number}
                    </span>
                    {step.done ? (
                      <span className="text-[11px] font-bold text-[#1B4332]">
                        Done
                      </span>
                    ) : isNext ? (
                      <span className="text-[11px] font-bold text-[#40916C]">
                        Next Step
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs font-bold text-[#1C2420]">
                    {step.title}
                  </p>
                  <p className="mt-1 text-[11px] text-[#5C6B63] leading-snug">
                    {step.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </Card>

        {/* 3 Impact StatCards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Eco-Karma Points"
            value={totalKarma}
            hint={`${availableKarma} available to redeem`}
            icon={<Sparkles className="h-5 w-5" />}
            accent="forest"
          />
          <StatCard
            label="CO2 Avoided"
            value={`${totalCo2SavedKg} kg`}
            hint="Cumulative sorting & reuse savings"
            icon={<Leaf className="h-5 w-5" />}
            accent="mint"
          />
          <StatCard
            label="Waste Diverted"
            value={`${totalWeightDivertedKg} kg`}
            hint="Kept out of local landfill stream"
            icon={<Recycle className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        {/* 3 Quick-Action Hero Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/scan" className="group block">
            <Card
              hover
              padding="md"
              className="h-full bg-[#1B4332] text-white border-[#1B4332]"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-[#D8F3DC]">
                  <Camera className="h-5 w-5" />
                </div>
                <Badge variant="mint">Simulated AI</Badge>
              </div>
              <h3 className="text-lg font-bold tracking-[-0.015em]">
                AI Snap & Sort
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#D8F3DC]/85 leading-relaxed">
                Identify bin streams, prep steps, and instant reuse value from a
                photo or sample.
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#D8F3DC] group-hover:gap-2.5 transition-all">
                Open Scanner
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Card>
          </Link>

          <Link href="/marketplace" className="group block">
            <Card hover padding="md" className="h-full">
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                  <Compass className="h-5 w-5" />
                </div>
                <Badge variant="neutral">
                  {state.listings.filter((l) => l.status === "Available").length}{" "}
                  Available
                </Badge>
              </div>
              <h3 className="text-lg font-bold tracking-[-0.015em] text-[#1C2420]">
                Explore Nearby
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                Claim clean jars, moving cartons, planters, and books within{" "}
                {state.user.radiusKm} km.
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4332] group-hover:gap-2.5 transition-all">
                Browse Marketplace
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Card>
          </Link>

          <Link href="/in-need" className="group block">
            <Card hover padding="md" className="h-full">
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                  <HandHeart className="h-5 w-5" />
                </div>
                <Badge variant="amber">
                  {state.inNeedRequests.length} Active Requests
                </Badge>
              </div>
              <h3 className="text-lg font-bold tracking-[-0.015em] text-[#1C2420]">
                In Need Board
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                Match your boxes, jars, and grounds directly to local NGOs,
                schools, and urban gardens.
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4332] group-hover:gap-2.5 transition-all">
                View Requests
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Card>
          </Link>
        </div>

        {/* Recent Scans & Nearby Available Items Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Scans */}
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                  Recent AI Scans
                </h2>
                <p className="text-xs text-[#5C6B63]">
                  Simulated classifications from this session
                </p>
              </div>
              <Link
                href="/scan"
                className="text-xs font-semibold text-[#1B4332] hover:underline"
              >
                New Scan →
              </Link>
            </div>

            {recentScans.length === 0 ? (
              <EmptyState
                icon={<Camera className="h-5 w-5" />}
                title="No items scanned yet"
                description="Try scanning the Cardboard Delivery Box in AI Snap & Sort to see simulated bin guidance and reuse value."
                action={
                  <Link href="/scan">
                    <Button variant="primary" size="sm">
                      <Camera className="h-3.5 w-3.5" />
                      Scan Cardboard Box
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {recentScans.map((scan) => (
                  <button
                    key={scan.id}
                    type="button"
                    onClick={() => {
                      setActiveScanId(scan.id);
                      router.push("/scan/result");
                    }}
                    className="w-full text-left flex items-center gap-3.5 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/70 p-3 hover:border-[#40916C]/45 hover:bg-white transition-all cursor-pointer"
                  >
                    <img
                      src={scan.imageUrl}
                      alt={scan.itemName}
                      className="h-14 w-14 shrink-0 rounded-xl bg-white border border-[#E5E8E2] object-cover p-1"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#1C2420] truncate">
                          {scan.itemName}
                        </p>
                        <span className="text-[11px] font-semibold text-[#40916C] tabular-nums shrink-0">
                          {scan.confidence}% sim.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BinCategoryBadge category={scan.category} />
                        <ReusePotentialBadge potential={scan.reusePotential} />
                        {scan.sortLogged && (
                          <Badge variant="mint">
                            <CheckCircle2 className="h-3 w-3" />
                            Sorted
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Nearby Available Items Preview */}
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                  Nearby Available Items
                </h2>
                <p className="text-xs text-[#5C6B63]">
                  Ready for zero-cost pickup near {state.user.neighborhood}
                </p>
              </div>
              <Link
                href="/marketplace"
                className="text-xs font-semibold text-[#1B4332] hover:underline"
              >
                View All →
              </Link>
            </div>

            {nearbyAvailable.length === 0 ? (
              <EmptyState
                icon={<Package className="h-5 w-5" />}
                title="No available listings right now"
                description="All neighborhood items have been claimed! Create a new reuse listing from a scan."
                action={
                  <Link href="/marketplace/create">
                    <Button variant="outline" size="sm">
                      Create Listing
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {nearbyAvailable.map((item) => (
                  <Link
                    key={item.id}
                    href={`/marketplace/${item.id}`}
                    className="flex items-center gap-3.5 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/70 p-3 hover:border-[#40916C]/45 hover:bg-white transition-all"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-14 w-14 shrink-0 rounded-xl bg-white border border-[#E5E8E2] object-cover p-1"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#1C2420] truncate">
                          {item.title}
                        </p>
                        <Badge variant="mint">+{item.ecoKarmaValue} Karma</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C6B63]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#40916C]" />
                          {item.distanceKm} km · {item.ownerNeighborhood}
                        </span>
                        <span>{item.quantity}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
