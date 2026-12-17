-- EcoLoop Triggers, Spatial RPCs & Atomic SECURITY DEFINER Transactions
-- Migration: 202612170004_functions_and_triggers.sql

-- ============================================================================
-- 1. Generic updated_at Trigger Function & Attachment
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'waste_categories',
    'municipal_rules',
    'scan_history',
    'listings',
    'listing_images',
    'claims',
    'pickup_transactions',
    'requests',
    'request_matches',
    'conversations',
    'messages',
    'notifications',
    'eco_transactions',
    'achievements',
    'user_achievements',
    'reward_catalog',
    'reward_redemptions',
    'reports'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl,
      tbl
    );
  END LOOP;
END
$$;

-- ============================================================================
-- 2. Profile Role-Verification Guard & Auth Signup Trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    -- Clients may never self-verify privileged roles or un-delete deleted profiles
    NEW.role_verified := OLD.role_verified;
    IF OLD.is_deleted = true AND NEW.is_deleted = false THEN
      RAISE EXCEPTION 'FORBIDDEN: Cannot restore a deleted profile'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_sensitive ON public.profiles;
CREATE TRIGGER trg_profiles_guard_sensitive
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    account_type,
    role_verified
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    'household'::public.account_type,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 3. Privacy-Preserving Spatial Helpers & PostGIS Discovery RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.snap_geography_250m(
  lat double precision,
  lng double precision
)
RETURNS geography
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_snapped_lat double precision;
  v_snapped_lng double precision;
BEGIN
  IF lat IS NULL OR lng IS NULL OR lat < -90 OR lat > 90 OR lng < -180 OR lng > 180 THEN
    RAISE EXCEPTION 'INVALID_COORDINATES: Latitude/longitude out of valid range'
      USING ERRCODE = '22023';
  END IF;

  -- ~0.00225 deg ~= 250m grid snapping to prevent exact home coordinate storage
  v_snapped_lat := round(lat / 0.00225) * 0.00225;
  v_snapped_lng := round(lng / 0.00225) * 0.00225;

  RETURN ST_SetSRID(ST_MakePoint(v_snapped_lng, v_snapped_lat), 4326)::geography;
END;
$$;

REVOKE ALL ON FUNCTION public.snap_geography_250m(double precision, double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.snap_geography_250m(double precision, double precision) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nearby_listings_geo(
  lat double precision,
  lng double precision,
  radius_m integer DEFAULT 2000,
  p_category text DEFAULT NULL,
  p_listing_type text DEFAULT NULL,
  p_query text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  owner_id uuid,
  owner_name text,
  owner_account_type public.account_type,
  scan_id uuid,
  title text,
  description text,
  category text,
  material text,
  quantity text,
  condition text,
  listing_type public.listing_type,
  public_area_label text,
  pickup_preference public.pickup_preference,
  availability_notes text,
  status public.listing_status,
  estimated_weight_kg numeric,
  approx_distance_meters integer,
  expires_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_origin geography;
  v_radius_m integer;
  v_query text;
BEGIN
  IF lat IS NULL OR lng IS NULL OR lat < -90 OR lat > 90 OR lng < -180 OR lng > 180 THEN
    RAISE EXCEPTION 'INVALID_COORDINATES: Valid latitude and longitude are required'
      USING ERRCODE = '22023';
  END IF;

  v_radius_m := LEAST(GREATEST(COALESCE(radius_m, 2000), 100), 10000);
  v_origin := ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;
  v_query := NULLIF(trim(COALESCE(p_query, '')), '');

  RETURN QUERY
  SELECT
    l.id,
    l.owner_id,
    p.full_name AS owner_name,
    p.account_type AS owner_account_type,
    l.scan_id,
    l.title,
    l.description,
    l.category,
    l.material,
    l.quantity,
    l.condition,
    l.listing_type,
    l.public_area_label,
    l.pickup_preference,
    l.availability_notes,
    l.status,
    l.estimated_weight_kg,
    (ROUND(ST_Distance(l.approx_location, v_origin)::numeric / 100.0) * 100)::integer AS approx_distance_meters,
    l.expires_at,
    l.created_at,
    l.updated_at
  FROM public.listings l
  JOIN public.profiles p ON p.id = l.owner_id
  WHERE l.status = 'AVAILABLE'
    AND l.expires_at > now()
    AND p.is_deleted = false
    AND ST_DWithin(l.approx_location, v_origin, v_radius_m)
    AND (p_category IS NULL OR trim(p_category) = '' OR lower(l.category) = lower(trim(p_category)))
    AND (p_listing_type IS NULL OR trim(p_listing_type) = '' OR l.listing_type::text = upper(trim(p_listing_type)))
    AND (
      v_query IS NULL
      OR l.title ILIKE '%' || v_query || '%'
      OR l.description ILIKE '%' || v_query || '%'
      OR l.material ILIKE '%' || v_query || '%'
      OR l.category ILIKE '%' || v_query || '%'
    )
  ORDER BY ST_Distance(l.approx_location, v_origin) ASC, l.created_at DESC
  LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.nearby_listings_geo(double precision, double precision, integer, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nearby_listings_geo(double precision, double precision, integer, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nearby_requests_geo(
  lat double precision,
  lng double precision,
  radius_m integer DEFAULT 2000,
  p_category text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  requester_id uuid,
  requester_name text,
  requester_account_type public.account_type,
  title text,
  description text,
  category text,
  required_quantity integer,
  fulfilled_quantity integer,
  neighborhood_label text,
  search_radius_m integer,
  approx_distance_meters integer,
  expires_at timestamptz,
  status public.request_status,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_origin geography;
  v_radius_m integer;
BEGIN
  IF lat IS NULL OR lng IS NULL OR lat < -90 OR lat > 90 OR lng < -180 OR lng > 180 THEN
    RAISE EXCEPTION 'INVALID_COORDINATES: Valid latitude and longitude are required'
      USING ERRCODE = '22023';
  END IF;

  v_radius_m := LEAST(GREATEST(COALESCE(radius_m, 2000), 100), 10000);
  v_origin := ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography;

  RETURN QUERY
  SELECT
    r.id,
    r.requester_id,
    p.full_name AS requester_name,
    p.account_type AS requester_account_type,
    r.title,
    r.description,
    r.category,
    r.required_quantity,
    r.fulfilled_quantity,
    r.neighborhood_label,
    r.search_radius_m,
    (ROUND(ST_Distance(r.approx_location, v_origin)::numeric / 100.0) * 100)::integer AS approx_distance_meters,
    r.expires_at,
    r.status,
    r.created_at
  FROM public.requests r
  JOIN public.profiles p ON p.id = r.requester_id
  WHERE r.status IN ('OPEN', 'MATCHED')
    AND r.expires_at > now()
    AND p.is_deleted = false
    AND ST_DWithin(r.approx_location, v_origin, v_radius_m)
    AND (p_category IS NULL OR trim(p_category) = '' OR lower(r.category) = lower(trim(p_category)))
  ORDER BY ST_Distance(r.approx_location, v_origin) ASC, r.created_at DESC
  LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.nearby_requests_geo(double precision, double precision, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nearby_requests_geo(double precision, double precision, integer, text) TO authenticated, service_role;

-- ============================================================================
-- 4. Atomic Claim & Cancel RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.claim_listing_atomic(
  p_listing_id uuid,
  p_pickup_preference public.pickup_preference DEFAULT 'APARTMENT_GATE',
  p_scheduled_window text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claimer_id uuid;
  v_listing public.listings%ROWTYPE;
  v_claim public.claims%ROWTYPE;
  v_tx public.pickup_transactions%ROWTYPE;
  v_conv public.conversations%ROWTYPE;
BEGIN
  v_claimer_id := auth.uid();
  IF v_claimer_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Listing does not exist'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.owner_id = v_claimer_id THEN
    RAISE EXCEPTION 'SELF_CLAIM_FORBIDDEN: Owners cannot claim their own listing'
      USING ERRCODE = '42501';
  END IF;

  IF v_listing.status <> 'AVAILABLE' OR v_listing.expires_at <= now() THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Listing is no longer available to claim'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.listings
  SET status = 'CLAIMED',
      updated_at = now()
  WHERE id = p_listing_id;

  INSERT INTO public.claims (
    listing_id,
    claimer_id,
    status,
    pickup_preference,
    scheduled_window
  )
  VALUES (
    p_listing_id,
    v_claimer_id,
    'ACTIVE',
    COALESCE(p_pickup_preference, v_listing.pickup_preference),
    NULLIF(trim(COALESCE(p_scheduled_window, '')), '')
  )
  RETURNING * INTO v_claim;

  INSERT INTO public.pickup_transactions (
    listing_id,
    claim_id,
    owner_id,
    claimer_id,
    status,
    pickup_preference,
    handoff_point
  )
  VALUES (
    p_listing_id,
    v_claim.id,
    v_listing.owner_id,
    v_claimer_id,
    'CLAIMED',
    v_claim.pickup_preference,
    v_listing.public_area_label
  )
  RETURNING * INTO v_tx;

  INSERT INTO public.conversations (
    listing_id,
    transaction_id,
    owner_id,
    participant_id
  )
  VALUES (
    p_listing_id,
    v_tx.id,
    v_listing.owner_id,
    v_claimer_id
  )
  RETURNING * INTO v_conv;

  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    body,
    data
  )
  VALUES (
    v_listing.owner_id,
    'LISTING_CLAIMED',
    'Your item was claimed',
    format('A neighbor claimed "%s". Coordinate pickup in chat.', v_listing.title),
    jsonb_build_object(
      'listing_id', p_listing_id,
      'claim_id', v_claim.id,
      'transaction_id', v_tx.id,
      'conversation_id', v_conv.id
    )
  );

  RETURN jsonb_build_object(
    'claim', row_to_json(v_claim)::jsonb,
    'transaction', row_to_json(v_tx)::jsonb,
    'conversation_id', v_conv.id,
    'listing_id', p_listing_id,
    'status', 'CLAIMED'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_listing_atomic(uuid, public.pickup_preference, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_listing_atomic(uuid, public.pickup_preference, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_claim_atomic(
  p_transaction_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_tx public.pickup_transactions%ROWTYPE;
  v_listing public.listings%ROWTYPE;
  v_next_listing_status public.listing_status;
  v_other_party uuid;
  v_clean_reason text;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_tx
  FROM public.pickup_transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Pickup transaction not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_actor_id NOT IN (v_tx.owner_id, v_tx.claimer_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only transaction participants may cancel'
      USING ERRCODE = '42501';
  END IF;

  IF v_tx.status NOT IN ('CLAIMED', 'PICKUP_SCHEDULED', 'HANDED_OVER') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Cannot cancel transaction in status %', v_tx.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
  INTO v_listing
  FROM public.listings
  WHERE id = v_tx.listing_id
  FOR UPDATE;

  v_clean_reason := NULLIF(trim(COALESCE(p_reason, '')), '');

  UPDATE public.pickup_transactions
  SET status = 'CANCELLED',
      cancellation_reason = v_clean_reason,
      updated_at = now()
  WHERE id = p_transaction_id
  RETURNING * INTO v_tx;

  UPDATE public.claims
  SET status = 'CANCELLED',
      cancellation_reason = v_clean_reason,
      updated_at = now()
  WHERE id = v_tx.claim_id;

  IF FOUND THEN
    v_next_listing_status := CASE
      WHEN v_listing.expires_at > now() THEN 'AVAILABLE'::public.listing_status
      ELSE 'EXPIRED'::public.listing_status
    END;

    UPDATE public.listings
    SET status = v_next_listing_status,
        updated_at = now()
    WHERE id = v_tx.listing_id;
  END IF;

  v_other_party := CASE
    WHEN v_actor_id = v_tx.owner_id THEN v_tx.claimer_id
    ELSE v_tx.owner_id
  END;

  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    body,
    data
  )
  VALUES (
    v_other_party,
    'CLAIM_CANCELLED',
    'Pickup cancelled',
    format('The pickup for "%s" was cancelled.', COALESCE(v_listing.title, 'item')),
    jsonb_build_object(
      'transaction_id', v_tx.id,
      'listing_id', v_tx.listing_id,
      'reason', v_clean_reason
    )
  );

  RETURN jsonb_build_object(
    'transaction', row_to_json(v_tx)::jsonb,
    'completed', false,
    'eco_karma_awarded', 0,
    'listing_status', v_next_listing_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_claim_atomic(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_claim_atomic(uuid, text) TO authenticated, service_role;

-- ============================================================================
-- 5. Achievement Evaluator, Dual-Party Handover Completion & Reward Redemption
-- ============================================================================
CREATE OR REPLACE FUNCTION public.evaluate_user_achievements(p_user_id uuid)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_completed_exchanges integer;
  v_items_given integer;
  v_eco_karma_total integer;
  v_waste_diverted_kg numeric;
  v_scans_logged integer;
  v_ngo_donations integer;
  v_ach record;
  v_metric_val numeric;
  v_unlocked uuid[] := ARRAY[]::uuid[];
  v_inserted_id uuid;
BEGIN
  SELECT count(*)::integer
  INTO v_completed_exchanges
  FROM public.pickup_transactions
  WHERE status = 'COMPLETED'
    AND (owner_id = p_user_id OR claimer_id = p_user_id);

  SELECT count(*)::integer
  INTO v_items_given
  FROM public.pickup_transactions
  WHERE status = 'COMPLETED'
    AND owner_id = p_user_id;

  SELECT
    COALESCE(sum(points_delta) FILTER (WHERE points_delta > 0), 0)::integer,
    COALESCE(sum(estimated_weight_kg) FILTER (WHERE points_delta > 0), 0),
    count(*) FILTER (WHERE tx_type = 'DONATION_FULFILLED')::integer
  INTO v_eco_karma_total, v_waste_diverted_kg, v_ngo_donations
  FROM public.eco_transactions
  WHERE user_id = p_user_id;

  SELECT count(*)::integer
  INTO v_scans_logged
  FROM public.scan_history
  WHERE user_id = p_user_id;

  FOR v_ach IN
    SELECT id, code, title, metric_key, threshold
    FROM public.achievements
  LOOP
    v_metric_val := CASE v_ach.metric_key
      WHEN 'completed_exchanges' THEN v_completed_exchanges
      WHEN 'items_given' THEN v_items_given
      WHEN 'eco_karma_total' THEN v_eco_karma_total
      WHEN 'waste_diverted_kg' THEN v_waste_diverted_kg
      WHEN 'scans_logged' THEN v_scans_logged
      WHEN 'ngo_donations' THEN v_ngo_donations
      ELSE 0
    END;

    IF v_metric_val >= v_ach.threshold THEN
      v_inserted_id := NULL;
      INSERT INTO public.user_achievements (user_id, achievement_id)
      VALUES (p_user_id, v_ach.id)
      ON CONFLICT (user_id, achievement_id) DO NOTHING
      RETURNING achievement_id INTO v_inserted_id;

      IF v_inserted_id IS NOT NULL THEN
        v_unlocked := array_append(v_unlocked, v_inserted_id);
        INSERT INTO public.notifications (
          user_id,
          type,
          title,
          body,
          data
        )
        VALUES (
          p_user_id,
          'ACHIEVEMENT_UNLOCKED',
          'Milestone Unlocked!',
          format('You unlocked the "%s" badge.', v_ach.title),
          jsonb_build_object(
            'achievement_id', v_ach.id,
            'code', v_ach.code
          )
        );
      END IF;
    END IF;
  END LOOP;

  RETURN v_unlocked;
END;
$$;

REVOKE ALL ON FUNCTION public.evaluate_user_achievements(uuid) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.evaluate_user_achievements(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_handover_atomic(
  p_transaction_id uuid,
  p_actor_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx public.pickup_transactions%ROWTYPE;
  v_listing public.listings%ROWTYPE;
  v_claimer_account_type public.account_type;
  v_owner_confirmed boolean;
  v_claimer_confirmed boolean;
  v_owner_confirmed_at timestamptz;
  v_claimer_confirmed_at timestamptz;
  v_both_confirmed boolean;
  v_tx_type public.eco_tx_type;
  v_owner_points integer := 0;
  v_claimer_points integer := 0;
  v_weight_kg numeric(8,3);
  v_other_party uuid;
  v_awarded_for_actor integer := 0;
BEGIN
  IF p_actor_id IS NULL OR (auth.uid() IS NOT NULL AND auth.uid() <> p_actor_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Invalid actor identity'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_tx
  FROM public.pickup_transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Pickup transaction not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_actor_id NOT IN (v_tx.owner_id, v_tx.claimer_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not a participant of this transaction'
      USING ERRCODE = '42501';
  END IF;

  IF v_tx.status NOT IN ('CLAIMED', 'PICKUP_SCHEDULED', 'HANDED_OVER') THEN
    RAISE EXCEPTION 'INVALID_TRANSITION: Transaction cannot be confirmed from status %', v_tx.status
      USING ERRCODE = 'P0001';
  END IF;

  v_owner_confirmed := v_tx.owner_confirmed_handover OR (p_actor_id = v_tx.owner_id);
  v_claimer_confirmed := v_tx.claimer_confirmed_handover OR (p_actor_id = v_tx.claimer_id);

  v_owner_confirmed_at := CASE
    WHEN v_tx.owner_confirmed_at IS NOT NULL THEN v_tx.owner_confirmed_at
    WHEN p_actor_id = v_tx.owner_id THEN now()
    ELSE NULL
  END;

  v_claimer_confirmed_at := CASE
    WHEN v_tx.claimer_confirmed_at IS NOT NULL THEN v_tx.claimer_confirmed_at
    WHEN p_actor_id = v_tx.claimer_id THEN now()
    ELSE NULL
  END;

  v_both_confirmed := v_owner_confirmed AND v_claimer_confirmed;

  IF NOT v_both_confirmed THEN
    UPDATE public.pickup_transactions
    SET status = 'HANDED_OVER',
        owner_confirmed_handover = v_owner_confirmed,
        owner_confirmed_at = v_owner_confirmed_at,
        claimer_confirmed_handover = v_claimer_confirmed,
        claimer_confirmed_at = v_claimer_confirmed_at,
        updated_at = now()
    WHERE id = p_transaction_id
    RETURNING * INTO v_tx;

    v_other_party := CASE
      WHEN p_actor_id = v_tx.owner_id THEN v_tx.claimer_id
      ELSE v_tx.owner_id
    END;

    INSERT INTO public.notifications (
      user_id,
      type,
      title,
      body,
      data
    )
    VALUES (
      v_other_party,
      'HANDOVER_AWAITING_CONFIRMATION',
      'Confirm item handover',
      'Your neighbor confirmed the handover. Tap to confirm and complete the loop.',
      jsonb_build_object(
        'transaction_id', v_tx.id,
        'listing_id', v_tx.listing_id
      )
    );

    RETURN jsonb_build_object(
      'transaction', row_to_json(v_tx)::jsonb,
      'completed', false,
      'eco_karma_awarded', 0
    );
  END IF;

  -- Both parties confirmed: finalize transaction, claim, listing, and mint verified Eco-Karma
  SELECT *
  INTO v_listing
  FROM public.listings
  WHERE id = v_tx.listing_id
  FOR UPDATE;

  UPDATE public.pickup_transactions
  SET status = 'COMPLETED',
      owner_confirmed_handover = true,
      owner_confirmed_at = v_owner_confirmed_at,
      claimer_confirmed_handover = true,
      claimer_confirmed_at = v_claimer_confirmed_at,
      completed_at = COALESCE(v_tx.completed_at, now()),
      updated_at = now()
  WHERE id = p_transaction_id
  RETURNING * INTO v_tx;

  UPDATE public.claims
  SET status = 'COMPLETED',
      updated_at = now()
  WHERE id = v_tx.claim_id;

  UPDATE public.listings
  SET status = 'COMPLETED',
      updated_at = now()
  WHERE id = v_tx.listing_id;

  SELECT account_type
  INTO v_claimer_account_type
  FROM public.profiles
  WHERE id = v_tx.claimer_id;

  v_tx_type := CASE
    WHEN v_claimer_account_type IN ('ngo_school', 'recycler') THEN 'DONATION_FULFILLED'::public.eco_tx_type
    ELSE 'REUSE_HANDOVER'::public.eco_tx_type
  END;

  v_weight_kg := COALESCE(v_listing.estimated_weight_kg, 0.500);
  v_owner_points := 30 + LEAST(20, GREATEST(0, ROUND(v_weight_kg * 4)::integer));
  v_claimer_points := 15;

  INSERT INTO public.eco_transactions (
    user_id,
    transaction_id,
    tx_type,
    points_delta,
    estimated_weight_kg,
    idempotency_key,
    metadata
  )
  VALUES (
    v_tx.owner_id,
    v_tx.id,
    v_tx_type,
    v_owner_points,
    v_weight_kg,
    'handover_owner_' || v_tx.id::text,
    jsonb_build_object(
      'role', 'owner',
      'listing_id', v_tx.listing_id,
      'listing_title', COALESCE(v_listing.title, '')
    )
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  INSERT INTO public.eco_transactions (
    user_id,
    transaction_id,
    tx_type,
    points_delta,
    estimated_weight_kg,
    idempotency_key,
    metadata
  )
  VALUES (
    v_tx.claimer_id,
    v_tx.id,
    v_tx_type,
    v_claimer_points,
    0,
    'handover_claimer_' || v_tx.id::text,
    jsonb_build_object(
      'role', 'claimer',
      'listing_id', v_tx.listing_id,
      'listing_title', COALESCE(v_listing.title, '')
    )
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  PERFORM public.evaluate_user_achievements(v_tx.owner_id);
  PERFORM public.evaluate_user_achievements(v_tx.claimer_id);

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES
    (
      v_tx.owner_id,
      'HANDOVER_COMPLETED',
      'Loop Completed!',
      format('Handover verified for "%s". You earned +%s Eco-Karma.', COALESCE(v_listing.title, 'item'), v_owner_points),
      jsonb_build_object('transaction_id', v_tx.id, 'points', v_owner_points)
    ),
    (
      v_tx.claimer_id,
      'HANDOVER_COMPLETED',
      'Loop Completed!',
      format('Handover verified for "%s". You earned +%s Eco-Karma.', COALESCE(v_listing.title, 'item'), v_claimer_points),
      jsonb_build_object('transaction_id', v_tx.id, 'points', v_claimer_points)
    );

  v_awarded_for_actor := CASE
    WHEN p_actor_id = v_tx.owner_id THEN v_owner_points
    ELSE v_claimer_points
  END;

  RETURN jsonb_build_object(
    'transaction', row_to_json(v_tx)::jsonb,
    'completed', true,
    'eco_karma_awarded', v_awarded_for_actor
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_handover_atomic(uuid, uuid) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.complete_handover_atomic(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.redeem_reward_atomic(
  p_user_id uuid,
  p_reward_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_reward public.reward_catalog%ROWTYPE;
  v_balance integer;
  v_redemption_id uuid;
  v_voucher_code text;
  v_eco_tx_id uuid;
  v_redemption public.reward_redemptions%ROWTYPE;
BEGIN
  IF p_user_id IS NULL OR (auth.uid() IS NOT NULL AND auth.uid() <> p_user_id) THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Invalid user identity'
      USING ERRCODE = '42501';
  END IF;

  -- Lock profile row first to serialize concurrent redemptions for the same user
  SELECT id
  INTO v_profile_id
  FROM public.profiles
  WHERE id = p_user_id
    AND is_deleted = false
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Active user profile not found'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_reward
  FROM public.reward_catalog
  WHERE id = p_reward_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Reward not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_reward.active THEN
    RAISE EXCEPTION 'REWARD_INACTIVE: This reward is no longer active'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_reward.stock_remaining <= 0 THEN
    RAISE EXCEPTION 'OUT_OF_STOCK: This reward is out of stock'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(SUM(points_delta), 0)::integer
  INTO v_balance
  FROM public.eco_transactions
  WHERE user_id = p_user_id;

  IF v_balance < v_reward.points_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE: Need % Eco-Karma points, current balance is %', v_reward.points_cost, v_balance
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.reward_catalog
  SET stock_remaining = stock_remaining - 1,
      updated_at = now()
  WHERE id = p_reward_id
  RETURNING * INTO v_reward;

  v_redemption_id := gen_random_uuid();
  v_voucher_code := 'ECO-' || upper(substr(replace(v_redemption_id::text, '-', ''), 1, 8));

  INSERT INTO public.eco_transactions (
    user_id,
    tx_type,
    points_delta,
    idempotency_key,
    metadata
  )
  VALUES (
    p_user_id,
    'REWARD_REDEMPTION',
    -v_reward.points_cost,
    'redeem_' || v_redemption_id::text,
    jsonb_build_object(
      'reward_id', p_reward_id,
      'reward_title', v_reward.title,
      'partner_name', v_reward.partner_name
    )
  )
  RETURNING id INTO v_eco_tx_id;

  INSERT INTO public.reward_redemptions (
    id,
    user_id,
    reward_id,
    eco_transaction_id,
    voucher_code,
    status
  )
  VALUES (
    v_redemption_id,
    p_user_id,
    p_reward_id,
    v_eco_tx_id,
    v_voucher_code,
    'ISSUED'
  )
  RETURNING * INTO v_redemption;

  INSERT INTO public.notifications (
    user_id,
    type,
    title,
    body,
    data
  )
  VALUES (
    p_user_id,
    'REWARD_REDEEMED',
    'Reward Voucher Issued',
    format('Redeemed "%s" (%s). Voucher: %s', v_reward.title, v_reward.partner_name, v_voucher_code),
    jsonb_build_object(
      'redemption_id', v_redemption.id,
      'reward_id', p_reward_id,
      'voucher_code', v_voucher_code
    )
  );

  RETURN jsonb_build_object(
    'redemption', row_to_json(v_redemption)::jsonb || jsonb_build_object('reward', row_to_json(v_reward)::jsonb),
    'new_balance', v_balance - v_reward.points_cost
  );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_reward_atomic(uuid, uuid) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.redeem_reward_atomic(uuid, uuid) TO service_role;

-- ============================================================================
-- 6. Rate Limiter & Ledger Balance Helper RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id uuid,
  p_endpoint text,
  p_window_seconds integer DEFAULT 60,
  p_max_requests integer DEFAULT 20
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cutoff timestamptz;
  v_recent_count integer;
BEGIN
  IF p_user_id IS NULL OR p_endpoint IS NULL OR trim(p_endpoint) = '' THEN
    RETURN false;
  END IF;

  v_cutoff := now() - make_interval(secs => GREATEST(1, p_window_seconds));

  DELETE FROM public.api_rate_limits
  WHERE user_id = p_user_id
    AND endpoint = p_endpoint
    AND created_at < v_cutoff;

  SELECT count(*)::integer
  INTO v_recent_count
  FROM public.api_rate_limits
  WHERE user_id = p_user_id
    AND endpoint = p_endpoint
    AND created_at >= v_cutoff;

  IF v_recent_count >= GREATEST(1, p_max_requests) THEN
    RETURN false;
  END IF;

  INSERT INTO public.api_rate_limits (user_id, endpoint)
  VALUES (p_user_id, p_endpoint);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(uuid, text, integer, integer) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(uuid, text, integer, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_eco_balance()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(points_delta), 0)::integer
  FROM public.eco_transactions
  WHERE user_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_eco_balance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_eco_balance() TO authenticated, service_role;
