"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Heart,
  Leaf,
  Lock,
  Package,
  Recycle,
  Sparkles,
  Store,
  Ticket,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { LinkButton } from "@/components/karma/LinkButton";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { AchievementBadge } from "@/types/ecoloop";

function AchievementIcon({
  name,
  unlocked,
}: {
  name: AchievementBadge["iconName"];
  unlocked: boolean;
}) {
  const cls = `h-5 w-5 ${unlocked ? "text-[#1B4332]" : "text-[#5C6B63]"}`;
  switch (name) {
    case "leaf":
      return <Leaf className={cls} />;
    case "recycle":
      return <Recycle className={cls} />;
    case "package":
      return <Package className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "heart":
      return <Heart className={cls} />;
    case "award":
    default:
      return <Award className={cls} />;
  }
}

export default function RewardsPage() {
  const {
    state,
    achievements,
    availableKarma,
    spentKarma,
    redeemReward,
    showToast,
  } = useEcoLoop();

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const unlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements]
  );

  const redeemedCount = useMemo(
    () => state.rewards.filter((r) => r.redeemed).length,
    [state.rewards]
  );

  const handleCopyCode = async (rewardId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(rewardId);
      showToast(`Copied demo voucher code ${code}`);
      setTimeout(() => {
        setCopiedId((prev) => (prev === rewardId ? null : prev));
      }, 2000);
    } catch {
      showToast(`Demo voucher code: ${code}`);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="Rewards & Badges"
          title="Achievements & Local Eco-Perks"
          subtitle="Unlock circularity milestones as you sort and share, then redeem your Eco-Karma for campus and neighborhood partner vouchers."
          actions={
            <LinkButton href="/eco-karma" variant="outline" size="md">
              <Sparkles className="h-4 w-4 text-[#40916C]" />
              Karma Ledger
            </LinkButton>
          }
        />

        {/* Top Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Available Eco-Karma"
            value={`${availableKarma} pts`}
            hint="Spendable on perks below"
            icon={<Sparkles className="h-5 w-5" />}
            accent="forest"
          />
          <StatCard
            label="Achievements Unlocked"
            value={`${unlockedCount} / ${achievements.length}`}
            hint="Automatically tracks scans & pickups"
            icon={<Award className="h-5 w-5" />}
            accent="mint"
          />
          <StatCard
            label="Vouchers Redeemed"
            value={`${redeemedCount} / ${state.rewards.length}`}
            hint={
              spentKarma > 0
                ? `${spentKarma} Karma invested in perks`
                : "Redeem your first local perk"
            }
            icon={<Ticket className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        {/* Top Section: Achievement Badges */}
        <section
          aria-labelledby="achievements-heading"
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2
                id="achievements-heading"
                className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]"
              >
                Achievement Badges
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                Milestones automatically update from your Snap &amp; Sort scans,
                reuse handoffs, and community matches.
              </p>
            </div>
            <Badge variant="mint">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {unlockedCount} Unlocked
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {achievements.map((badge) => {
              const progressPct =
                badge.target > 0
                  ? Math.min(
                      100,
                      Math.round((badge.current / badge.target) * 100)
                    )
                  : 0;

              return (
                <Card
                  key={badge.id}
                  padding="md"
                  className={
                    badge.unlocked
                      ? "border-[#40916C]/45 bg-gradient-to-br from-white to-[#D8F3DC]/35"
                      : "bg-white/85 border-[#E5E8E2]"
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                        badge.unlocked
                          ? "bg-[#D8F3DC] border-[#40916C]/35"
                          : "bg-[#F7F7F2] border-[#E5E8E2]"
                      }`}
                    >
                      <AchievementIcon
                        name={badge.iconName}
                        unlocked={badge.unlocked}
                      />
                    </div>

                    {badge.unlocked ? (
                      <Badge variant="forest">
                        <CheckCircle2 className="h-3 w-3" />
                        Unlocked
                      </Badge>
                    ) : (
                      <Badge variant="neutral">
                        <Lock className="h-3 w-3" />
                        In Progress
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3.5 space-y-1">
                    <h3 className="text-sm font-bold text-[#1C2420]">
                      {badge.title}
                    </h3>
                    <p className="text-xs text-[#5C6B63] leading-relaxed">
                      {badge.description}
                    </p>
                  </div>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span
                        className={
                          badge.unlocked ? "text-[#1B4332]" : "text-[#5C6B63]"
                        }
                      >
                        {badge.unlocked ? "Milestone completed" : "Progress"}
                      </span>
                      <span className="text-[#1C2420] tabular-nums">
                        {badge.current} / {badge.target}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#F7F7F2] border border-[#E5E8E2] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          badge.unlocked ? "bg-[#1B4332]" : "bg-[#40916C]/70"
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Bottom Section: Neighborhood & Campus Perks */}
        <section aria-labelledby="perks-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2
                id="perks-heading"
                className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]"
              >
                Neighborhood &amp; Campus Perks
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                Redeem Eco-Karma for zero-waste gear, local cafe discounts, or
                ward tree plantings. Simulated demo voucher codes unlock
                instantly.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D8F3DC] px-3 py-1 text-xs font-bold text-[#1B4332] tabular-nums self-start">
              <Sparkles className="h-3.5 w-3.5" />
              Balance: {availableKarma} Karma
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.rewards.map((perk) => {
              const canAfford = availableKarma >= perk.costKarma;
              const shortage = Math.max(0, perk.costKarma - availableKarma);
              const isCopied = copiedId === perk.id;

              return (
                <Card
                  key={perk.id}
                  padding="lg"
                  hover={!perk.redeemed}
                  className={
                    perk.redeemed
                      ? "border-[#1B4332]/40 bg-[#D8F3DC]/25"
                      : "flex flex-col justify-between"
                  }
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={perk.redeemed ? "forest" : "mint"}>
                        {perk.redeemed ? "Redeemed" : perk.badgeText}
                      </Badge>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E8E2] bg-[#F7F7F2] px-2.5 py-0.5 text-xs font-bold text-[#1B4332] tabular-nums">
                        <Gift className="h-3.5 w-3.5 text-[#40916C]" />
                        {perk.costKarma} Karma
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#40916C]">
                        {perk.category}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-[#1C2420] mt-0.5">
                        {perk.title}
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#5C6B63]">
                        <Store className="h-3.5 w-3.5 shrink-0 text-[#40916C]" />
                        {perk.partner}
                      </p>
                    </div>

                    <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed">
                      {perk.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#E5E8E2]">
                    {perk.redeemed && perk.redeemedCode ? (
                      <div className="rounded-xl border border-dashed border-[#1B4332]/45 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                            Simulated Expo Voucher Code
                          </p>
                          <p className="font-mono text-base font-bold tracking-[0.08em] text-[#1B4332] mt-0.5">
                            {perk.redeemedCode}
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleCopyCode(perk.id, perk.redeemedCode!)
                          }
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Code
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#5C6B63]">
                          {canAfford
                            ? "Ready to unlock immediately"
                            : `Earn ${shortage} more Karma to unlock`}
                        </span>
                        <Button
                          variant={canAfford ? "primary" : "outline"}
                          size="md"
                          disabled={!canAfford}
                          onClick={() => redeemReward(perk.id)}
                        >
                          <Gift className="h-4 w-4" />
                          Redeem ({perk.costKarma} pts)
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
