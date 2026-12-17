-- EcoLoop Row Level Security, Safe Public Views & Storage Isolation Policies
-- Migration: 202612170003_rls_policies.sql

-- ============================================================================
-- 1. Enable RLS on ALL 19 Domain Tables + Rate Limit Helper
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.municipal_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.request_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. Safe Public Views (Zero Raw Coordinates, Zero Deleted Accounts, Zero PII)
-- ============================================================================
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.id,
  p.full_name,
  p.avatar_path,
  p.account_type,
  p.role_verified,
  p.neighborhood_label,
  p.municipality_code,
  p.created_at
FROM public.profiles p
WHERE p.is_deleted = false;

REVOKE ALL ON public.public_profiles FROM PUBLIC, anon;
GRANT SELECT ON public.public_profiles TO authenticated;

CREATE OR REPLACE VIEW public.public_listings AS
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
  l.expires_at,
  l.created_at,
  l.updated_at
FROM public.listings l
JOIN public.profiles p ON p.id = l.owner_id
WHERE l.status = 'AVAILABLE'
  AND l.expires_at > now()
  AND p.is_deleted = false;

REVOKE ALL ON public.public_listings FROM PUBLIC, anon;
GRANT SELECT ON public.public_listings TO authenticated;

CREATE OR REPLACE VIEW public.public_requests AS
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
  r.expires_at,
  r.status,
  r.created_at,
  r.updated_at
FROM public.requests r
JOIN public.profiles p ON p.id = r.requester_id
WHERE r.status IN ('OPEN', 'MATCHED')
  AND r.expires_at > now()
  AND p.is_deleted = false;

REVOKE ALL ON public.public_requests FROM PUBLIC, anon;
GRANT SELECT ON public.public_requests TO authenticated;

-- ============================================================================
-- 3. Table Privileges & Row Level Security Policies
-- ============================================================================

-- 3.1 profiles (own select/update; public read only via public_profiles / RPC)
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id AND is_deleted = false);

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND role_verified = false
    AND is_deleted = false
  );

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id AND is_deleted = false)
  WITH CHECK (auth.uid() = id);

-- 3.2 waste_categories (public read-only reference)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.waste_categories FROM authenticated, anon;
DROP POLICY IF EXISTS waste_categories_select_all ON public.waste_categories;
CREATE POLICY waste_categories_select_all
  ON public.waste_categories FOR SELECT
  TO authenticated, anon
  USING (true);

-- 3.3 municipal_rules (public read-only reference)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.municipal_rules FROM authenticated, anon;
DROP POLICY IF EXISTS municipal_rules_select_all ON public.municipal_rules;
CREATE POLICY municipal_rules_select_all
  ON public.municipal_rules FOR SELECT
  TO authenticated, anon
  USING (true);

-- 3.4 scan_history (strict owner-only)
DROP POLICY IF EXISTS scan_history_select_own ON public.scan_history;
CREATE POLICY scan_history_select_own
  ON public.scan_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS scan_history_insert_own ON public.scan_history;
CREATE POLICY scan_history_insert_own
  ON public.scan_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS scan_history_update_own ON public.scan_history;
CREATE POLICY scan_history_update_own
  ON public.scan_history FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS scan_history_delete_own ON public.scan_history;
CREATE POLICY scan_history_delete_own
  ON public.scan_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 3.5 listings (public active read ONLY via public_listings / nearby_listings_geo; owner CRUD except COMPLETED)
DROP POLICY IF EXISTS listings_select_owner_or_participant ON public.listings;
CREATE POLICY listings_select_owner_or_participant
  ON public.listings FOR SELECT
  TO authenticated
  USING (
    auth.uid() = owner_id
    OR EXISTS (
      SELECT 1
      FROM public.pickup_transactions pt
      WHERE pt.listing_id = listings.id
        AND auth.uid() IN (pt.owner_id, pt.claimer_id)
    )
    OR EXISTS (
      SELECT 1
      FROM public.request_matches rm
      JOIN public.requests r ON r.id = rm.request_id
      WHERE rm.listing_id = listings.id
        AND r.requester_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS listings_insert_owner ON public.listings;
CREATE POLICY listings_insert_owner
  ON public.listings FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND status = 'AVAILABLE'
  );

DROP POLICY IF EXISTS listings_update_owner_not_completed ON public.listings;
CREATE POLICY listings_update_owner_not_completed
  ON public.listings FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = owner_id
    AND status NOT IN ('COMPLETED', 'CLAIMED')
  )
  WITH CHECK (
    auth.uid() = owner_id
    AND status IN ('AVAILABLE', 'RESERVED', 'CANCELLED', 'EXPIRED')
  );

DROP POLICY IF EXISTS listings_delete_owner_not_completed ON public.listings;
CREATE POLICY listings_delete_owner_not_completed
  ON public.listings FOR DELETE
  TO authenticated
  USING (
    auth.uid() = owner_id
    AND status IN ('AVAILABLE', 'CANCELLED', 'EXPIRED')
  );

-- 3.6 listing_images
DROP POLICY IF EXISTS listing_images_select_visible ON public.listing_images;
CREATE POLICY listing_images_select_visible
  ON public.listing_images FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_images.listing_id
        AND (
          l.status = 'AVAILABLE'
          OR l.owner_id = auth.uid()
          OR EXISTS (
            SELECT 1
            FROM public.pickup_transactions pt
            WHERE pt.listing_id = l.id
              AND auth.uid() IN (pt.owner_id, pt.claimer_id)
          )
        )
    )
  );

DROP POLICY IF EXISTS listing_images_insert_owner ON public.listing_images;
CREATE POLICY listing_images_insert_owner
  ON public.listing_images FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_images.listing_id
        AND l.owner_id = auth.uid()
        AND l.status <> 'COMPLETED'
    )
  );

DROP POLICY IF EXISTS listing_images_update_owner ON public.listing_images;
CREATE POLICY listing_images_update_owner
  ON public.listing_images FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_images.listing_id
        AND l.owner_id = auth.uid()
        AND l.status <> 'COMPLETED'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_images.listing_id
        AND l.owner_id = auth.uid()
        AND l.status <> 'COMPLETED'
    )
  );

DROP POLICY IF EXISTS listing_images_delete_owner ON public.listing_images;
CREATE POLICY listing_images_delete_owner
  ON public.listing_images FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = listing_images.listing_id
        AND l.owner_id = auth.uid()
        AND l.status <> 'COMPLETED'
    )
  );

-- 3.7 claims (participant select; mutations strictly via atomic SECURITY DEFINER RPCs)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.claims FROM authenticated, anon;

DROP POLICY IF EXISTS claims_select_participants ON public.claims;
CREATE POLICY claims_select_participants
  ON public.claims FOR SELECT
  TO authenticated
  USING (
    auth.uid() = claimer_id
    OR EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = claims.listing_id
        AND l.owner_id = auth.uid()
    )
  );

-- 3.8 pickup_transactions (participant select; scheduling fields updateable; handover/status server-only)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.pickup_transactions FROM authenticated, anon;
GRANT UPDATE (scheduled_at, handoff_point, pickup_preference) ON TABLE public.pickup_transactions TO authenticated;

DROP POLICY IF EXISTS pickup_transactions_select_participants ON public.pickup_transactions;
CREATE POLICY pickup_transactions_select_participants
  ON public.pickup_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() IN (owner_id, claimer_id));

DROP POLICY IF EXISTS pickup_transactions_update_schedule_participants ON public.pickup_transactions;
CREATE POLICY pickup_transactions_update_schedule_participants
  ON public.pickup_transactions FOR UPDATE
  TO authenticated
  USING (
    auth.uid() IN (owner_id, claimer_id)
    AND status IN ('CLAIMED', 'PICKUP_SCHEDULED')
  )
  WITH CHECK (auth.uid() IN (owner_id, claimer_id));

-- 3.9 requests (owner CRUD; public active read via public_requests / nearby_requests_geo)
DROP POLICY IF EXISTS requests_select_owner ON public.requests;
CREATE POLICY requests_select_owner
  ON public.requests FOR SELECT
  TO authenticated
  USING (auth.uid() = requester_id);

DROP POLICY IF EXISTS requests_insert_owner ON public.requests;
CREATE POLICY requests_insert_owner
  ON public.requests FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = requester_id
    AND status = 'OPEN'
    AND fulfilled_quantity = 0
  );

DROP POLICY IF EXISTS requests_update_owner ON public.requests;
CREATE POLICY requests_update_owner
  ON public.requests FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = requester_id
    AND status <> 'FULFILLED'
  )
  WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS requests_delete_owner ON public.requests;
CREATE POLICY requests_delete_owner
  ON public.requests FOR DELETE
  TO authenticated
  USING (
    auth.uid() = requester_id
    AND status IN ('OPEN', 'CANCELLED', 'EXPIRED')
  );

-- 3.10 request_matches (participant select & status accept/dismiss; inserts server-only)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.request_matches FROM authenticated, anon;
GRANT UPDATE (status) ON TABLE public.request_matches TO authenticated;

DROP POLICY IF EXISTS request_matches_select_participants ON public.request_matches;
CREATE POLICY request_matches_select_participants
  ON public.request_matches FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.requests r
      WHERE r.id = request_matches.request_id
        AND r.requester_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = request_matches.listing_id
        AND l.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS request_matches_update_participants ON public.request_matches;
CREATE POLICY request_matches_update_participants
  ON public.request_matches FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.requests r
      WHERE r.id = request_matches.request_id
        AND r.requester_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = request_matches.listing_id
        AND l.owner_id = auth.uid()
    )
  )
  WITH CHECK (status IN ('PENDING', 'ACCEPTED', 'DISMISSED'));

-- 3.11 conversations (strict participant-only)
REVOKE DELETE ON TABLE public.conversations FROM authenticated, anon;

DROP POLICY IF EXISTS conversations_select_participants ON public.conversations;
CREATE POLICY conversations_select_participants
  ON public.conversations FOR SELECT
  TO authenticated
  USING (auth.uid() IN (owner_id, participant_id));

DROP POLICY IF EXISTS conversations_insert_participants ON public.conversations;
CREATE POLICY conversations_insert_participants
  ON public.conversations FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IN (owner_id, participant_id)
    AND owner_id <> participant_id
  );

DROP POLICY IF EXISTS conversations_update_participants ON public.conversations;
CREATE POLICY conversations_update_participants
  ON public.conversations FOR UPDATE
  TO authenticated
  USING (auth.uid() IN (owner_id, participant_id))
  WITH CHECK (auth.uid() IN (owner_id, participant_id));

-- 3.12 messages (strict conversation participants; recipient may only update read_at)
REVOKE UPDATE, DELETE ON TABLE public.messages FROM authenticated, anon;
GRANT UPDATE (read_at) ON TABLE public.messages TO authenticated;

DROP POLICY IF EXISTS messages_select_participants ON public.messages;
CREATE POLICY messages_select_participants
  ON public.messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() IN (c.owner_id, c.participant_id)
    )
  );

DROP POLICY IF EXISTS messages_insert_sender ON public.messages;
CREATE POLICY messages_insert_sender
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() IN (c.owner_id, c.participant_id)
    )
  );

DROP POLICY IF EXISTS messages_update_read_recipient ON public.messages;
CREATE POLICY messages_update_read_recipient
  ON public.messages FOR UPDATE
  TO authenticated
  USING (
    auth.uid() <> sender_id
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() IN (c.owner_id, c.participant_id)
    )
  )
  WITH CHECK (
    auth.uid() <> sender_id
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND auth.uid() IN (c.owner_id, c.participant_id)
    )
  );

-- 3.13 notifications (own SELECT, own UPDATE on read_at only; server-only INSERT/DELETE)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.notifications FROM authenticated, anon;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notifications_update_read_own ON public.notifications;
CREATE POLICY notifications_update_read_own
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 3.14 eco_transactions (immutable ledger: own SELECT only; ZERO client INSERT/UPDATE/DELETE)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.eco_transactions FROM authenticated, anon;

DROP POLICY IF EXISTS eco_transactions_select_own ON public.eco_transactions;
CREATE POLICY eco_transactions_select_own
  ON public.eco_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3.15 achievements (read-only catalog)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.achievements FROM authenticated, anon;

DROP POLICY IF EXISTS achievements_select_all ON public.achievements;
CREATE POLICY achievements_select_all
  ON public.achievements FOR SELECT
  TO authenticated, anon
  USING (true);

-- 3.16 user_achievements (own SELECT only; server-only unlocks)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_achievements FROM authenticated, anon;

DROP POLICY IF EXISTS user_achievements_select_own ON public.user_achievements;
CREATE POLICY user_achievements_select_own
  ON public.user_achievements FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3.17 reward_catalog (authenticated read-only)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reward_catalog FROM authenticated, anon;

DROP POLICY IF EXISTS reward_catalog_select_active ON public.reward_catalog;
CREATE POLICY reward_catalog_select_active
  ON public.reward_catalog FOR SELECT
  TO authenticated
  USING (
    active = true
    OR EXISTS (
      SELECT 1
      FROM public.reward_redemptions rr
      WHERE rr.reward_id = reward_catalog.id
        AND rr.user_id = auth.uid()
    )
  );

-- 3.18 reward_redemptions (own SELECT only; server-only insert)
REVOKE INSERT, UPDATE, DELETE ON TABLE public.reward_redemptions FROM authenticated, anon;

DROP POLICY IF EXISTS reward_redemptions_select_own ON public.reward_redemptions;
CREATE POLICY reward_redemptions_select_own
  ON public.reward_redemptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 3.19 reports (own SELECT and OPEN INSERT; moderation via service_role)
REVOKE UPDATE, DELETE ON TABLE public.reports FROM authenticated, anon;

DROP POLICY IF EXISTS reports_select_own ON public.reports;
CREATE POLICY reports_select_own
  ON public.reports FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS reports_insert_own ON public.reports;
CREATE POLICY reports_insert_own
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = reporter_id
    AND status = 'OPEN'
  );

-- 3.20 api_rate_limits (strictly server-only; zero client access)
REVOKE ALL ON TABLE public.api_rate_limits FROM authenticated, anon;

-- ============================================================================
-- 4. Storage Buckets & Owner Folder Isolation Policies
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'scan-images',
    'scan-images',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'listing-images',
    'listing-images',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'avatars',
    'avatars',
    false,
    2097152,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- scan-images: strict owner folder isolation ({user_id}/...)
DROP POLICY IF EXISTS scan_images_owner_select ON storage.objects;
CREATE POLICY scan_images_owner_select
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'scan-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS scan_images_owner_insert ON storage.objects;
CREATE POLICY scan_images_owner_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'scan-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS scan_images_owner_update ON storage.objects;
CREATE POLICY scan_images_owner_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'scan-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'scan-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS scan_images_owner_delete ON storage.objects;
CREATE POLICY scan_images_owner_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'scan-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- avatars: strict owner folder isolation ({user_id}/...)
DROP POLICY IF EXISTS avatars_owner_select ON storage.objects;
CREATE POLICY avatars_owner_select
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS avatars_owner_insert ON storage.objects;
CREATE POLICY avatars_owner_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS avatars_owner_update ON storage.objects;
CREATE POLICY avatars_owner_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS avatars_owner_delete ON storage.objects;
CREATE POLICY avatars_owner_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- listing-images: authenticated signed-URL read; strict owner folder isolation for writes/deletes
DROP POLICY IF EXISTS listing_images_authenticated_select ON storage.objects;
CREATE POLICY listing_images_authenticated_select
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'listing-images');

DROP POLICY IF EXISTS listing_images_owner_insert ON storage.objects;
CREATE POLICY listing_images_owner_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS listing_images_owner_update ON storage.objects;
CREATE POLICY listing_images_owner_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'listing-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS listing_images_owner_delete ON storage.objects;
CREATE POLICY listing_images_owner_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
