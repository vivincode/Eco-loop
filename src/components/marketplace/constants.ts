import { InNeedOrgType, ListingCategory } from "@/types/ecoloop";

export const LISTING_CATEGORIES: ListingCategory[] = [
  "Packaging & Boxes",
  "Glass & Jars",
  "Plastics & Containers",
  "Electronics & Cables",
  "Books & Stationery",
  "Garden & Compost",
  "Home & Craft",
];

export const ORG_TYPES: InNeedOrgType[] = [
  "NGO",
  "School",
  "Urban Garden",
  "Small Business",
];

export const RADIUS_OPTIONS = [0.5, 1, 2, 3, 5] as const;

export const PICKUP_SLOT_PRESETS = [
  "Today, 5:00 PM – 6:30 PM",
  "Today, 6:30 PM – 8:00 PM",
  "Tomorrow, 9:00 AM – 12:00 PM",
  "Tomorrow, 5:00 PM – 7:00 PM",
] as const;

export const CONDITION_PRESETS = [
  "Like New — Intact & Clean",
  "Clean & Sanitized",
  "Gently Used",
  "Fresh Today",
  "Working / Parts",
] as const;

export const SAMPLE_LISTING_PHOTOS: Array<{
  id: string;
  label: string;
  imageUrl: string;
  defaultCategory: ListingCategory;
}> = [
  {
    id: "cardboard",
    label: "Cardboard Box",
    imageUrl: "/demo-items/cardboard-box.svg",
    defaultCategory: "Packaging & Boxes",
  },
  {
    id: "glass-jar",
    label: "Glass Mason Jar",
    imageUrl: "/demo-items/glass-jar.svg",
    defaultCategory: "Glass & Jars",
  },
  {
    id: "kraft-mailers",
    label: "Kraft Mailers",
    imageUrl: "/demo-items/kraft-mailers.svg",
    defaultCategory: "Packaging & Boxes",
  },
  {
    id: "ceramic-pots",
    label: "Plant Pots",
    imageUrl: "/demo-items/ceramic-pots.svg",
    defaultCategory: "Garden & Compost",
  },
  {
    id: "books-bundle",
    label: "Books Bundle",
    imageUrl: "/demo-items/books-bundle.svg",
    defaultCategory: "Books & Stationery",
  },
  {
    id: "pet-bottle",
    label: "Clear PET Bottle",
    imageUrl: "/demo-items/pet-bottle.svg",
    defaultCategory: "Plastics & Containers",
  },
  {
    id: "coffee-grounds",
    label: "Coffee Grounds",
    imageUrl: "/demo-items/coffee-grounds.svg",
    defaultCategory: "Garden & Compost",
  },
  {
    id: "usb-cable",
    label: "USB-C Cable",
    imageUrl: "/demo-items/usb-cable.svg",
    defaultCategory: "Electronics & Cables",
  },
];

export function formatRelativeDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  const diffMs = Date.now() - parsed.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
