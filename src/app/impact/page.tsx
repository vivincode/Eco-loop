"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  CheckCircle2,
  Leaf,
  MapPin,
  Package,
  Recycle,
  Smartphone,
  Sparkles,
  Trees,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Card,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { LinkButton } from "@/components/karma/LinkButton";
import { computeWasteStreamBreakdown } from "@/components/karma/karmaUtils";
import { WEEKLY_IMPACT_SERIES } from "@/data/mockData";
import { useEcoLoop } from "@/lib/ecoloopStore";

interface ChartTooltipEntry {
  name?: string | number;
  value?: string | number | ReadonlyArray<string | number>;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<ChartTooltipEntry>;
  unitSuffix?: string;
}

function CustomChartTooltip({
  active,
  label,
  payload,
  unitSuffix = "",
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#E5E8E2] bg-white px-3.5 py-2.5 shadow-[0_10px_28px_-10px_rgba(27,67,50,0.22)]">
      {label !== undefined && (
        <p className="text-xs font-bold text-[#1C2420] mb-1.5">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${String(entry.name)}-${idx}`}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-[#5C6B63]">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || "#1B4332" }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-bold text-[#1C2420] tabular-nums">
              {entry.value}
              {unitSuffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ImpactPage() {
  const {
    state,
    totalKarma,
    totalCo2SavedKg,
    totalWeightDivertedKg,
  } = useEcoLoop();

  // Client-safe mount guard prevents Recharts SSR hydration mismatches
  const [mounted, setMounted] = useState(false);
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");

  useEffect(() => {
    setMounted(true);
  }, []);

  const liveWeeklySeries = useMemo(() => {
    const reuseActionsCount = state.karmaTransactions.filter(
      (t) => t.type === "Reuse Handoff" || t.type === "In-Need Fulfillment"
    ).length;

    return WEEKLY_IMPACT_SERIES.map((point) => {
      if (point.week !== "This Week") return point;
      return {
        week: "This Week",
        divertedKg: Number(totalWeightDivertedKg.toFixed(2)),
        co2Kg: Number(totalCo2SavedKg.toFixed(2)),
        reusedItems: Math.max(1, reuseActionsCount + 1),
      };
    });
  }, [state.karmaTransactions, totalCo2SavedKg, totalWeightDivertedKg]);

  const cumulativeSixWeekCo2 = useMemo(() => {
    return Number(
      liveWeeklySeries.reduce((acc, row) => acc + row.co2Kg, 0).toFixed(2)
    );
  }, [liveWeeklySeries]);

  const cumulativeSixWeekDiverted = useMemo(() => {
    return Number(
      liveWeeklySeries.reduce((acc, row) => acc + row.divertedKg, 0).toFixed(2)
    );
  }, [liveWeeklySeries]);

  const streamData = useMemo(
    () => computeWasteStreamBreakdown(state.karmaTransactions, state.scans),
    [state.karmaTransactions, state.scans]
  );

  const totalStreamKg = useMemo(
    () => streamData.reduce((acc, item) => acc + item.valueKg, 0),
    [streamData]
  );

  // Equivalencies anchored to live verified CO2 & diverted weight
  const smartphonesCharged = Math.round(totalCo2SavedKg * 121.6);
  const treeDaysAbsorbed = Math.round(totalCo2SavedKg * 16.5);
  const landfillLitersSaved = Math.round(totalWeightDivertedKg * 4.2);

  // Neighborhood Circularity Leaderboard with live delta from user actions
  const leaderboard = useMemo(() => {
    const co2Delta = Math.max(0, totalCo2SavedKg - 6.77);
    const karmaDelta = Math.max(0, totalKarma - 220);

    const rows = [
      {
        name: "Greenwood Enclave",
        isUserNeighborhood: true,
        households: 48,
        co2Kg: Number((142.4 + co2Delta).toFixed(1)),
        diversionRatePct: Math.min(96, Math.round(78 + co2Delta * 1.4)),
        karmaScore: 4280 + karmaDelta,
      },
      {
        name: "Maple Court",
        isUserNeighborhood: false,
        households: 42,
        co2Kg: 138.9,
        diversionRatePct: 76,
        karmaScore: 4110,
      },
      {
        name: "Cedar Lane",
        isUserNeighborhood: false,
        households: 39,
        co2Kg: 121.5,
        diversionRatePct: 71,
        karmaScore: 3690,
      },
      {
        name: "Oakridge",
        isUserNeighborhood: false,
        households: 54,
        co2Kg: 114.2,
        diversionRatePct: 68,
        karmaScore: 3420,
      },
    ];

    return rows.sort((a, b) => b.co2Kg - a.co2Kg);
  }, [totalCo2SavedKg, totalKarma]);

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="Environmental Impact"
          title="Measurable Carbon & Landfill Diversion"
          subtitle="Live impact analytics blending your 6-week household trajectory with every verified sort, neighbor handoff, and community fulfillment."
          actions={
            <>
              <LinkButton href="/scan" variant="outline" size="md">
                <Sparkles className="h-4 w-4 text-[#40916C]" />
                Scan Another Item
              </LinkButton>
              <LinkButton href="/eco-karma" variant="primary" size="md">
                View Eco-Karma Ledger
                <ArrowUpRight className="h-4 w-4" />
              </LinkButton>
            </>
          }
        />

        {/* Top Live KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="This Week CO2 Avoided"
            value={`${totalCo2SavedKg.toFixed(2)} kg`}
            hint={`${cumulativeSixWeekCo2.toFixed(1)} kg across 6 weeks`}
            icon={<Leaf className="h-5 w-5" />}
            accent="forest"
          />
          <StatCard
            label="This Week Diverted"
            value={`${totalWeightDivertedKg.toFixed(2)} kg`}
            hint={`${cumulativeSixWeekDiverted.toFixed(1)} kg diverted in 6 weeks`}
            icon={<Recycle className="h-5 w-5" />}
            accent="mint"
          />
          <StatCard
            label="Verified Loop Actions"
            value={state.karmaTransactions.length}
            hint="Clean sorts, handoffs & NGO matches"
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="mint"
          />
          <StatCard
            label="Neighborhood Rank"
            value={`#${
              leaderboard.findIndex((r) => r.isUserNeighborhood) + 1
            } of ${leaderboard.length}`}
            hint={`${state.user.neighborhood.split(",")[0]} active`}
            icon={<Award className="h-5 w-5" />}
            accent="amber"
          />
        </div>

        {/* Charts Row: Weekly Trend + Waste Stream Donut */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Weekly Diversion & CO2 Trend */}
          <Card padding="lg" className="lg:col-span-7 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]">
                  Weekly Diversion &amp; CO2 Trend
                </h2>
                <p className="text-xs sm:text-sm text-[#5C6B63]">
                  &ldquo;This Week&rdquo; updates live when you log a sort or
                  confirm a reuse pickup.
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-[#E5E8E2] bg-[#F7F7F2] p-1 self-start">
                <button
                  type="button"
                  onClick={() => setChartMode("area")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    chartMode === "area"
                      ? "bg-[#1B4332] text-white"
                      : "text-[#5C6B63] hover:text-[#1C2420]"
                  }`}
                >
                  Area Trend
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode("bar")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    chartMode === "bar"
                      ? "bg-[#1B4332] text-white"
                      : "text-[#5C6B63] hover:text-[#1C2420]"
                  }`}
                >
                  Bar Compare
                </button>
              </div>
            </div>

            <div className="h-72 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] animate-pulse flex items-center justify-center text-xs font-medium text-[#5C6B63]">
                  Loading impact chart...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  {chartMode === "area" ? (
                    <AreaChart
                      data={liveWeeklySeries}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="ecoCo2Grad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#1B4332"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#1B4332"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                        <linearGradient
                          id="ecoDivertGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#40916C"
                            stopOpacity={0.26}
                          />
                          <stop
                            offset="95%"
                            stopColor="#40916C"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E5E8E2"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="week"
                        tick={{ fill: "#5C6B63", fontSize: 12 }}
                        axisLine={{ stroke: "#E5E8E2" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#5C6B63", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        unit=" kg"
                      />
                      <Tooltip
                        content={<CustomChartTooltip unitSuffix=" kg" />}
                      />
                      <Area
                        type="monotone"
                        dataKey="co2Kg"
                        name="CO2 Saved"
                        stroke="#1B4332"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#ecoCo2Grad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="divertedKg"
                        name="Waste Diverted"
                        stroke="#40916C"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#ecoDivertGrad)"
                      />
                    </AreaChart>
                  ) : (
                    <BarChart
                      data={liveWeeklySeries}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E5E8E2"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="week"
                        tick={{ fill: "#5C6B63", fontSize: 12 }}
                        axisLine={{ stroke: "#E5E8E2" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#5C6B63", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        unit=" kg"
                      />
                      <Tooltip
                        content={<CustomChartTooltip unitSuffix=" kg" />}
                      />
                      <Bar
                        dataKey="co2Kg"
                        name="CO2 Saved"
                        fill="#1B4332"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="divertedKg"
                        name="Waste Diverted"
                        fill="#40916C"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-[#E5E8E2] flex flex-wrap items-center gap-4 text-xs text-[#5C6B63]">
              <span className="inline-flex items-center gap-2 font-medium text-[#1C2420]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1B4332]" />
                CO2 Saved (kg)
              </span>
              <span className="inline-flex items-center gap-2 font-medium text-[#1C2420]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#40916C]" />
                Waste Diverted (kg)
              </span>
            </div>
          </Card>

          {/* Waste Stream Breakdown Donut */}
          <Card padding="lg" className="lg:col-span-5 flex flex-col">
            <div className="mb-3">
              <h2 className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]">
                Waste Stream Breakdown
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                Diverted mass across clean recycling, reuse, organics &amp;
                e-waste.
              </p>
            </div>

            <div className="relative h-56 w-full min-w-0">
              {!mounted ? (
                <div className="h-full w-full rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] animate-pulse flex items-center justify-center text-xs font-medium text-[#5C6B63]">
                  Loading stream chart...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={streamData}
                      dataKey="valueKg"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {streamData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={<CustomChartTooltip unitSuffix=" kg" />}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
              {mounted && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-extrabold text-[#1C2420] tabular-nums">
                    {totalStreamKg.toFixed(1)} kg
                  </span>
                  <span className="text-[11px] font-medium text-[#5C6B63]">
                    Tracked Total
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 space-y-2.5">
              {streamData.map((item) => {
                const pct =
                  totalStreamKg > 0
                    ? Math.round((item.valueKg / totalStreamKg) * 100)
                    : 0;
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-[#1C2420] truncate">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-semibold text-[#5C6B63] tabular-nums shrink-0">
                      {item.valueKg.toFixed(2)} kg ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Real-World Equivalency Cards */}
        <section aria-labelledby="equivalencies-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="equivalencies-heading"
              className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]"
            >
              Real-World Environmental Equivalencies
            </h2>
            <Badge variant="mint">Updates Live</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card padding="md" hover>
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Smartphones Charged
                  </p>
                  <p className="text-2xl font-extrabold text-[#1C2420] tabular-nums">
                    {smartphonesCharged.toLocaleString()}
                  </p>
                  <p className="text-xs text-[#5C6B63] leading-relaxed">
                    Equivalent clean energy saved from{" "}
                    {totalCo2SavedKg.toFixed(2)} kg CO2e avoided this week.
                  </p>
                </div>
              </div>
            </Card>

            <Card padding="md" hover>
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
                  <Trees className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Tree-Days Absorbed
                  </p>
                  <p className="text-2xl font-extrabold text-[#1C2420] tabular-nums">
                    {treeDaysAbsorbed.toLocaleString()} days
                  </p>
                  <p className="text-xs text-[#5C6B63] leading-relaxed">
                    Carbon sequestration equivalent of mature urban canopy
                    trees.
                  </p>
                </div>
              </div>
            </Card>

            <Card padding="md" hover>
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200/80">
                  <Package className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Landfill Liters Saved
                  </p>
                  <p className="text-2xl font-extrabold text-[#1C2420] tabular-nums">
                    {landfillLitersSaved.toLocaleString()} L
                  </p>
                  <p className="text-xs text-[#5C6B63] leading-relaxed">
                    Volumetric landfill space preserved by keeping{" "}
                    {totalWeightDivertedKg.toFixed(2)} kg in local circulation.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Neighborhood Circularity Leaderboard */}
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-[-0.015em] text-[#1C2420]">
                Neighborhood Circularity Leaderboard
              </h2>
              <p className="text-xs sm:text-sm text-[#5C6B63]">
                Simulated ward snapshot — your verified actions boost{" "}
                <span className="font-semibold text-[#1B4332]">
                  Greenwood Enclave
                </span>{" "}
                in real time.
              </p>
            </div>
            <Badge variant="forest">
              <BarChart3 className="h-3.5 w-3.5" />
              Sector 4 Ward Cohort
            </Badge>
          </div>

          <div className="space-y-3">
            {leaderboard.map((row, idx) => {
              const rank = idx + 1;
              return (
                <div
                  key={row.name}
                  className={`rounded-2xl border p-4 transition-colors ${
                    row.isUserNeighborhood
                      ? "bg-[#D8F3DC]/45 border-[#40916C]/45"
                      : "bg-[#F7F7F2]/60 border-[#E5E8E2]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums ${
                          rank === 1
                            ? "bg-[#1B4332] text-white"
                            : "bg-white border border-[#E5E8E2] text-[#1C2420]"
                        }`}
                      >
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#1C2420] flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                            {row.name}
                          </span>
                          {row.isUserNeighborhood && (
                            <Badge variant="forest">Your Neighborhood</Badge>
                          )}
                        </div>
                        <p className="text-xs text-[#5C6B63] mt-0.5 tabular-nums">
                          {row.households} active households &bull;{" "}
                          {row.karmaScore.toLocaleString()} community Eco-Karma
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 sm:text-right shrink-0">
                      <div>
                        <p className="text-xs text-[#5C6B63]">CO2 Avoided</p>
                        <p className="text-sm font-bold text-[#1B4332] tabular-nums">
                          {row.co2Kg.toFixed(1)} kg
                        </p>
                      </div>
                      <div className="w-28">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[#5C6B63]">Diversion</span>
                          <span className="font-bold text-[#1C2420] tabular-nums">
                            {row.diversionRatePct}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white border border-[#E5E8E2] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#40916C] transition-all duration-300"
                            style={{ width: `${row.diversionRatePct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
