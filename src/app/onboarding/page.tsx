"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Leaf,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { Badge, Button, Card } from "@/components/ui/Primitives";

const WASTE_FOCUS_OPTIONS = [
  {
    label: "Packaging & Boxes",
    hint: "Cardboard cartons, kraft mailers, bubble wrap",
  },
  {
    label: "Glass & Jars",
    hint: "Mason jars, clean food jars, glass bottles",
  },
  {
    label: "Garden & Compost",
    hint: "Coffee grounds, terracotta pots, organic mulch",
  },
  {
    label: "Electronics & Cables",
    hint: "USB cables, chargers, maker spare parts",
  },
  {
    label: "Books & Stationery",
    hint: "Textbooks, notebooks, study supplies",
  },
];

const RADIUS_PRESETS = [0.5, 1, 2, 3, 5];

export default function OnboardingPage() {
  const router = useRouter();
  const { state, updateUser, showToast } = useEcoLoop();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [neighborhood, setNeighborhood] = useState(
    state.user.neighborhood || "Greenwood Enclave, Sector 4"
  );
  const [radiusKm, setRadiusKm] = useState<number>(state.user.radiusKm || 3);
  const [priorities, setPriorities] = useState<string[]>(
    state.user.priorities.length > 0
      ? state.user.priorities
      : ["Packaging & Boxes", "Glass & Jars"]
  );

  const togglePriority = (label: string) => {
    setPriorities((prev) =>
      prev.includes(label)
        ? prev.filter((item) => item !== label)
        : [...prev, label]
    );
  };

  const handleFinish = () => {
    updateUser({
      neighborhood: neighborhood.trim() || "Greenwood Enclave, Sector 4",
      radiusKm,
      priorities:
        priorities.length > 0 ? priorities : ["Packaging & Boxes"],
      onboarded: true,
    });
    showToast("Neighborhood preferences saved! Welcome to your EcoLoop.");
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#1C2420] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332] text-white">
              <Leaf className="h-4.5 w-4.5 text-[#D8F3DC]" />
            </div>
            <span className="text-base font-extrabold tracking-[-0.025em]">
              EcoLoop
            </span>
          </Link>

          <Link
            href="/dashboard"
            className="text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            Skip to Dashboard →
          </Link>
        </div>

        {/* 3-Step Progressive Stepper */}
        <Card padding="md">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              { num: 1, title: "Neighborhood & Radius" },
              { num: 2, title: "Household Focus" },
              { num: 3, title: "Confirm Loop" },
            ].map((item) => {
              const active = step === item.num;
              const done = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => setStep(item.num as 1 | 2 | 3)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-[#D8F3DC]/65 border-[#40916C]/40 text-[#1B4332]"
                      : done
                      ? "bg-[#F7F7F2] border-[#40916C]/25 text-[#1B4332]"
                      : "bg-white border-[#E5E8E2] text-[#5C6B63]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      active || done
                        ? "bg-[#1B4332] text-white"
                        : "bg-[#F7F7F2] text-[#5C6B63] border border-[#E5E8E2]"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : item.num}
                  </span>
                  <span className="text-xs font-semibold leading-tight truncate">
                    {item.title}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Step Content */}
        <Card padding="lg" className="space-y-6">
          {step === 1 && (
            <>
              <div className="space-y-1.5">
                <Badge variant="mint">Step 1 of 3</Badge>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1C2420]">
                  Set your hyperlocal pickup zone
                </h1>
                <p className="text-sm text-[#5C6B63]">
                  EcoLoop matches your reusable items and In-Need community
                  requests within walking or quick-cycle distance.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="onboard-neighborhood"
                    className="block text-xs font-semibold text-[#1C2420] mb-1.5"
                  >
                    Neighborhood or Campus Sector
                  </label>
                  <div className="relative">
                    <MapPin className="h-4 w-4 text-[#40916C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="onboard-neighborhood"
                      type="text"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Greenwood Enclave, Sector 4"
                      className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="onboard-radius"
                      className="text-xs font-semibold text-[#1C2420]"
                    >
                      Pickup Radius
                    </label>
                    <span className="rounded-full bg-[#1B4332] px-3 py-0.5 text-xs font-bold text-white tabular-nums">
                      {radiusKm} km
                    </span>
                  </div>

                  <input
                    id="onboard-radius"
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.5}
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="w-full accent-[#1B4332] cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {RADIUS_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRadiusKm(preset)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          radiusKm === preset
                            ? "bg-[#1B4332] text-white border-[#1B4332]"
                            : "bg-white text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]"
                        }`}
                      >
                        {preset} km
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-1.5">
                <Badge variant="mint">Step 2 of 3</Badge>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1C2420]">
                  Choose your household waste focus
                </h1>
                <p className="text-sm text-[#5C6B63]">
                  Select the materials your household generates most often so we
                  prioritize matching nearby requests.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WASTE_FOCUS_OPTIONS.map((option) => {
                  const selected = priorities.includes(option.label);
                  return (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => togglePriority(option.label)}
                      className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? "bg-[#D8F3DC]/55 border-[#1B4332] shadow-xs"
                          : "bg-white border-[#E5E8E2] hover:border-[#40916C]/50 hover:bg-[#F7F7F2]"
                      }`}
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#1C2420]">
                          {option.label}
                        </p>
                        <p className="text-xs text-[#5C6B63] leading-snug">
                          {option.hint}
                        </p>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full mt-0.5 ${
                          selected
                            ? "bg-[#1B4332] text-white"
                            : "border border-[#E5E8E2] bg-[#F7F7F2]"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-1.5">
                <Badge variant="forest">
                  <Sparkles className="h-3 w-3" />
                  Step 3 of 3
                </Badge>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1C2420]">
                  Your EcoLoop profile is ready
                </h1>
                <p className="text-sm text-[#5C6B63]">
                  Review your hyperlocal settings below before entering the
                  dashboard.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E8E2] bg-[#F7F7F2] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E8E2]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                      Neighborhood
                    </p>
                    <p className="text-base font-bold text-[#1C2420] mt-0.5">
                      {neighborhood || "Greenwood Enclave, Sector 4"}
                    </p>
                  </div>
                  <Badge variant="mint">{radiusKm} km radius</Badge>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63] mb-2">
                    Waste & Reuse Focus ({priorities.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {priorities.length > 0 ? (
                      priorities.map((tag) => (
                        <Badge key={tag} variant="forest">
                          <CheckCircle2 className="h-3 w-3" />
                          {tag}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="neutral">Packaging & Boxes</Badge>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Navigation Controls */}
          <div className="pt-2 flex items-center justify-between gap-3 border-t border-[#E5E8E2]">
            {step > 1 ? (
              <Button
                variant="outline"
                onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3)}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : (
              <Link href="/auth">
                <Button variant="ghost">
                  <ArrowLeft className="h-4 w-4" />
                  Auth
                </Button>
              </Link>
            )}

            {step < 3 ? (
              <Button
                variant="primary"
                onClick={() => setStep((prev) => (prev + 1) as 1 | 2 | 3)}
              >
                Next Step
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="primary" onClick={handleFinish}>
                Save & Enter Dashboard
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
