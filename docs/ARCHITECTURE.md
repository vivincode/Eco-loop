# EcoLoop Android Architecture

## Overview
EcoLoop is a genuine React Native (Expo + Expo Router) Android application backed by Supabase (PostgreSQL + PostGIS + Auth + Storage + Realtime + Edge Functions) and a server-side Cloud Vision AI pipeline.

**Core Philosophy:** `REUSE FIRST -> RECYCLE SECOND -> DISPOSE RESPONSIBLY`

## Monorepo Layout
```text
ecoloop/
  apps/
    mobile/                # Genuine React Native + Expo Android app
      app/                 # Expo Router routes ((auth), (tabs), scanner, marketplace, requests, transactions, profile)
      src/
        components/        # Reusable UI primitives (Button, Card, Input, BottomSheet, Dialog, StatusBadge, etc.)
        features/          # Domain feature hooks & views (auth, scanner, marketplace, requests, messaging, rewards, impact)
        hooks/             # Connectivity, permissions, location, realtime hooks
        services/          # Typed Supabase client, Edge Function callers, barcode lookup
        stores/            # Zustand client UI/session state
        theme/             # Forest/Mint/Warm-Off-White design tokens
        types/             # Shared TypeScript domain & API contracts
        utils/             # Validators (Zod), formatters, privacy distance helpers
      assets/              # Adaptive Android icons, splash screen
      app.json             # Android permissions, package ID, plugins, EAS config
      eas.json             # Preview APK & Production AAB profiles
  supabase/
    migrations/            # Ordered SQL schema, PostGIS indexes, RLS policies, atomic RPCs
    functions/             # 6 Deno Edge Functions (secrets kept server-side)
    seed.sql               # Reference waste categories, municipal rules, achievements, reward catalog
  docs/                    # Architecture, DB, Security, AI, API Contracts, Android Build guides
```

## Runtime Architecture
1. **Mobile Client (`apps/mobile`)**:
   - **State**: TanStack Query manages all server-fetched records, retries, and offline cache; Zustand manages lightweight UI state (active filters, offline upload queue metadata, connectivity banner); `expo-secure-store` stores Supabase session tokens securely on Android Keystore.
   - **Native Android APIs**: `expo-camera` (photo + barcode), `expo-image-picker`, `expo-location` (foreground approximate discovery with manual fallback), `expo-notifications`, `react-native-maps`, `@react-native-community/netinfo`.
   - **Unconfigured-Service Honesty**: If `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` are absent, or if `classify-waste` returns `503 SERVICE_UNCONFIGURED`, the app displays a clear setup/unavailable card instead of fabricating data.
2. **Backend (`supabase/`)**:
   - **PostgreSQL + PostGIS**: 19 normalized tables with UUID primary keys, strict constraints, GIST geography indexes, and Row Level Security on every user-facing table.
   - **Edge Functions**: All privileged operations (Cloud Vision AI calls, PostGIS privacy-preserving radius queries, request matching, dual-party handover completion + Eco-Karma minting, atomic reward redemption, and Expo push notifications) run exclusively on the server.

## Multi-Agent Module Ownership
| Agent | Role | Owned Paths |
| :--- | :--- | :--- |
| Agent 0 | Lead Architect | `docs/*`, `apps/mobile/src/types/*`, `apps/mobile/src/theme/*`, `apps/mobile/src/services/supabase.ts`, `README.md` |
| Agent 1 | Android Frontend Engineer | `apps/mobile/app/**`, `apps/mobile/src/components/**`, `apps/mobile/src/hooks/*`, `apps/mobile/app.json`, `apps/mobile/eas.json` |
| Agent 2 | Backend & Database Engineer | `supabase/migrations/**`, `supabase/seed.sql`, `supabase/functions/complete-transaction`, `supabase/functions/redeem-reward`, `supabase/functions/send-notification` |
| Agent 3 | AI & Computer Vision Engineer | `supabase/functions/classify-waste/**`, `apps/mobile/src/features/scanner/**`, `apps/mobile/src/services/scannerService.ts` |
| Agent 4 | Marketplace Engineer | `supabase/functions/nearby-listings/**`, `apps/mobile/src/features/marketplace/**`, `apps/mobile/src/services/marketplaceService.ts` |
| Agent 5 | Community & Rewards Engineer | `supabase/functions/match-requests/**`, `apps/mobile/src/features/requests/**`, `apps/mobile/src/features/messaging/**`, `apps/mobile/src/features/rewards/**`, `apps/mobile/src/features/impact/**` |
| Agent 6 | QA & Security Engineer | `apps/mobile/__tests__/**`, `docs/QA_REPORT.md`, security/RLS audit & build verification |
