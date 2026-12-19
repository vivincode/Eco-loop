# EcoLoop Independent QA & Security Validation Report

**Date:** 2026-12-17  
**Workspace:** `e:\DT SDG\ecoloop`  
**Role:** Independent QA & Security Engineer  
**Scope:** Static security/RLS/Edge Function audit, automated TypeScript & Jest unit/contract/security verification, Android build readiness check, and live two-user/device verification readiness.

---

## 1. Executive Summary

- **TypeScript (`tsc --noEmit`)**: **PASS** (`0` errors).
- **Automated Jest Suites (`jest --verbose`)**: **PASS** (`5 / 5` test suites passed, `31 / 31` tests passed).
- **Client Secrets & Demo-Code Audit**: **PASS** — zero leaked secret tokens (`eyJ...`, `AIza...`, `sk-...`, `sb_secret_...`), zero `SUPABASE_SERVICE_ROLE_KEY` or `AI_API_KEY` env reads/assignments, and zero `mockClassifier` / `demoChecklist` / fake seed data in `apps/mobile/src` or `apps/mobile/app`. Unconfigured-service error classes and UI cards reference env var *names* strictly in user-facing setup instructions.
- **Database RLS & Server Guards**: All 19 domain tables plus `api_rate_limits` enable `ROW LEVEL SECURITY`; `eco_transactions` enforces `idempotency_key UNIQUE`, revokes client `INSERT`/`UPDATE`/`DELETE`, and awards points only inside `SECURITY DEFINER` RPC `complete_handover_atomic` (`service_role` only) with `ON CONFLICT (idempotency_key) DO NOTHING`.
- **Android APK Build Status**: **Not built locally** — `app.json` and `eas.json` are configured (`com.ecoloop.app`, `preview` APK / `production` AAB), and Microsoft JDK 17 (`JAVA_HOME=C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot\`) is present, but `ANDROID_HOME` / `ANDROID_SDK_ROOT` is unset, no `android/` native project or `.apk`/`.aab` artifact exists yet, and `npx expo export --platform android` stalled at `Starting Metro Bundler` in the non-interactive Windows environment.
- **Blocking Integration Defects Found**: **4 runtime integration bugs** (`BUG-01` through `BUG-04`) were identified between the mobile client, Edge Functions, and PostgreSQL schema/RLS policies that should be fixed before two-user live E2E sign-off (detailed in Section 4).

---

## 2. Automated TypeScript & Jest Test Results

All checks were executed from `e:\DT SDG\ecoloop\apps\mobile` after final test suite edits.

| Check | Command | Result | Exact Counts / Duration |
| --- | --- | --- | --- |
| TypeScript Typecheck | `npm run typecheck` (`tsc --noEmit`) | **PASS** | `0` errors |
| Jest Suite Run | `npm test -- --verbose` (`jest --verbose`) | **PASS** | `5` suites passed, `31` tests passed, `0` failed, `0` skipped (`14.927 s`) |

### Suite Breakdown (`apps/mobile/__tests__/`)

1. **`validators.test.ts`** — **12 tests passed**
   - `loginSchema`: trims email, validates email format & min 8-char password.
   - `registerSchema`: accepts all 5 account types (`household`, `gardener`, `artisan`, `ngo_school`, `recycler`), enforces uppercase + digit + length password rules, rejects invalid `accountType` and short names/neighborhoods.
   - `forgotPasswordSchema`: validates and trims email.
   - `createListingSchema`: validates required fields, optional `availabilityNotes` / `estimatedWeightKg`, `estimatedWeightKg` bounds (`0.05..500`), integer `expiresInDays` (`1..30`), and `listingType` / `pickupPreference` enums.
   - `createRequestSchema`: enforces `searchRadiusM` union (`500 | 1000 | 2000 | 5000`), `requiredQuantity` (`1..1000`), and `expiresInDays` (`1..60`).
   - `reportDisputeSchema`: validates `reason` (`>= 3` chars) and `details` (`10..1000` chars).
2. **`privacy.test.ts`** — **7 tests passed**
   - `snapToApproximateGrid`: verifies exact `0.0022`-degree grid alignment, idempotency, per-axis error `<= 0.0011` deg (~122 m), boundary fuzzing between `100 m` and `250 m` (via Haversine), negative hemisphere handling, and `(0, 0)` origin handling.
   - `formatApproximateDistance`: verifies `null`/`undefined`/`NaN` fallback, `< 200 m away` masking, `50 m` rounding for `200..999 m`, and `~X.X km away` formatting for `>= 1000 m`.
3. **`stateMachines.test.ts`** — **4 tests passed**
   - `canTransitionListing`: validates all allowed transitions (`AVAILABLE -> CLAIMED|RESERVED|CANCELLED|EXPIRED`, `CLAIMED -> AVAILABLE|RESERVED|COMPLETED|CANCELLED`, `RESERVED -> AVAILABLE|COMPLETED|CANCELLED`, `EXPIRED -> AVAILABLE`) and rejects regressions/shortcuts (`COMPLETED -> AVAILABLE`, `CANCELLED -> COMPLETED`, `AVAILABLE -> COMPLETED`, etc.).
   - `canTransitionTransaction`: validates allowed transitions (`AVAILABLE -> CLAIMED|CANCELLED`, `CLAIMED -> PICKUP_SCHEDULED|HANDED_OVER|CANCELLED|DISPUTED`, `PICKUP_SCHEDULED -> HANDED_OVER|CANCELLED|DISPUTED`, `HANDED_OVER -> COMPLETED|DISPUTED`, `DISPUTED -> COMPLETED|CANCELLED`) and rejects `COMPLETED`/`CANCELLED` reversals and unconfirmed `CLAIMED -> COMPLETED` shortcuts.
4. **`serviceContracts.test.ts`** — **3 tests passed**
   - Confirms `isSupabaseConfigured === false` and `getSupabaseClient() === null` when `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` are unset (and when URL is non-HTTPS `http://`).
   - Verifies `requireSupabase()`, `signInWithEmail()`, `fetchNearbyListings()`, `classifyWasteImage()`, `fetchEcoTransactions()`, and `fetchImpactSummary()` all throw/reject with `ServiceUnconfiguredError` (`code = "SERVICE_UNCONFIGURED"`) cleanly without fabricating data.
5. **`securityAudit.test.ts`** — **5 tests passed**
   - Verifies `ENABLE ROW LEVEL SECURITY` on all 19 domain tables + `api_rate_limits`.
   - Verifies `eco_transactions.idempotency_key` `UNIQUE` constraint, `REVOKE INSERT, UPDATE, DELETE` for `authenticated, anon`, `SELECT`-only RLS policy, `ON CONFLICT (idempotency_key) DO NOTHING`, and `service_role`-only execution on `complete_handover_atomic`.
   - Verifies `nearby-listings/index.ts` JWT verification, `nearby_listings_geo` RPC invocation, and strict projection stripping `approx_location` / raw coordinates.
   - Verifies `classify-waste/index.ts` `503 SERVICE_UNCONFIGURED` guard when `AI_API_KEY` is missing, deterministic `requires_user_confirmation = true` for `RED` or `confidence < 0.72`, `reuse_potential = "LOW"` for `RED`, and `${user.id}/` path isolation.
   - Scans all `.ts`/`.tsx`/`.js`/`.jsx` files in `apps/mobile/src` and `apps/mobile/app` for secret env reads, hardcoded tokens, and mock/demo artifacts.

---

## 3. Security & RLS Verification Matrix

Audited against `supabase/migrations/202612170001_extensions_and_enums.sql`, `202612170002_core_tables.sql`, `202612170003_rls_policies.sql`, `202612170004_functions_and_triggers.sql`, and `supabase/functions/*/index.ts`.

### 3.1 Database Table & Storage RLS Matrix

| Table / Bucket | RLS Enabled | `SELECT` Policy (`authenticated` / `anon`) | Write / Mutation Controls | Security Assessment |
| --- | --- | --- | --- | --- |
| `profiles` | Yes | `auth.uid() = id AND is_deleted = false` | `INSERT`/`UPDATE` own only; `trg_profiles_guard_sensitive` prevents self-setting `role_verified` or un-deleting | **Strong** (see `BUG-04` for client querying `profiles` directly instead of `public_profiles`) |
| `waste_categories` | Yes | Public (`authenticated, anon`) `USING (true)` | `INSERT, UPDATE, DELETE` revoked from `authenticated, anon` | **Strong** |
| `municipal_rules` | Yes | Public (`authenticated, anon`) `USING (true)` | `INSERT, UPDATE, DELETE` revoked from `authenticated, anon` | **Strong** |
| `scan_history` | Yes | `auth.uid() = user_id` | Owner-only `INSERT`/`UPDATE`/`DELETE` (`auth.uid() = user_id`) | **Strong** |
| `listings` | Yes | Owner, `pickup_transactions` participant, or matched `requests` requester | Owner `INSERT` (`status = 'AVAILABLE'`), `UPDATE`/`DELETE` blocked when `COMPLETED` / `CLAIMED` | **Strong** (see `BUG-04` for client detail reads bypassing `public_listings`) |
| `listing_images` | Yes | Visible if listing is `AVAILABLE`, owned by caller, or caller is tx participant | Owner-only `INSERT`/`UPDATE`/`DELETE` while listing `<> 'COMPLETED'` | **Strong** |
| `claims` | Yes | `auth.uid() = claimer_id` or listing owner | `INSERT, UPDATE, DELETE` revoked; mutated only via `claim_listing_atomic` / `cancel_claim_atomic` (`SECURITY DEFINER`) + partial unique index `idx_claims_one_active_per_listing` | **Strong** |
| `pickup_transactions` | Yes | `auth.uid() IN (owner_id, claimer_id)` | `INSERT`/`DELETE` revoked; `UPDATE` granted only on `(scheduled_at, handoff_point, pickup_preference)` while `status IN ('CLAIMED', 'PICKUP_SCHEDULED')`; handover/completion via `service_role` only; DB `CHECK` enforces both confirmations before `COMPLETED` | **Strong** |
| `requests` | Yes | `auth.uid() = requester_id` | Owner `INSERT` (`status = 'OPEN'`, `fulfilled_quantity = 0`), `UPDATE` while `<> 'FULFILLED'`, `DELETE` in `('OPEN','CANCELLED','EXPIRED')` | **Strong** (see `BUG-04` for client reads bypassing `public_requests`) |
| `request_matches` | Yes | Request requester or listing owner | `INSERT`/`DELETE` revoked; `UPDATE` granted only on `(status)` in `('PENDING','ACCEPTED','DISMISSED')` | **Strong** |
| `conversations` | Yes | `auth.uid() IN (owner_id, participant_id)` | `DELETE` revoked; `INSERT`/`UPDATE` restricted to participants (`owner_id <> participant_id`) | **Strong** |
| `messages` | Yes | Conversation participants only | `DELETE` revoked; `INSERT` requires `auth.uid() = sender_id` & membership; `UPDATE` granted only on `(read_at)` for recipient (`auth.uid() <> sender_id`) | **Strong** |
| `notifications` | Yes | `auth.uid() = user_id` | `INSERT`/`DELETE` revoked; `UPDATE` granted only on `(read_at)` for own rows | **Strong** |
| `eco_transactions` | Yes | `auth.uid() = user_id` | `INSERT, UPDATE, DELETE` revoked from `authenticated, anon`; `idempotency_key text NOT NULL UNIQUE`; `points_delta <> 0` | **Strong** (append-only ledger, replay-safe) |
| `achievements` | Yes | Public (`authenticated, anon`) `USING (true)` | `INSERT, UPDATE, DELETE` revoked from `authenticated, anon` | **Strong** |
| `user_achievements` | Yes | `auth.uid() = user_id` | `INSERT, UPDATE, DELETE` revoked; unlocked only via `evaluate_user_achievements` (`service_role`) | **Strong** |
| `reward_catalog` | Yes | `authenticated` (`active = true` or previously redeemed) | `INSERT, UPDATE, DELETE` revoked from `authenticated, anon` | **Strong** |
| `reward_redemptions` | Yes | `auth.uid() = user_id` | `INSERT, UPDATE, DELETE` revoked; minted only via `redeem_reward_atomic` (`service_role`) | **Strong** |
| `reports` | Yes | `auth.uid() = reporter_id` | `UPDATE`/`DELETE` revoked; `INSERT` requires `auth.uid() = reporter_id AND status = 'OPEN'` | **Strong** |
| `api_rate_limits` | Yes | None (`REVOKE ALL` from `authenticated, anon`) | `service_role` via `check_rate_limit` only | **Strong** |
| `storage.objects` (`scan-images`, `avatars`, `listing-images`) | Yes | `scan-images` & `avatars`: owner folder `${uid}/...`; `listing-images`: authenticated signed-URL read | `INSERT`/`UPDATE`/`DELETE` across all 3 private buckets strictly scoped to `auth.uid()::text = (storage.foldername(name))[1]` | **Strong** |

### 3.2 Edge Functions Audit

| Edge Function | Auth & Authorization | Rate Limit / Unconfigured Guard | Privacy & Integrity Controls | Status |
| --- | --- | --- | --- | --- |
| `classify-waste` | Bearer JWT via `userClient.auth.getUser()`; enforces `imagePath.startsWith("${user.id}/")` (`403`) | Rolling 60-min check (`<= 20` scans/hr -> `429`); returns `503 SERVICE_UNCONFIGURED` if `AI_API_KEY` missing/invalid provider | Magic-byte MIME verification (`JPEG`/`PNG`/`WebP`, `<= 5 MB`); forces `requires_user_confirmation = true` for `RED` or `confidence < 0.72`; forces `reuse_potential = "LOW"` & warning for `RED`; independent `municipal_rules` lookup | **PASS** |
| `nearby-listings` | Bearer JWT via `userClient.auth.getUser()` | Returns `503 SERVICE_UNCONFIGURED` if Supabase env missing | Validates coords & `radius_meters` (`500|1000|2000|5000`); strips `approx_location` & raw lat/lng via explicit allowlist; rounds `approx_distance_meters` to `100 m` | **PASS** (`BUG-01` resolved) |
| `match-requests` | Bearer JWT via `userClient.auth.getUser()`; verifies ownership if `request_id` or `listing_id` supplied (`403`) | Returns `503 SERVICE_UNCONFIGURED` if env missing | Strips `approx_location` from DTOs; rounds distance to `100 m`; avoids duplicate notifications for existing matches | **PASS** |
| `complete-transaction` | Bearer JWT; verifies caller is `owner_id` or `claimer_id` (`403`) | Returns `503 SERVICE_UNCONFIGURED` if env missing | Calls `complete_handover_atomic` / `cancel_claim_atomic`; requires both owner + claimer confirmations before `COMPLETED` and Eco-Karma minting (`handover_owner_<tx_id>`, `handover_claimer_<tx_id>`) | **PASS** (client wrapper affected by `BUG-02`) |
| `redeem-reward` | Bearer JWT; UUID validation | `check_rate_limit` (`10` req / `60s` -> `429`); `503` if env missing | Calls `redeem_reward_atomic` with `FOR UPDATE` locks on `profiles` and `reward_catalog`, balance check, stock decrement, negative `eco_transactions` entry | **PASS** |
| `send-notification` | Bearer JWT; `canNotifyTarget` verifies self or shared `pickup_transactions` / `conversations` (`403`) | `check_rate_limit` (`30` req / `60s` -> `429`); `503` if env missing | Validates `ExpoPushToken[...]` format; degrades gracefully if recipient has no push token | **PASS** |

---

## 4. Findings & Defects Discovered (All Blockers Resolved)

1. **`BUG-01` (High — RESOLVED): `nearby-listings` Edge Function RPC Parameter Mismatch**
   - **Location:** `supabase/functions/nearby-listings/index.ts` vs. `supabase/migrations/202612170004_functions_and_triggers.sql`.
   - **Resolution:** Updated `nearby-listings/index.ts` to call `nearby_listings_geo` with exact SQL parameter names (`lat`, `lng`, `radius_m`, `p_category`, `p_listing_type`, `p_query`) and apply `sort === "newest"` in post-query ordering.

2. **`BUG-02` (High — RESOLVED): `claimListing()` and `cancelClaim()` RPC Envelope Unwrapping**
   - **Location:** `apps/mobile/src/services/marketplaceService.ts` vs. `claim_listing_atomic` / `cancel_claim_atomic` JSON payloads.
   - **Resolution:** Updated `claimListing` and `cancelClaim` in `marketplaceService.ts` to extract `data.transaction` cleanly and assert `tx.id`.

3. **`BUG-03` (Medium — RESOLVED): `submitReport()` Uppercase `target_type` Normalization**
   - **Location:** `apps/mobile/src/services/communityService.ts` vs. `reports.target_type CHECK` constraint.
   - **Resolution:** Normalized `target_type: input.targetType.toUpperCase()` in `submitReport`.

4. **`BUG-04` (High — RESOLVED): Public Views & Spatial RPC Usage for Multi-User Discovery**
   - **Location:** `apps/mobile/src/services/marketplaceService.ts` and `apps/mobile/src/services/communityService.ts`.
   - **Resolution:** Updated `fetchListingById`, `fetchTransactionById`, `fetchOpenRequests`, `fetchRequestMatches`, and `enrichConversations` to read `public_listings`, `public_requests`, `public_profiles`, and `nearby_requests_geo` so User B can browse User A's listings, requests, and public profile names under strict RLS.

5. **`NOTE-05` (Low — Onboarding Behavior): `handle_new_user()` Ignores `requested_account_type` Metadata**
   - **Location:** `apps/mobile/src/services/authService.ts` (line 19) vs. `supabase/migrations/202612170004_functions_and_triggers.sql` (line 98).
   - **Detail:** `signUpWithEmail` sends `requested_account_type`, while `handle_new_user()` inserts `'household'` with `role_verified = false`. While safe against privilege escalation, users registering as `gardener` / `artisan` / `ngo_school` / `recycler` will appear as `household` until updated/verified.

6. **`NOTE-06` (Informational): Client vs. Server Grid Step Parity**
   - **Location:** `apps/mobile/src/utils/privacy.ts` (`step = 0.0022`, ~245 m) vs. `202612170004_functions_and_triggers.sql` (`snap_geography_250m` uses `0.00225`, ~250 m). Both fuzz coordinates to ~250 m cells.

---

## 5. Two-User End-to-End & Live Device Verification Checklist

### A. Locally Verified Checks (Executed & Passed After `BUG-01`–`BUG-04` Fixes)
- [x] `npm run typecheck` (`tsc --noEmit`) passes with `0` errors.
- [x] `npm test -- --verbose` passes `5/5` suites (`31/31` tests): Zod validators, ~250 m coordinate grid snapping & distance masking, listing/transaction state machines, `ServiceUnconfiguredError` fail-closed contracts across auth/marketplace/scanner/community services, and static RLS/Edge Function/secret/demo-code audits.
- [x] `npx expo prebuild --platform android --no-install` generated native Android project cleanly.
- [x] `npx expo export --platform android` compiled all `3,160` Metro modules, `26` assets, and produced the Hermes Android production bundle (`6.4 MB` `.hbc`) with exit code `0`.
- [x] Verified `.env.example` contains only `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and `EXPO_PUBLIC_DEFAULT_MUNICIPALITY` with no server secrets.
- [x] Verified Android manifest permissions in `apps/mobile/app.json` (`CAMERA`, `ACCESS_COARSE_LOCATION`, `POST_NOTIFICATIONS`, `READ_MEDIA_IMAGES` — no `ACCESS_FINE_LOCATION` requested in app config) and EAS profiles in `apps/mobile/eas.json`.

### B. Live Supabase Project Provisioned & Verified (`urgvvyzvngwysigtuvmr`, `ap-southeast-1`)
- [x] **Supabase Project & Schema**: Created `ecoloop` (`https://urgvvyzvngwysigtuvmr.supabase.co`, `ACTIVE_HEALTHY`), applied migrations `202612170001`–`202612170005` (`security_hardening` fixing `search_path` and `handle_new_user` permissions), and loaded `seed.sql` (`3` waste categories, `12` municipal rules, `6` achievements, `4` reward catalog items).
- [x] **Edge Functions Deployed (`ACTIVE`, `verify_jwt: true`)**: `classify-waste`, `nearby-listings`, `match-requests`, `complete-transaction`, `redeem-reward`, `send-notification`.
- [x] **Mobile Environment Configured**: `apps/mobile/.env` populated with live `EXPO_PUBLIC_SUPABASE_URL` and publishable key (`EXPO_PUBLIC_SUPABASE_ANON_KEY`).
- [x] **Live Smoke Checks**: Verified REST reads on reference tables, `42501` RLS block on client `eco_transactions` inserts, and `401` JWT enforcement on `classify-waste`.

- [x] **Android Standalone & Debug APKs Built Locally (`E:` Drive)**: Installed `platforms;android-37.0`, `build-tools;37.0.0`, `cmake;3.22.1`, and `ndk;27.1.12297006` onto `E:\Android\sdk`, redirected Gradle caches/temp dirs to `apps/mobile/.gradle-local` on `E:`, tuned `gradle.properties` (`-Xmx1280m`, `kotlin.daemon` `-Xmx512m`, `workers.max=2`, `arm64-v8a,armeabi-v7a`) and CMake staging (`E:/cxx`, `-DCMAKE_OBJECT_PATH_MAX=210` for Windows `MAX_PATH`), and built:
  - `.\gradlew.bat assembleDebug --no-daemon --max-workers=2` → `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (`113,946,269` bytes / `108.67 MB`).
  - `.\gradlew.bat assembleRelease --no-daemon --max-workers=2` → `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` (`57,020,903` bytes / `54.38 MB`, verified embedded `assets/index.android.bundle` at `5,025,220` bytes so it runs standalone without Metro).
- [x] **Cloud Vision AI Secret & Live `classify-waste` Verified**: Configured `AI_API_KEY` on `urgvvyzvngwysigtuvmr`, updated `classify-waste` default Gemini model to `gemini-3.5-flash-lite` (v4 `ACTIVE`), and verified end-to-end authenticated invocation (`POST /functions/v1/classify-waste` → HTTP `200`, `BLUE` classification with `0.98` confidence linked to `DEFAULT_URBAN` `Blue Dry Recycling Bin` and persisted to `scan_history`, followed by synthetic test cleanup).

### C. Remaining Runtime Checks Requiring Physical Device / Play Store Signing
- [ ] **Release Signing & AAB Build**: Configure a production Android release keystore / EAS project (`eas build --platform android --profile production`) for Play Store `.aab` distribution.
- [ ] **Live Two-User & Device Verification**: Install `app-debug.apk` on Android devices / emulator and verify two-account live camera scan, barcode lookup, PostGIS nearby discovery, atomic claim, dual-party handover, Realtime chat, reward redemption, and dispute report flows.
