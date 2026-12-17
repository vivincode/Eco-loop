# EcoLoop Security Architecture & Threat Model

## Security Principles
1. **Zero Client Secrets**: Cloud Vision API keys (`AI_API_KEY`), Supabase `service_role` keys, and push signing secrets exist **only** inside Supabase Edge Function environment secrets. The Android APK contains only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. **Database-Enforced Authorization (RLS)**: Every single one of the 19 tables enables Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Frontend checks are strictly UX convenience; PostgreSQL enforces security.
3. **Immutable Eco-Karma Ledger**:
   - Users have `SELECT` access on their own `eco_transactions` only.
   - `INSERT/UPDATE/DELETE` policies are revoked from `authenticated` and `anon`.
   - Points are minted solely inside `SECURITY DEFINER` RPCs invoked by `complete-transaction` (after **both** `owner_confirmed_handover` and `claimer_confirmed_handover` are `true`) and `redeem-reward`.
   - Unique `idempotency_key` constraints prevent double-minting or replay attacks.
4. **Location Privacy**:
   - Raw user coordinates are never returned in public listing feeds or search results.
   - Locations are rounded/snapped (~250m grid) before persistence in `approx_location`, and Edge Function `nearby-listings` strips raw coordinates and returns only `approx_distance_meters` and `public_area_label`.
5. **Private Messaging & Transactions**:
   - `conversations` and `messages` RLS restrict `SELECT/INSERT` strictly to `auth.uid() IN (owner_id, participant_id)`.
   - Phone numbers are not collected or exposed for messaging.
6. **Role Privilege Protection**:
   - Users register as `household` by default; `ngo_school`, `recycler`, `gardener`, and `artisan` account types store `role_verified = false` until verified server-side, preventing privilege spoofing.
7. **Storage Isolation**:
   - `scan-images` and `avatars` are private buckets scoped to `auth.uid()::text = (storage.foldername(name))[1]`.
   - `listing-images` allows authenticated read via signed URLs or owner-scoped uploads (`owner_id = folder[1]`).
8. **Rate Limiting & Safe Errors**:
   - Edge Functions enforce per-user sliding-window request checks on `classify-waste` and `redeem-reward`.
   - Errors return structured codes (`SERVICE_UNCONFIGURED`, `RATE_LIMITED`, `UNAUTHORIZED`, `INVALID_TRANSITION`) without stack traces or secret leakage.
