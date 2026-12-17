# EcoLoop Database Architecture (PostgreSQL + PostGIS)

## Extensions
- `pgcrypto` / `uuid-ossp` for UUID generation
- `postgis` for `GEOGRAPHY(Point, 4326)` spatial discovery & GIST indexing

## Tables (19)
1. **`profiles`**: User identity linked 1:1 with `auth.users(id)`, `account_type` (`household | gardener | artisan | ngo_school | recycler`), verification status for non-household roles, `approx_location` (`GEOGRAPHY(Point, 4326)`), `neighborhood_label`, `preferred_pickup_options`, `expo_push_token`, `is_deleted`.
2. **`waste_categories`**: Canonical waste stream definitions (`GREEN`, `BLUE`, `RED`, `REUSE`).
3. **`municipal_rules`**: Jurisdiction-scoped disposal guidance keyed by `(municipality_code, waste_category_code)` — evaluated independently of Vision AI predictions.
4. **`scan_history`**: Logged AI/barcode scans (`user_id`, `image_path`, `ai_provider`, `ai_model`, `item_name`, `material`, `waste_category`, `confidence`, `contamination_observations`, `preparation_instructions`, `reuse_potential`, `reuse_suggestions`, `safety_warnings`, `requires_user_confirmation`, `user_confirmed_category`, `barcode`, `municipal_rule_id`).
5. **`listings`**: Hyperlocal reuse items (`owner_id`, `scan_id`, `title`, `description`, `category`, `material`, `quantity`, `condition`, `listing_type`, `approx_location` snapped/fuzzed, `public_area_label`, `pickup_preference`, `availability_notes`, `status` (`AVAILABLE | CLAIMED | RESERVED | COMPLETED | CANCELLED | EXPIRED`), `expires_at`).
6. **`listing_images`**: Ordered image paths in `listing-images` private/signed bucket (`listing_id`, `storage_path`, `sort_order`).
7. **`claims`**: Claim requests against a listing (`listing_id`, `claimer_id`, `status`, `pickup_preference`, `scheduled_window`, `cancellation_reason`) with partial unique index ensuring only one active claim per listing.
8. **`pickup_transactions`**: Full lifecycle (`AVAILABLE -> CLAIMED -> PICKUP_SCHEDULED -> HANDED_OVER -> COMPLETED`, plus `CANCELLED` / `DISPUTED`), dual-party confirmation flags (`owner_confirmed_handover`, `claimer_confirmed_handover`, timestamps, `scheduled_at`, `handoff_point`).
9. **`requests`**: In-Need reverse marketplace requests (`requester_id`, `title`, `description`, `category`, `required_quantity`, `fulfilled_quantity`, `approx_location`, `neighborhood_label`, `search_radius_m`, `expires_at`, `status`).
10. **`request_matches`**: Automated/manual matches between `requests` and `listings` (`request_id`, `listing_id`, `match_score`, `status`).
11. **`conversations`**: Participant-locked threads (`listing_id`, `transaction_id`, `request_id`, `owner_id`, `participant_id`).
12. **`messages`**: Encrypted-at-rest chat messages (`conversation_id`, `sender_id`, `body`, `read_at`).
13. **`notifications`**: In-app & push notification log (`user_id`, `type`, `title`, `body`, `data`, `read_at`).
14. **`eco_transactions`**: Append-only Eco-Karma ledger (`user_id`, `transaction_id`, `tx_type`, `points_delta`, `estimated_weight_kg`, `idempotency_key` UNIQUE, `metadata`). Clients have **zero** `INSERT/UPDATE/DELETE` privileges on this table.
15. **`achievements`**: Milestone definitions (`code`, `title`, `description`, `metric_key`, `threshold`, `badge_icon`).
16. **`user_achievements`**: Earned achievement unlocks (`user_id`, `achievement_id`, `unlocked_at`).
17. **`reward_catalog`**: Redeemable community perks (`title`, `partner_name`, `description`, `points_cost`, `stock_remaining`, `active`).
18. **`reward_redemptions`**: Verified redemptions (`user_id`, `reward_id`, `eco_transaction_id`, `voucher_code`, `status`).
19. **`reports`**: Safety/dispute reports (`reporter_id`, `target_type`, `target_id`, `transaction_id`, `reason`, `details`, `status`).

## Spatial Indexes & Privacy
- `CREATE INDEX idx_listings_approx_location ON listings USING GIST (approx_location);`
- `CREATE INDEX idx_requests_approx_location ON requests USING GIST (approx_location);`
- Public discovery returns **approximate rounded distances** (`ROUND(ST_Distance(...)::numeric / 100.0) * 100` meters) and `public_area_label` (e.g. apartment gate / public landmark), **never raw home latitude/longitude**.
