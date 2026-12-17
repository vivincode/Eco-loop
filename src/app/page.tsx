"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Box,
  Camera,
  CheckCircle2,
  Compass,
  HandHeart,
  Leaf,
  MapPin,
  Recycle,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/Primitives";

interface LoopStage {
  step: string;
  label: string;
  badge: string;
  title: string;
  detail: string;
  metric: string;
}

const LOOP_STAGES: LoopStage[] = [
  {
    step: "01",
    label: "Snap & Classify",
    badge: "Simulated Vision AI · 96%",
    title: "Cardboard Delivery Box detected",
    detail:
      "Classified as Corrugated Kraft Cardboard (PAP 20) — Dry Waste stream with intact structural fibers.",
    metric: "0.65 kg material",
  },
  {
    step: "02",
    label: "Reuse Potential",
    badge: "High Reuse Value",
    title: "3x more energy saved via direct reuse",
    detail:
      "Prep checklist: remove thermal label, keep dry & intact, and skip pulping by offering to a neighbor.",
    metric: "1.45 kg CO2e saved",
  },
  {
    step: "03",
    label: "Neighbor Pickup",
    badge: "Claimed 0.4 km away",
    title: "Maya Lin reserved for 5:30 PM",
    detail:
      "Auto-matched with nearby moving & book-drive needs in Greenwood Enclave. Zero virgin packaging bought.",
    metric: "+45 Eco-Karma",
  },
];

const WORKFLOW_STEPS = [
  {
    number: "01",
    icon: Camera,
    title: "Snap & Classify",
    description:
      "Point your camera or pick a sample item. Simulated AI identifies the material, bin category, and clean-prep steps in seconds.",
  },
  {
    number: "02",
    icon: Recycle,
    title: "Sort Cleanly or Share",
    description:
      "Log zero-contamination sorting for +15 Eco-Karma, or tap Scan-to-Share when an item has high reuse life left.",
  },
  {
    number: "03",
    icon: HandHeart,
    title: "Hyperlocal Pickup & Karma",
    description:
      "Neighbors, schools, and urban gardens claim items within 0.5–3 km. Confirm pickup to unlock Eco-Karma and local perks.",
  },
];

const IMPACT_HIGHLIGHTS = [
  {
    value: "4,280 kg",
    label: "Household material diverted across 6 pilot blocks",
    icon: Recycle,
  },
  {
    value: "3.1×",
    label: "More CO2e avoided by hyperlocal reuse vs. pulping",
    icon: Leaf,
  },
  {
    value: "180+",
    label: "Active neighbors, schools & urban gardens connected",
    icon: Users,
  },
];

export default function LandingPage() {
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const currentStage = LOOP_STAGES[activeStageIdx];

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#1C2420] flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E8E2] bg-[#F7F7F2]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-white shadow-xs">
              <Leaf className="h-4.5 w-4.5 text-[#D8F3DC]" />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F7F7F2] bg-[#40916C]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-[-0.03em] text-[#1C2420]">
                EcoLoop
              </span>
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#D8F3DC] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#1B4332]">
                Expo Prototype
              </span>
            </div>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C6B63]"
          >
            <Link
              href="/dashboard"
              className="hover:text-[#1B4332] transition-colors"
            >
              Explore Demo
            </Link>
            <Link
              href="/scan"
              className="hover:text-[#1B4332] transition-colors"
            >
              Scanner
            </Link>
            <Link
              href="/marketplace"
              className="hover:text-[#1B4332] transition-colors"
            >
              Marketplace
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/scan"
              className="md:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8E2] bg-white px-3 py-2 text-xs font-semibold text-[#1C2420]"
            >
              <Camera className="h-3.5 w-3.5 text-[#40916C]" />
              Scanner
            </Link>
            <Link href="/auth">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/dashboard" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm">
                Try Expo Demo
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-10 pb-14 sm:pt-16 sm:pb-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-[#D8F3DC]/65 blur-3xl"
          />
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Editorial Copy */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <Badge variant="mint">
                    <Sparkles className="h-3.5 w-3.5" />
                    Snap. Sort. Loop.
                  </Badge>
                  <Badge variant="neutral">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#40916C]" />
                    Simulated AI + Hyperlocal Reuse
                  </Badge>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-[-0.035em] text-[#1C2420] leading-[1.08]">
                  Turn household waste into{" "}
                  <span className="text-[#1B4332] underline decoration-[#40916C]/45 decoration-4 underline-offset-6">
                    neighborhood value
                  </span>
                  .
                </h1>

                <p className="text-base sm:text-lg text-[#5C6B63] leading-relaxed max-w-xl">
                  EcoLoop pairs instant AI waste segregation guidance with a
                  zero-fee hyperlocal reuse marketplace—so clean cardboard,
                  glass jars, and compostables stay circulating in your block
                  instead of hitting landfills.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Link href="/dashboard">
                    <Button variant="primary" size="lg" fullWidth>
                      Try Expo Demo
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/scan">
                    <Button variant="secondary" size="lg" fullWidth>
                      <Camera className="h-4 w-4" />
                      Explore Demo Scanner
                    </Button>
                  </Link>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#5C6B63]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#40916C]" />
                    No backend setup required
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#40916C]" />
                    0.5–5 km community pickup radius
                  </span>
                  <Link
                    href="/marketplace"
                    className="inline-flex items-center gap-1 font-semibold text-[#1B4332] hover:underline"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Browse Nearby Listings
                  </Link>
                </div>
              </div>

              {/* Interactive Loop Preview Card */}
              <div className="lg:col-span-6">
                <Card
                  padding="lg"
                  className="relative border-[#40916C]/25 shadow-[0_20px_50px_-24px_rgba(27,67,50,0.28)]"
                >
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E5E8E2]">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D8F3DC] text-[#1B4332]">
                        <Box className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#40916C]">
                          Interactive Loop Preview
                        </p>
                        <p className="text-sm font-bold text-[#1C2420]">
                          Cardboard Box → Neighbor Reuse
                        </p>
                      </div>
                    </div>
                    <Badge variant="forest">+45 Eco-Karma</Badge>
                  </div>

                  {/* Flow Pill Chain */}
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    <span className="rounded-lg bg-[#F7F7F2] border border-[#E5E8E2] px-2.5 py-1 text-[#1C2420]">
                      Cardboard Box
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#5C6B63]" />
                    <span className="rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1 text-sky-800">
                      Dry Waste
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#5C6B63]" />
                    <span className="rounded-lg bg-[#D8F3DC] border border-[#40916C]/25 px-2.5 py-1 text-[#1B4332]">
                      High Reuse
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#5C6B63]" />
                    <span className="rounded-lg bg-[#1B4332] px-2.5 py-1 text-white">
                      Neighbor Pickup
                    </span>
                  </div>

                  {/* Stage Selector Tabs */}
                  <div className="mt-5 grid grid-cols-3 gap-2">
                    {LOOP_STAGES.map((stage, idx) => {
                      const active = idx === activeStageIdx;
                      return (
                        <button
                          key={stage.step}
                          type="button"
                          onClick={() => setActiveStageIdx(idx)}
                          className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                            active
                              ? "bg-[#1B4332] text-white border-[#1B4332] shadow-xs"
                              : "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/45 hover:text-[#1C2420]"
                          }`}
                        >
                          <span
                            className={`block text-[10px] font-bold uppercase tracking-[0.06em] ${
                              active ? "text-[#D8F3DC]" : "text-[#40916C]"
                            }`}
                          >
                            Step {stage.step}
                          </span>
                          <span className="block text-xs font-semibold truncate mt-0.5">
                            {stage.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Stage Detail Panel */}
                  <div className="mt-4 rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="h-20 w-20 shrink-0 rounded-xl bg-white border border-[#E5E8E2] p-2 flex items-center justify-center">
                      <img
                        src="/demo-items/cardboard-box.svg"
                        alt="Cardboard Delivery Box illustration"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="mint">{currentStage.badge}</Badge>
                        <span className="text-xs font-bold text-[#1B4332] tabular-nums">
                          {currentStage.metric}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#1C2420]">
                        {currentStage.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                        {currentStage.detail}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-[11px] text-[#5C6B63]">
                      Simulated AI predictions — click steps above or run the
                      live 2-minute demo.
                    </p>
                    <Link
                      href="/scan"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#1B4332] hover:text-[#40916C] transition-colors"
                    >
                      Run this in Scanner
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Visual Workflow Strip */}
        <section className="py-12 sm:py-16 border-y border-[#E5E8E2] bg-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#40916C]">
                  How EcoLoop Works
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#1C2420]">
                  Three steps from clutter to circular impact
                </h2>
              </div>
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  Open 2-Minute Guided Flow
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.number} hover padding="md" className="h-full">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-bold text-[#40916C] bg-[#F7F7F2] border border-[#E5E8E2] rounded-lg px-2.5 py-1">
                        {item.number}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#1C2420]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#5C6B63] leading-relaxed">
                      {item.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Neighborhood Circular Impact Strip */}
        <section className="py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-[#1B4332] text-white p-6 sm:p-10 shadow-[0_20px_45px_-22px_rgba(27,67,50,0.55)]">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-lg space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#D8F3DC]">
                    <MapPin className="h-3.5 w-3.5" />
                    Greenwood Enclave · Sector 4 Pilot
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em]">
                    Neighborhood Circular Impact
                  </h2>
                  <p className="text-sm sm:text-base text-[#D8F3DC]/90 leading-relaxed">
                    Every clean sort and local reuse pickup reduces municipal
                    landfill load, cuts virgin packaging demand, and supports
                    local schools, NGOs, and urban gardens.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                  {IMPACT_HIGHLIGHTS.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2"
                      >
                        <Icon className="h-5 w-5 text-[#D8F3DC]" />
                        <p className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] tabular-nums">
                          {stat.value}
                        </p>
                        <p className="text-xs text-[#D8F3DC]/85 leading-snug">
                          {stat.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#D8F3DC]/85">
                  Ready to test the full Snap → Sort → List → Claim → Pickup
                  loop?
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link href="/auth">
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-transparent border-white/30 text-white hover:bg-white/10 hover:text-white"
                    >
                      Simulated Sign In
                    </Button>
                  </Link>
                  <Link href="/dashboard">
                    <Button variant="secondary" size="sm">
                      Launch Expo Dashboard
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5E8E2] bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6B63]">
          <div className="flex items-center gap-2">
            <Leaf className="h-4 w-4 text-[#40916C]" />
            <span className="font-semibold text-[#1C2420]">EcoLoop</span>
            <span>
              · Expo Frontend Prototype (Simulated AI & Local State Demo)
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="hover:text-[#1B4332]">
              Dashboard
            </Link>
            <Link href="/scan" className="hover:text-[#1B4332]">
              Scanner
            </Link>
            <Link href="/marketplace" className="hover:text-[#1B4332]">
              Marketplace
            </Link>
            <Link href="/auth" className="hover:text-[#1B4332]">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
