# EcoLoop Edge Function API Contracts

All Edge Functions require `Authorization: Bearer <supabase_user_jwt>` and return JSON.

## 1. `POST /functions/v1/classify-waste`
- **Request**: `{ image_path?: string, barcode?: string, municipality_code?: string, product_hint?: { name?: string, packaging?: string } }`
- **Response (`200`)**: `{ scan: ScanHistoryRecord, municipal_rule: MunicipalRule }`
- **Error (`503`)**: `{ error: "SERVICE_UNCONFIGURED", message: "AI_API_KEY is not configured on the Supabase Edge Function." }`

## 2. `POST /functions/v1/nearby-listings`
- **Request**: `{ latitude: number, longitude: number, radius_meters: 500 | 1000 | 2000 | 5000, category?: string, listing_type?: string, query?: string, sort?: "distance" | "newest" }`
- **Response (`200`)**: `{ listings: NearbyListingDTO[] }` (never includes exact lat/lng; returns `approx_distance_meters` and `public_area_label`).

## 3. `POST /functions/v1/match-requests`
- **Request**: `{ request_id?: string, listing_id?: string }`
- **Response (`200`)**: `{ matches: RequestMatchDTO[], notifications_sent: number }`

## 4. `POST /functions/v1/complete-transaction`
- **Request**: `{ transaction_id: string, action: "confirm_handover" | "cancel" | "dispute", reason?: string }`
- **Response (`200`)**: `{ transaction: PickupTransaction, completed: boolean, eco_karma_awarded: number }`
- **Guards**: Verifies caller is `owner_id` or `claimer_id`; validates state machine (`CLAIMED -> PICKUP_SCHEDULED -> HANDED_OVER -> COMPLETED`); awards Eco-Karma **only** when both parties confirm handover, using unique `idempotency_key`.

## 5. `POST /functions/v1/redeem-reward`
- **Request**: `{ reward_id: string }`
- **Response (`200`)**: `{ redemption: RewardRedemption, new_balance: number }`
- **Guards**: Atomic PostgreSQL `redeem_reward_atomic` verifies balance `>= points_cost` and `stock_remaining > 0`.

## 6. `POST /functions/v1/send-notification`
- **Request**: `{ user_id: string, type: string, title: string, body: string, data?: Record<string, unknown> }`
- **Response (`200`)**: `{ stored: true, push_dispatched: boolean, reason?: string }`
