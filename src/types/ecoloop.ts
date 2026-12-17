export type WasteBinCategory =
  | "Dry Waste"
  | "Wet Waste"
  | "Hazardous"
  | "E-Waste"
  | "Reusable";

export type ReusePotential = "High" | "Medium" | "Low";

export type ListingStatus = "Available" | "Claimed" | "Picked Up";

export type ListingCategory =
  | "Packaging & Boxes"
  | "Glass & Jars"
  | "Plastics & Containers"
  | "Electronics & Cables"
  | "Books & Stationery"
  | "Garden & Compost"
  | "Home & Craft";

export type InNeedOrgType = "NGO" | "School" | "Urban Garden" | "Small Business";

export interface ScanSample {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  material: string;
  category: WasteBinCategory;
  binLabel: string;
  confidence: number;
  reusePotential: ReusePotential;
  weightKg: number;
  co2SavedKg: number;
  prepSteps: string[];
  reuseIdeas: string[];
  disposalTip: string;
  suggestedTitle: string;
  suggestedCategory: ListingCategory;
  suggestedCondition: string;
  suggestedKarma: number;
  keywords: string[];
}

export interface ScanResult {
  id: string;
  sampleId?: string;
  itemName: string;
  imageUrl: string;
  material: string;
  category: WasteBinCategory;
  binLabel: string;
  confidence: number;
  reusePotential: ReusePotential;
  weightKg: number;
  co2SavedKg: number;
  prepSteps: string[];
  reuseIdeas: string[];
  disposalTip: string;
  suggestedTitle: string;
  suggestedCategory: ListingCategory;
  suggestedCondition: string;
  suggestedKarma: number;
  timestamp: string;
  isSimulated: true;
  sortLogged?: boolean;
  listedForReuse?: boolean;
}

export interface MarketplaceListing {
  id: string;
  title: string;
  description: string;
  category: ListingCategory;
  condition: string;
  quantity: string;
  imageUrl: string;
  ownerId: string;
  ownerName: string;
  ownerNeighborhood: string;
  distanceKm: number;
  pickupLandmark: string;
  pickupWindow: string;
  status: ListingStatus;
  ecoKarmaValue: number;
  createdAt: string;
  claimedById?: string;
  claimedByName?: string;
  claimedAt?: string;
  pickupSlot?: string;
  pickupCode?: string;
  pickupConfirmedAt?: string;
  fromScanId?: string;
  tags: string[];
}

export interface InNeedRequest {
  id: string;
  title: string;
  orgName: string;
  orgType: InNeedOrgType;
  description: string;
  category: ListingCategory;
  quantityNeeded: number;
  quantityFulfilled: number;
  distanceKm: number;
  urgency: "Urgent" | "This Week" | "Ongoing";
  neighborhood: string;
  createdAt: string;
  keywords: string[];
  pledgedListingIds: string[];
}

export interface KarmaTransaction {
  id: string;
  actionKey: string;
  type: "Segregation" | "Reuse Handoff" | "In-Need Fulfillment" | "Bonus";
  title: string;
  points: number;
  co2SavedKg: number;
  weightDivertedKg: number;
  timestamp: string;
}

export interface RewardPerk {
  id: string;
  title: string;
  partner: string;
  costKarma: number;
  category: string;
  description: string;
  badgeText: string;
  redeemed: boolean;
  redeemedCode?: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  iconName: "leaf" | "recycle" | "package" | "sparkles" | "heart" | "award";
  target: number;
  current: number;
  unlocked: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  neighborhood: string;
  radiusKm: number;
  priorities: string[];
  avatarInitials: string;
  joinedAt: string;
  onboarded: boolean;
  notificationsEnabled: boolean;
  isAuthenticated: boolean;
}

export interface EcoLoopState {
  user: UserProfile;
  scans: ScanResult[];
  activeScanId: string | null;
  listings: MarketplaceListing[];
  inNeedRequests: InNeedRequest[];
  karmaTransactions: KarmaTransaction[];
  rewards: RewardPerk[];
  draftListingFromScanId: string | null;
  demoModeBannerOpen: boolean;
}
