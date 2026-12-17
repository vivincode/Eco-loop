# EcoLoop — Android Application

**From Waste to Worth.** — *AI-Powered Household Waste Segregation & Hyperlocal Circular Exchange Platform*

> **Architecture:** Genuine React Native + Expo Router Android application (`apps/mobile`) backed by Supabase (PostgreSQL + PostGIS + Auth + Storage + Realtime + Edge Functions in `supabase/`) and a server-side Cloud Vision AI pipeline. Zero demo mode, zero mock accounts, and zero fabricated predictions or statistics.

---

## Core Philosophy

```text
REUSE FIRST  →  RECYCLE SECOND  →  DISPOSE RESPONSIBLY
```

EcoLoop helps residents understand what an item is made of, how local municipal rules treat it, whether it is safe to handle, and whether a neighbor, gardener, school, NGO, or small business nearby can reuse it before it ever enters a waste bin.

---

## Repository Structure

```text
ecoloop/
  apps/
    mobile/                        # React Native + Expo + Expo Router Android app
      app/
        (auth)/                    # Onboarding, Registration, Login, Password Recovery
        (tabs)/                    # Bottom Tab Navigation (Home, Scan, Explore, In Need, Eco-Karma, Profile)
        scanner/                   # Camera + Barcode, Image Preview, AI Result, Scan History
        marketplace/               # Create Listing, Item Details, My Listings, My Claims
        requests/                  # Create Request, Request Detail & Matches
        transactions/              # Lifecycle Stepper, Pickup Scheduling, Report/Dispute
        messaging/                 # Private Realtime Conversations & Chat
        notifications/             # In-app & Push Notifications
        rewards/                   # Achievements, Reward Catalogue, Redemption History
        impact/                    # Measured vs. Estimated Neighborhood Impact
        profile/                   # Settings & Privacy Controls
      src/
        components/ui/             # Reusable Design-System Components
        features/                  # TanStack Query & Realtime Hooks
        hooks/                     # NetInfo Connectivity & Approximate GPS/Manual Location
        services/                  # Supabase Client (SecureStore), Auth, Scanner, Marketplace, Community
        stores/                    # Zustand UI Preferences Store
        theme/                     # Forest Green / Mint / Warm Off-White Tokens
        types/                     # Shared Domain & API TypeScript Contracts
        utils/                     # Zod Schemas, Coordinate Grid Snapping, State Machines
      __tests__/                   # Automated Jest Contract, Privacy & Security Audit Tests
      assets/                      # Android Adaptive Icons & Splash Assets
      app.json                     # Android Package, Permissions & Expo Plugins
      eas.json                     # EAS Preview APK & Play Store AAB Profiles
  supabase/
    migrations/                    # 19-table PostgreSQL + PostGIS Schema, RLS Policies, Atomic RPCs
    functions/                     # classify-waste, nearby-listings, match-requests, complete-transaction, redeem-reward, send-notification
    seed.sql                       # Reference Waste Categories, Municipal Rules, Achievements & Reward Catalog
  docs/
    ARCHITECTURE.md
    DATABASE.md
    SECURITY.md
    AI.md
    API_CONTRACTS.md
    ANDROID_BUILD.md
    QA_REPORT.md
```

---

## System Architecture

```mermaid
flowchart TD
    App["Android App (Expo Router + React Native)"] --> Auth["Supabase Auth + SecureStore"]
    App --> Camera["Expo Camera + Barcode + Image Picker"]
    App --> Loc["Expo Location (250m Grid Snap + Manual Fallback)"]
    App --> Maps["React Native Maps (Approximate Area Circles)"]

    Camera -->|"Private Upload"| Storage["Supabase Storage (scan-images, listing-images, avatars)"]
    App -->|"Bearer JWT"| Edge["Supabase Edge Functions (Deno)"]

    subgraph Server["Trusted Server Layer"]
        Edge --> Vision["classify-waste (Gemini / OpenAI Vision + municipal_rules)"]
        Edge --> Geo["nearby-listings (PostGIS ST_DWithin)"]
        Edge --> Match["match-requests (PostGIS + Keyword Scoring)"]
        Edge --> Tx["complete-transaction (Dual-Party Handover + Eco-Karma)"]
        Edge --> Redeem["redeem-reward (Atomic Ledger Debit)"]
        Edge --> Push["send-notification (Expo Push API)"]
    end

    Server --> DB["PostgreSQL + PostGIS + Row Level Security (19 Tables)"]
    DB -->|"Realtime postgres_changes"| App
```

---

## Core Modules

1. **Authentication & Profiles (`app/(auth)/`, `app/(tabs)/profile.tsx`)**: Email registration, verification, login, password recovery, SecureStore chunked session persistence, avatar upload, role verification status (`household`, `gardener`, `artisan`, `ngo_school`, `recycler`), and soft account deletion.
2. **AI Snap & Sort (`app/(tabs)/scan.tsx`, `app/scanner/*`, `classify-waste`)**: Camera capture, gallery upload, barcode scanning (Open Food Facts lookup), server-side Cloud Vision JSON inference (`AI_PROVIDER` + `AI_API_KEY` secret), confidence threshold enforcement (`< 0.72` or `RED` forces confirmation), and independent `municipal_rules` guidance (`GREEN`, `BLUE`, `RED`). Returns `503 SERVICE_UNCONFIGURED` cleanly if no AI key is configured.
3. **Hyperlocal Reuse Marketplace (`app/(tabs)/explore.tsx`, `app/marketplace/*`, `nearby-listings`)**: Multi-photo listings (`FREE_GIVEAWAY`, `LENDING`, `EXCHANGE`), PostGIS radius discovery (`500 m`, `1 km`, `2 km`, `5 km`), map/list views using approximate area circles only (never raw residential coordinates), atomic claiming, and state-machine enforcement.
4. **In-Need Request Board & Matching (`app/(tabs)/requests.tsx`, `app/requests/*`, `match-requests`)**: Community material requests matched against available nearby listings via PostGIS and category/material scoring.
5. **Pickup Coordination, Messaging & Notifications (`app/transactions/*`, `app/messaging/*`, `app/notifications/*`)**: Full lifecycle (`AVAILABLE → CLAIMED → PICKUP_SCHEDULED → HANDED_OVER → COMPLETED`), dual-party handover confirmation, participant-only Supabase Realtime chat, Expo Push registration, and dispute reporting.
6. **Eco-Karma & Environmental Impact (`app/(tabs)/karma.tsx`, `app/rewards/*`, `app/impact/index.tsx`)**: Append-only server-side `eco_transactions` ledger with `idempotency_key` duplicate-reward protection, achievements, atomic reward redemptions, and transparent impact reporting separating **measured diverted weight/exchanges** from **estimated CO2e avoided**.

---

## Configuration & Setup

### 1. Supabase Backend
Apply the SQL migrations in `supabase/migrations/` in order (`0001` through `0004`), load `supabase/seed.sql` for reference municipal rules/categories/achievements, and deploy the 6 Edge Functions in `supabase/functions/`:

```bash
supabase db push
supabase secrets set AI_PROVIDER=gemini AI_API_KEY=<your-cloud-vision-key>
supabase functions deploy classify-waste nearby-listings match-requests complete-transaction redeem-reward send-notification
```

### 2. Android Mobile App (`apps/mobile`)
Copy `apps/mobile/.env.example` to `apps/mobile/.env` and fill in your Supabase project URL and anon key:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
EXPO_PUBLIC_DEFAULT_MUNICIPALITY=DEFAULT_URBAN
```

Install dependencies and run checks:

```bash
cd apps/mobile
npm install --legacy-peer-deps
npm run typecheck
npm test
```

### 3. Android APK & Play Store AAB Builds
See [docs/ANDROID_BUILD.md](file:///e:/DT%20SDG/ecoloop/docs/ANDROID_BUILD.md) for local Gradle APK (`npx expo prebuild --platform android` → `./gradlew assembleDebug`) and Expo EAS (`preview` APK / `production` AAB) instructions.
