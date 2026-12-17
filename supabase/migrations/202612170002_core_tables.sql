-- EcoLoop Core Relational & PostGIS Schema (19 Domain Tables + Rate Limit Helper)
-- Migration: 202612170002_core_tables.sql

-- 1. profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  avatar_path text,
  account_type public.account_type NOT NULL DEFAULT 'household',
  role_verified boolean NOT NULL DEFAULT false,
  approx_location geography(Point, 4326),
  neighborhood_label text,
  municipality_code text NOT NULL DEFAULT 'DEFAULT_URBAN',
  preferred_pickup_options public.pickup_preference[] NOT NULL DEFAULT ARRAY['APARTMENT_GATE']::public.pickup_preference[],
  expo_push_token text,
  location_permission_granted boolean NOT NULL DEFAULT false,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_approx_location
  ON public.profiles USING GIST (approx_location);
CREATE INDEX IF NOT EXISTS idx_profiles_municipality
  ON public.profiles (municipality_code)
  WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_profiles_account_type
  ON public.profiles (account_type)
  WHERE is_deleted = false;

-- 2. waste_categories
CREATE TABLE IF NOT EXISTS public.waste_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code public.waste_category_code NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  color_hex text NOT NULL CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  icon_name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. municipal_rules
CREATE TABLE IF NOT EXISTS public.municipal_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_code text NOT NULL,
  municipality_name text NOT NULL,
  waste_category public.waste_category_code NOT NULL REFERENCES public.waste_categories(code) ON UPDATE CASCADE,
  bin_name text NOT NULL,
  bin_color_hex text NOT NULL CHECK (bin_color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  accepted_items text[] NOT NULL DEFAULT '{}',
  prohibited_items text[] NOT NULL DEFAULT '{}',
  preparation_notes text NOT NULL,
  special_facility_guidance text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (municipality_code, waste_category)
);

CREATE INDEX IF NOT EXISTS idx_municipal_rules_lookup
  ON public.municipal_rules (municipality_code, waste_category);

-- 4. scan_history
CREATE TABLE IF NOT EXISTS public.scan_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_path text,
  barcode text,
  ai_provider text NOT NULL,
  ai_model text NOT NULL,
  item_name text NOT NULL CHECK (char_length(trim(item_name)) > 0),
  material text NOT NULL,
  waste_category public.waste_category_code NOT NULL,
  confidence numeric(4,3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  contamination_observations text[] NOT NULL DEFAULT '{}',
  preparation_instructions text[] NOT NULL DEFAULT '{}',
  reuse_potential public.reuse_potential NOT NULL,
  reuse_suggestions text[] NOT NULL DEFAULT '{}',
  safety_warnings text[] NOT NULL DEFAULT '{}',
  requires_user_confirmation boolean NOT NULL DEFAULT false,
  user_confirmed_category public.waste_category_code,
  estimated_weight_kg numeric(8,3) CHECK (estimated_weight_kg IS NULL OR estimated_weight_kg >= 0),
  municipal_rule_id uuid REFERENCES public.municipal_rules(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (image_path IS NOT NULL OR barcode IS NOT NULL OR char_length(trim(item_name)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_scan_history_user_created
  ON public.scan_history (user_id, created_at DESC);

-- 5. listings
CREATE TABLE IF NOT EXISTS public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scan_id uuid REFERENCES public.scan_history(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (char_length(trim(category)) > 0),
  material text NOT NULL DEFAULT 'Mixed',
  quantity text NOT NULL DEFAULT '1',
  condition text NOT NULL DEFAULT 'Good',
  listing_type public.listing_type NOT NULL DEFAULT 'FREE_GIVEAWAY',
  approx_location geography(Point, 4326) NOT NULL,
  public_area_label text NOT NULL CHECK (char_length(trim(public_area_label)) > 0),
  pickup_preference public.pickup_preference NOT NULL DEFAULT 'APARTMENT_GATE',
  availability_notes text,
  status public.listing_status NOT NULL DEFAULT 'AVAILABLE',
  estimated_weight_kg numeric(8,3) CHECK (estimated_weight_kg IS NULL OR estimated_weight_kg >= 0),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_listings_approx_location
  ON public.listings USING GIST (approx_location);
CREATE INDEX IF NOT EXISTS idx_listings_status_created
  ON public.listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_owner_status
  ON public.listings (owner_id, status);
CREATE INDEX IF NOT EXISTS idx_listings_category_type
  ON public.listings (category, listing_type)
  WHERE status = 'AVAILABLE';

-- 6. listing_images
CREATE TABLE IF NOT EXISTS public.listing_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  storage_path text NOT NULL CHECK (char_length(trim(storage_path)) > 0),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, sort_order)
);

CREATE INDEX IF NOT EXISTS idx_listing_images_listing_sort
  ON public.listing_images (listing_id, sort_order);

-- 7. claims (partial unique index ensures at most 1 ACTIVE claim per listing)
CREATE TABLE IF NOT EXISTS public.claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  claimer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CANCELLED', 'COMPLETED')),
  pickup_preference public.pickup_preference NOT NULL DEFAULT 'APARTMENT_GATE',
  scheduled_window text,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_one_active_per_listing
  ON public.claims (listing_id)
  WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_claims_claimer_status
  ON public.claims (claimer_id, status, created_at DESC);

-- 8. pickup_transactions
CREATE TABLE IF NOT EXISTS public.pickup_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  claim_id uuid NOT NULL UNIQUE REFERENCES public.claims(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  claimer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.transaction_status NOT NULL DEFAULT 'CLAIMED',
  pickup_preference public.pickup_preference NOT NULL DEFAULT 'APARTMENT_GATE',
  handoff_point text,
  scheduled_at timestamptz,
  owner_confirmed_handover boolean NOT NULL DEFAULT false,
  owner_confirmed_at timestamptz,
  claimer_confirmed_handover boolean NOT NULL DEFAULT false,
  claimer_confirmed_at timestamptz,
  completed_at timestamptz,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_id <> claimer_id),
  CHECK (
    status <> 'COMPLETED'
    OR (owner_confirmed_handover = true AND claimer_confirmed_handover = true AND completed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_pickup_transactions_owner
  ON public.pickup_transactions (owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pickup_transactions_claimer
  ON public.pickup_transactions (claimer_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pickup_transactions_listing
  ON public.pickup_transactions (listing_id);

-- 9. requests (In-Need reverse marketplace)
CREATE TABLE IF NOT EXISTS public.requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (char_length(trim(category)) > 0),
  required_quantity integer NOT NULL DEFAULT 1 CHECK (required_quantity > 0),
  fulfilled_quantity integer NOT NULL DEFAULT 0 CHECK (fulfilled_quantity >= 0 AND fulfilled_quantity <= required_quantity),
  approx_location geography(Point, 4326) NOT NULL,
  neighborhood_label text NOT NULL CHECK (char_length(trim(neighborhood_label)) > 0),
  search_radius_m integer NOT NULL DEFAULT 2000 CHECK (search_radius_m IN (500, 1000, 2000, 5000)),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  status public.request_status NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_requests_approx_location
  ON public.requests USING GIST (approx_location);
CREATE INDEX IF NOT EXISTS idx_requests_status_created
  ON public.requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_requester
  ON public.requests (requester_id, status);

-- 10. request_matches
CREATE TABLE IF NOT EXISTS public.request_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  match_score numeric(5,4) NOT NULL DEFAULT 0 CHECK (match_score >= 0 AND match_score <= 1),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'DISMISSED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_request_matches_request_status
  ON public.request_matches (request_id, status, match_score DESC);
CREATE INDEX IF NOT EXISTS idx_request_matches_listing
  ON public.request_matches (listing_id);

-- 11. conversations
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  transaction_id uuid UNIQUE REFERENCES public.pickup_transactions(id) ON DELETE SET NULL,
  request_id uuid REFERENCES public.requests(id) ON DELETE SET NULL,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_id <> participant_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated
  ON public.conversations (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_participant_updated
  ON public.conversations (participant_id, updated_at DESC);

-- 12. messages
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at ASC);

-- 13. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (char_length(trim(type)) > 0),
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  body text NOT NULL CHECK (char_length(trim(body)) > 0),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON public.notifications (user_id)
  WHERE read_at IS NULL;

-- 14. eco_transactions (append-only Eco-Karma ledger)
CREATE TABLE IF NOT EXISTS public.eco_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id uuid REFERENCES public.pickup_transactions(id) ON DELETE SET NULL,
  tx_type public.eco_tx_type NOT NULL,
  points_delta integer NOT NULL CHECK (points_delta <> 0),
  estimated_weight_kg numeric(8,3) CHECK (estimated_weight_kg IS NULL OR estimated_weight_kg >= 0),
  idempotency_key text NOT NULL UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_eco_transactions_user_created
  ON public.eco_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_eco_transactions_tx_id
  ON public.eco_transactions (transaction_id)
  WHERE transaction_id IS NOT NULL;

-- 15. achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  metric_key text NOT NULL,
  threshold integer NOT NULL CHECK (threshold > 0),
  badge_icon text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 16. user_achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id uuid NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user
  ON public.user_achievements (user_id, unlocked_at DESC);

-- 17. reward_catalog
CREATE TABLE IF NOT EXISTS public.reward_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  partner_name text NOT NULL,
  description text NOT NULL,
  points_cost integer NOT NULL CHECK (points_cost > 0),
  stock_remaining integer NOT NULL CHECK (stock_remaining >= 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_catalog_active
  ON public.reward_catalog (active, points_cost);

-- 18. reward_redemptions
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_id uuid NOT NULL REFERENCES public.reward_catalog(id) ON DELETE RESTRICT,
  eco_transaction_id uuid NOT NULL UNIQUE REFERENCES public.eco_transactions(id) ON DELETE RESTRICT,
  voucher_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'USED', 'EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reward_redemptions_user_created
  ON public.reward_redemptions (user_id, created_at DESC);

-- 19. reports
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('LISTING', 'USER', 'TRANSACTION', 'REQUEST', 'MESSAGE')),
  target_id uuid NOT NULL,
  transaction_id uuid REFERENCES public.pickup_transactions(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 2 AND 240),
  details text,
  status public.report_status NOT NULL DEFAULT 'OPEN',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_reporter
  ON public.reports (reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_status
  ON public.reports (status, created_at DESC);

-- 20. api_rate_limits (Edge Function sliding-window rate limit helper)
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window
  ON public.api_rate_limits (user_id, endpoint, created_at DESC);
