import { KarmaTransaction, ScanResult } from "@/types/ecoloop";

export interface KarmaTierInfo {
  name: "Seedling" | "Eco Steward" | "Circular Champion";
  minPoints: number;
  nextThreshold: number | null;
  nextTierName: string | null;
  progressPct: number;
  pointsToNext: number;
  tagline: string;
}

export function getKarmaTier(totalKarma: number): KarmaTierInfo {
  if (totalKarma < 150) {
    const progressPct = Math.min(100, Math.round((totalKarma / 150) * 100));
    return {
      name: "Seedling",
      minPoints: 0,
      nextThreshold: 150,
      nextTierName: "Eco Steward",
      progressPct,
      pointsToNext: Math.max(0, 150 - totalKarma),
      tagline: "Building daily clean-sorting & local reuse habits.",
    };
  }

  if (totalKarma < 300) {
    const span = 300 - 150;
    const progressPct = Math.min(
      100,
      Math.round(((totalKarma - 150) / span) * 100)
    );
    return {
      name: "Eco Steward",
      minPoints: 150,
      nextThreshold: 300,
      nextTierName: "Circular Champion",
      progressPct,
      pointsToNext: Math.max(0, 300 - totalKarma),
      tagline: "Keeping reusable materials circulating within your block.",
    };
  }

  return {
    name: "Circular Champion",
    minPoints: 300,
    nextThreshold: null,
    nextTierName: null,
    progressPct: 100,
    pointsToNext: 0,
    tagline: "Top neighborhood circularity leader — mentoring hyperlocal loops.",
  };
}

export const KARMA_TIERS: Array<{
  name: KarmaTierInfo["name"];
  range: string;
  min: number;
}> = [
  { name: "Seedling", range: "0 – 149 pts", min: 0 },
  { name: "Eco Steward", range: "150 – 299 pts", min: 150 },
  { name: "Circular Champion", range: "300+ pts", min: 300 },
];

/**
 * Deterministic UTC-based date formatter so SSR and client hydration never diverge.
 */
export function formatLedgerTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recent";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

export interface StreamBreakdownEntry {
  name: string;
  valueKg: number;
  color: string;
}

export function computeWasteStreamBreakdown(
  transactions: KarmaTransaction[],
  scans: ScanResult[]
): StreamBreakdownEntry[] {
  let dryKg = 0;
  let reuseKg = 0;
  let wetKg = 0;
  let ewasteHazKg = 0;

  for (const tx of transactions) {
    if (tx.type === "Reuse Handoff" || tx.type === "In-Need Fulfillment") {
      reuseKg += tx.weightDivertedKg;
      continue;
    }

    const lower = tx.title.toLowerCase();
    if (
      lower.includes("battery") ||
      lower.includes("batteries") ||
      lower.includes("usb") ||
      lower.includes("cable") ||
      lower.includes("hazard") ||
      lower.includes("e-waste")
    ) {
      ewasteHazKg += tx.weightDivertedKg;
    } else if (
      lower.includes("coffee") ||
      lower.includes("compost") ||
      lower.includes("wet") ||
      lower.includes("organic")
    ) {
      wetKg += tx.weightDivertedKg;
    } else {
      dryKg += tx.weightDivertedKg;
    }
  }

  // Include live unlogged scan weights lightly if not already in transactions so scans feel responsive
  for (const scan of scans) {
    if (scan.sortLogged || scan.listedForReuse) continue;
    const bonusWeight = Number((scan.weightKg * 0.25).toFixed(2));
    if (scan.category === "Wet Waste") wetKg += bonusWeight;
    else if (scan.category === "Hazardous" || scan.category === "E-Waste") {
      ewasteHazKg += bonusWeight;
    } else if (scan.category === "Reusable") reuseKg += bonusWeight;
    else dryKg += bonusWeight;
  }

  // Add modest multi-week household baseline so all 4 streams appear clearly on initial load
  const entries: StreamBreakdownEntry[] = [
    {
      name: "Reuse Handoffs",
      valueKg: Number((reuseKg + 1.8).toFixed(2)),
      color: "#1B4332",
    },
    {
      name: "Dry Waste",
      valueKg: Number((dryKg + 2.4).toFixed(2)),
      color: "#40916C",
    },
    {
      name: "Wet Compost",
      valueKg: Number((wetKg + 1.35).toFixed(2)),
      color: "#74C69D",
    },
    {
      name: "E-Waste & Hazardous",
      valueKg: Number((ewasteHazKg + 0.45).toFixed(2)),
      color: "#D97706",
    },
  ];

  return entries;
}
