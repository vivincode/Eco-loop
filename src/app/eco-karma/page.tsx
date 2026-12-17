"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Gift,
  HandHeart,
  Leaf,
  PackageCheck,
  Recycle,
  ShieldCheck,
  Sparkles,
  Sprout,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { LinkButton } from "@/components/karma/LinkButton";
import {
  KARMA_TIERS,
  formatLedgerTimestamp,
  getKarmaTier,
} from "@/components/karma/karmaUtils";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { KarmaTransaction } from "@/types/ecoloop";

type LedgerFilter = "All" | KarmaTransaction["type"];

const TX_BADGE_MAP: Record<
  KarmaTransaction["type"],
  {
    variant: "blue" | "forest" | "mint" | "amber";
    label: string;
  }
> = {
  Segregation: { variant: "blue", label: "Segregation" },
  "Reuse Handoff": { variant: "forest", label: "Reuse Handoff" },
  "In-Need Fulfillment": { variant: "mint", label: "In-Need Fulfillment" },
  Bonus: { variant: "amber", label: "Bonus" },
};

export default function EcoKarmaPage() {
  const {
    state,
    totalKarma,
    spentKarma,
    availableKarma,
    totalCo2SavedKg,
  } = useEcoLoop();

  const [filter, setFilter] = useState<LedgerFilter>("All");

  const tier = useMemo(() => getKarmaTier(totalKarma), [totalKarma]);

  const breakdown = useMemo(() => {
    const groups = {
      Segregation: { points: 0, count: 0, co2: 0 },
      "Reuse Handoff": { points: 0, count: 0, co2: 0 },
      "In-Need Fulfillment": { points: 0, count: 0, co2: 0 },
    };

    for (const tx of state.karmaTransactions) {
      if (tx.type === "Segregation") {
        groups.Segregation.points += tx.points;
        groups.Segregation.count += 1;
        groups.Segregation.co2 += tx.co2SavedKg;
      } else if (tx.type === "Reuse Handoff") {
        groups["Reuse Handoff"].points += tx.points;
        groups["Reuse Handoff"].count += 1;
        groups["Reuse Handoff"].co2 += tx.co2SavedKg;
      } else if (tx.type === "In-Need Fulfillment") {
        groups["In-Need Fulfillment"].points += tx.points;
        groups["In-Need Fulfillment"].count += 1;
        groups["In-Need Fulfillment"].co2 += tx.co2SavedKg;
      }
    }

    return groups;
  }, [state.karmaTransactions]);

  const filteredTransactions = useMemo(() => {
    if (filter === "All") return state.karmaTransactions;
    return state.karmaTransactions.filter((tx) => tx.type === filter);
  }, [state.karmaTransactions, filter]);

  // SVG Ring dimensions
  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (tier.progressPct / 100) * ringCircumference;

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="Eco-Karma Ledger"
          title="Eco-Karma & Circularity Tier"
          subtitle="Track every verified sort, neighbor reuse handoff, and community fulfillment. Redeem points for local eco-perks."
          actions={
            <>
              <LinkButton href="/impact" variant="outline" size="md">
                <BarChart3 className="h-4 w-4 text-[#40916C]" />
                Environmental Impact
              </LinkButton>
              <LinkButton href="/rewards" variant="primary" size="md">
                <Gift className="h-4 w-4" />
                Redeem Rewards
              </LinkButton>
            </>
          }
        />

        {/* Hero Tier Progress + Lifetime vs Redeemable Karma */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card
            padding="lg"
            className="lg:col-span-7 relative overflow-hidden border-[#40916C]/30"
          >
            <div className="flex flex-col sm:flex-row items-center gap-6">
              {/* Circular Tier Progress Ring */}
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 140 140"
                  className="h-36 w-36 -rotate-90"
                  aria-label={`${tier.progressPct}% progress toward next Karma tier`}
                >
                  <circle
                    cx="70"
                    cy="70"
                    r={ringRadius}
                    fill="none"
                    stroke="#E5E8E2"
                    strokeWidth="12"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={ringRadius}
                    fill="none"
                    stroke="#1B4332"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold tracking-[-0.03em] text-[#1B4332] tabular-nums">
                    {totalKarma}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Lifetime Pts
                  </span>
                </div>
              </div>

              {/* Tier Details */}
              <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <Badge variant="forest">
                    <Sprout className="h-3.5 w-3.5" />
                    Current Tier: {tier.name}
                  </Badge>
                  {tier.nextTierName ? (
                    <Badge variant="mint">
                      {tier.pointsToNext} pts to {tier.nextTierName}
                    </Badge>
                  ) : (
                    <Badge variant="mint">
                      <Award className="h-3.5 w-3.5" />
                      Highest Tier Unlocked
                    </Badge>
                  )}
                </div>

                <p className="text-sm text-[#5C6B63] leading-relaxed">
                  {tier.tagline}
                </p>

                {/* Tier Ladder Pills */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {KARMA_TIERS.map((t) => {
                    const reached = totalKarma >= t.min;
                    const isCurrent = tier.name === t.name;
                    return (
                      <div
                        key={t.name}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          isCurrent
                            ? "bg-[#D8F3DC]/65 border-[#40916C]/50"
                            : reached
                              ? "bg-[#F7F7F2] border-[#40916C]/25"
                              : "bg-white border-[#E5E8E2] opacity-75"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-[#1C2420] truncate">
                            {t.name}
                          </span>
                          {reached && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1B4332]" />
                          )}
                        </div>
                        <p className="text-[10px] font-medium text-[#5C6B63] tabular-nums mt-0.5">
                          {t.range}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>

          {/* Lifetime vs Redeemable Balance */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <StatCard
              label="Available Karma (Redeemable)"
              value={`${availableKarma} pts`}
              hint={
                spentKarma > 0
                  ? `${spentKarma} pts already redeemed for perks`
                  : "Ready to redeem in the Rewards Catalog"
              }
              icon={<Sparkles className="h-5 w-5" />}
              accent="forest"
            />
            <StatCard
              label="Lifetime Earned & Carbon Saved"
              value={`${totalKarma} pts`}
              hint={`${totalCo2SavedKg.toFixed(2)} kg CO2e avoided across ${state.karmaTransactions.length} verified logs`}
              icon={<Leaf className="h-5 w-5" />}
              accent="mint"
            />
          </div>
        </div>

        {/* Category Breakdown Cards */}
        <section aria-labelledby="karma-breakdown-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="karma-breakdown-heading"
              className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]"
            >
              Earnings Breakdown by Action Type
            </h2>
            <span className="text-xs font-medium text-[#5C6B63]">
              Live from your verified ledger
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card padding="md" hover>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Segregation
                  </p>
                  <p className="text-2xl font-bold text-[#1C2420] tabular-nums">
                    +{breakdown.Segregation.points} pts
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 border border-sky-200/80">
                  <Recycle className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs text-[#5C6B63] tabular-nums">
                {breakdown.Segregation.count} clean sorts logged &bull;{" "}
                {breakdown.Segregation.co2.toFixed(2)} kg CO2 saved
              </p>
            </Card>

            <Card padding="md" hover>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Reuse Handoffs
                  </p>
                  <p className="text-2xl font-bold text-[#1C2420] tabular-nums">
                    +{breakdown["Reuse Handoff"].points} pts
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332] text-white">
                  <PackageCheck className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs text-[#5C6B63] tabular-nums">
                {breakdown["Reuse Handoff"].count} neighbor pickups confirmed
                &bull; {breakdown["Reuse Handoff"].co2.toFixed(2)} kg CO2 saved
              </p>
            </Card>

            <Card padding="md" hover>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    In-Need Fulfillments
                  </p>
                  <p className="text-2xl font-bold text-[#1C2420] tabular-nums">
                    +{breakdown["In-Need Fulfillment"].points} pts
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                  <HandHeart className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs text-[#5C6B63] tabular-nums">
                {breakdown["In-Need Fulfillment"].count} community matches
                &bull; {breakdown["In-Need Fulfillment"].co2.toFixed(2)} kg CO2
                saved
              </p>
            </Card>
          </div>
        </section>

        {/* Anti-Farming Integrity Callout */}
        <Card
          padding="md"
          className="bg-[#D8F3DC]/40 border-[#40916C]/30 flex flex-col sm:flex-row sm:items-center gap-3.5"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-[#1B4332]">
              Anti-Farming Integrity: One Verified Reward per Action
            </p>
            <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
              Every transaction is deduplicated by a unique{" "}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-[#1B4332] border border-[#E5E8E2]">
                actionKey
              </code>{" "}
              (such as{" "}
              <code className="font-mono text-[11px] text-[#1C2420]">
                sort-&lt;scanId&gt;
              </code>{" "}
              or{" "}
              <code className="font-mono text-[11px] text-[#1C2420]">
                pickup-&lt;listingId&gt;
              </code>
              ). Re-clicking sort or pickup confirmation never grants duplicate
              Eco-Karma.
            </p>
          </div>
        </Card>

        {/* Complete Karma Ledger */}
        <section aria-labelledby="karma-ledger-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2
                id="karma-ledger-heading"
                className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]"
              >
                Verified Eco-Karma Ledger
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                Chronological audit log of all points, carbon savings, and
                diverted weight.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "All",
                  "Segregation",
                  "Reuse Handoff",
                  "In-Need Fulfillment",
                ] as LedgerFilter[]
              ).map((tab) => {
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#1B4332] text-white"
                        : "bg-white text-[#5C6B63] border border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="No transactions in this category yet"
              description="Scan an item in Snap & Sort or confirm a neighbor pickup to record new verified Eco-Karma."
              action={
                <LinkButton href="/scan" variant="primary" size="sm">
                  Go to Snap & Sort
                </LinkButton>
              }
            />
          ) : (
            <Card padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E8E2] bg-[#F7F7F2]/80 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                      <th className="py-3 px-4 sm:px-5">Action &amp; Type</th>
                      <th className="py-3 px-4 hidden md:table-cell">
                        Timestamp
                      </th>
                      <th className="py-3 px-4 text-right hidden sm:table-cell">
                        CO2 Saved
                      </th>
                      <th className="py-3 px-4 sm:px-5 text-right">Karma</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E8E2]">
                    {filteredTransactions.map((tx) => {
                      const badge = TX_BADGE_MAP[tx.type];
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-[#F7F7F2]/60 transition-colors"
                        >
                          <td className="py-3.5 px-4 sm:px-5">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={badge.variant}>
                                  {badge.label}
                                </Badge>
                                <span className="font-mono text-[10px] text-[#5C6B63] bg-[#F7F7F2] border border-[#E5E8E2] rounded px-1.5 py-0.5">
                                  {tx.actionKey}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-[#1C2420]">
                                {tx.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C6B63] md:hidden">
                                <span>
                                  {formatLedgerTimestamp(tx.timestamp)}
                                </span>
                                <span className="sm:hidden tabular-nums font-medium text-[#40916C]">
                                  {tx.co2SavedKg.toFixed(2)} kg CO2
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#5C6B63] whitespace-nowrap hidden md:table-cell">
                            {formatLedgerTimestamp(tx.timestamp)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap hidden sm:table-cell">
                            <span className="text-sm font-semibold text-[#1C2420] tabular-nums">
                              {tx.co2SavedKg.toFixed(2)} kg
                            </span>
                            <p className="text-[11px] text-[#5C6B63] tabular-nums">
                              {tx.weightDivertedKg.toFixed(2)} kg diverted
                            </p>
                          </td>
                          <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full bg-[#D8F3DC] px-2.5 py-1 text-xs font-bold text-[#1B4332] tabular-nums">
                              +{tx.points} pts
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </section>

        {/* Quick Links Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link href="/impact" className="group block">
            <Card padding="md" hover className="h-full">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                    <BarChart3 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1C2420]">
                      View Environmental Impact
                    </p>
                    <p className="text-xs text-[#5C6B63]">
                      Charts, waste stream breakdown &amp; neighborhood rankings
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#5C6B63] group-hover:text-[#1B4332] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Card>
          </Link>

          <Link href="/rewards" className="group block">
            <Card padding="md" hover className="h-full">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
                    <Gift className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1C2420]">
                      Explore Rewards &amp; Badges
                    </p>
                    <p className="text-xs text-[#5C6B63]">
                      {availableKarma} Karma available for campus &amp; local
                      perks
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#5C6B63] group-hover:text-[#1B4332] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Card>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
