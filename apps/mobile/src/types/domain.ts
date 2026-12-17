export type AccountType =
  | "household"
  | "gardener"
  | "artisan"
  | "ngo_school"
  | "recycler";

export type WasteCategoryCode = "GREEN" | "BLUE" | "RED";

export type ReusePotential = "HIGH" | "MEDIUM" | "LOW";

export type ListingType = "FREE_GIVEAWAY" | "LENDING" | "EXCHANGE";

export type ListingStatus =
  | "AVAILABLE"
  | "CLAIMED"
  | "RESERVED"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";

export type PickupPreference =
  | "APARTMENT_GATE"
  | "COMMON_AREA"
  | "PUBLIC_LANDMARK";

export type TransactionStatus =
  | "AVAILABLE"
  | "CLAIMED"
  | "PICKUP_SCHEDULED"
  | "HANDED_OVER"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";

export type RequestStatus = "OPEN" | "MATCHED" | "FULFILLED" | "EXPIRED" | "CANCELLED";

export type SearchRadiusMeters = 500 | 1000 | 2000 | 5000;

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  avatar_path: string | null;
  account_type: AccountType;
  role_verified: boolean;
  neighborhood_label: string | null;
  municipality_code: string;
  preferred_pickup_options: PickupPreference[];
  expo_push_token: string | null;
  location_permission_granted: boolean;
  created_at: string;
  updated_at: string;
}

export interface MunicipalRule {
  id: string;
  municipality_code: string;
  municipality_name: string;
  waste_category: WasteCategoryCode;
  bin_name: string;
  bin_color_hex: string;
  accepted_items: string[];
  prohibited_items: string[];
  preparation_notes: string;
  special_facility_guidance: string | null;
}

export interface ScanClassificationResult {
  id: string;
  user_id: string;
  image_path: string | null;
  barcode: string | null;
  ai_provider: string;
  ai_model: string;
  item_name: string;
  material: string;
  waste_category: WasteCategoryCode;
  confidence: number;
  contamination_observations: string[];
  preparation_instructions: string[];
  reuse_potential: ReusePotential;
  reuse_suggestions: string[];
  safety_warnings: string[];
  requires_user_confirmation: boolean;
  user_confirmed_category: WasteCategoryCode | null;
  estimated_weight_kg: number | null;
  municipal_rule?: MunicipalRule | null;
  created_at: string;
}

export interface ListingImage {
  id: string;
  listing_id: string;
  storage_path: string;
  signed_url?: string | null;
  sort_order: number;
}

export interface Listing {
  id: string;
  owner_id: string;
  owner_name?: string;
  owner_account_type?: AccountType;
  scan_id: string | null;
  title: string;
  description: string;
  category: string;
  material: string;
  quantity: string;
  condition: string;
  listing_type: ListingType;
  public_area_label: string;
  pickup_preference: PickupPreference;
  availability_notes: string | null;
  status: ListingStatus;
  estimated_weight_kg: number | null;
  approx_distance_meters?: number | null;
  images?: ListingImage[];
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface Claim {
  id: string;
  listing_id: string;
  claimer_id: string;
  status: "ACTIVE" | "CANCELLED" | "COMPLETED";
  pickup_preference: PickupPreference;
  scheduled_window: string | null;
  cancellation_reason: string | null;
  created_at: string;
}

export interface PickupTransaction {
  id: string;
  listing_id: string;
  claim_id: string;
  owner_id: string;
  claimer_id: string;
  status: TransactionStatus;
  pickup_preference: PickupPreference;
  handoff_point: string | null;
  scheduled_at: string | null;
  owner_confirmed_handover: boolean;
  owner_confirmed_at: string | null;
  claimer_confirmed_handover: boolean;
  claimer_confirmed_at: string | null;
  completed_at: string | null;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
  listing?: Pick<Listing, "id" | "title" | "category" | "public_area_label" | "listing_type" | "estimated_weight_kg">;
}

export interface CommunityRequest {
  id: string;
  requester_id: string;
  requester_name?: string;
  requester_account_type?: AccountType;
  title: string;
  description: string;
  category: string;
  required_quantity: number;
  fulfilled_quantity: number;
  neighborhood_label: string;
  search_radius_m: SearchRadiusMeters;
  approx_distance_meters?: number | null;
  expires_at: string;
  status: RequestStatus;
  created_at: string;
}

export interface RequestMatch {
  id: string;
  request_id: string;
  listing_id: string;
  match_score: number;
  status: "PENDING" | "ACCEPTED" | "DISMISSED";
  created_at: string;
  listing?: Listing;
}

export interface Conversation {
  id: string;
  listing_id: string | null;
  transaction_id: string | null;
  request_id: string | null;
  owner_id: string;
  participant_id: string;
  created_at: string;
  updated_at: string;
  other_party_name?: string;
  listing_title?: string;
  last_message?: string | null;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface EcoTransaction {
  id: string;
  user_id: string;
  transaction_id: string | null;
  tx_type:
    | "REUSE_HANDOVER"
    | "DONATION_FULFILLED"
    | "VERIFIED_DIVERSION"
    | "REWARD_REDEMPTION"
    | "REVERSAL";
  points_delta: number;
  estimated_weight_kg: number | null;
  idempotency_key: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  metric_key: string;
  threshold: number;
  badge_icon: string;
  unlocked_at?: string | null;
}

export interface RewardCatalogItem {
  id: string;
  title: string;
  partner_name: string;
  description: string;
  points_cost: number;
  stock_remaining: number;
  active: boolean;
}

export interface RewardRedemption {
  id: string;
  user_id: string;
  reward_id: string;
  eco_transaction_id: string;
  voucher_code: string;
  status: "ISSUED" | "USED" | "EXPIRED";
  created_at: string;
  reward?: RewardCatalogItem;
}

export interface ImpactSummary {
  measured_items_reused: number;
  measured_completed_exchanges: number;
  measured_waste_diverted_kg: number;
  estimated_co2_avoided_kg: number;
  neighborhood_active_listings: number;
  neighborhood_completed_exchanges: number;
  methodology_note: string;
}
