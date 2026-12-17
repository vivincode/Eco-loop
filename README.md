# EcoLoop

**Snap. Sort. Loop.** — *AI-Powered Household Waste Segregation & Hyperlocal Reuse Marketplace*

> **Full-Stack Expo Ready:** This repository contains the complete **EcoLoop** full-stack application—a Next.js App Router frontend paired with REST API route handlers (`src/app/api/**`), HTTP-only cookie sessions (`scrypt` password hashing), server-side anti-farming Eco-Karma enforcement, atomic persistent storage (`.ecoloop-data/db.json`), and optional live Gemini Vision classification (`GEMINI_API_KEY`) with deterministic demo fallback.

---

## 1. Project Overview

**EcoLoop** bridges the critical gap between household waste generation and circular neighborhood reuse. Every day, millions of households throw away clean cardboard boxes, glass jars, plastic containers, electronics, and usable household items simply because they are unsure which bin an item belongs in—or because they lack an effortless way to pass reusable items to someone nearby who actually needs them.

EcoLoop combines two complementary workflows into a single calm, trustworthy consumer platform:
1. **AI Snap & Sort:** Instant visual waste identification (simulated in this prototype) that tells residents the exact waste stream (Dry, Wet, Hazardous, E-Waste, or Reusable), confidence score, contamination-prevention preparation steps, and creative or practical **reuse potential**.
2. **Hyperlocal Reuse Marketplace & In-Need Board:** A one-tap bridge from scanning an item to listing it for neighbors within 0.5–5 km, or matching it directly with verified requests from community gardeners, NGOs, schools, and local small businesses—rewarding every completed loop with **Eco-Karma** points and measurable environmental impact metrics.

---

## 2. Problem Statement

Urban and semi-urban households face three interconnected sustainability failures:
- **Segregation Confusion & Contamination:** Mixed waste streams ruin recyclable batches. Residents often guess between dry, wet, or hazardous disposal, leading to high landfill diversion losses.
- **Premature Disposal of Reusable Goods:** Clean shipping cartons, glass jars, bubble wrap, leftover stationery, and small containers are treated as trash even when neighbors, makers, and community groups actively purchase or source those exact materials.
- **Zero Feedback Loop:** Current municipal waste systems give households no visibility into how much CO2, water, or landfill volume they saved, resulting in low long-term engagement.

---

## 3. Proposed Solution

EcoLoop turns waste sorting from a chore into a **hyperlocal circular micro-economy**:
- **Diagnose Before Disposal:** Residents snap or upload a photo of an item. EcoLoop classifies the material, explains disposal preparation (e.g., *flatten box, remove packing tape*), and highlights if the item has **high reuse value**.
- **Frictionless Scan-to-Share:** When reuse potential is high, one tap auto-populates a neighborhood marketplace listing with title, category, dimensions/condition notes, and suggested Eco-Karma reward.
- **Demand-Driven In-Need Board:** Local NGOs, schools, urban gardeners, and micro-businesses post standing material needs (e.g., *"20 medium cardboard boxes for book drive"*), enabling instant item-to-request matching.
- **Verified Eco-Karma & Impact Loop:** Completed handoffs award Eco-Karma points (with anti-farming guards), unlock badges, and update personal and neighborhood impact analytics.

---

## 4. Target Audience

| Segment | Primary Need | How EcoLoop Serves Them |
| :--- | :--- | :--- |
| **Urban Households & Students** | Quick clarity on waste sorting and decluttering packaging/items | 3-second AI Snap & Sort + effortless neighbor pickup |
| **Eco-Conscious Neighbors & Makers** | Free, clean packaging, jars, craft supplies, and household spares nearby | Radius-filtered Explore Nearby feed with instant claim & pickup slots |
| **Community NGOs & Schools** | Reliable supply of boxes, stationery, books, and reusable containers | Dedicated **In Need Board** with automated item matching |
| **Urban Gardeners & Micro-Businesses** | Compostables, planters, glass bottles, shipping cartons | Standing material requests and verified local handoffs |
| **Campus / Municipal Sustainability Leads** | Measurable diversion metrics and resident participation | Neighborhood Eco-Karma & CO2 / landfill diversion dashboards |

---

## 5. System Architecture

EcoLoop uses a full-stack Next.js App Router architecture. The React UI hydrates from `GET /api/state`, dispatches optimistic updates reconciled with server REST endpoints (`src/app/api/**`), enforces server-side idempotency and claim locks against an atomic persistent JSON store (`.ecoloop-data/db.json`), and supports live Vision AI via `GEMINI_API_KEY` with a zero-config deterministic fallback classifier.

```mermaid
flowchart TD
    UI["Next.js App Router UI Layer"] --> Nav["Responsive Shell: Desktop Sidebar + Mobile Bottom Nav"]
    UI --> Mod1["Module 1: Landing, Auth & Onboarding"]
    UI --> Mod2["Module 2: Home Dashboard & Expo Demo Bar"]
    UI --> Mod3["Module 3: AI Snap & Sort Scanner"]
    UI --> Mod4["Module 4: Hyperlocal Marketplace & In-Need Board"]
    UI --> Mod5["Module 5: Eco-Karma, Impact & Rewards"]

    Mod2 --> State["EcoLoop Store: Optimistic State + API Sync"]
    Mod3 --> State
    Mod4 --> State
    Mod5 --> State

    subgraph Backend["Next.js Full-Stack Backend (src/app/api/**)"]
        API["REST API Route Handlers"]
        Auth["Cookie Session + scrypt Auth"]
        AI["Server Classifier (Gemini Vision + Demo Fallback)"]
        DB["Atomic Persistent Store (.ecoloop-data/db.json)"]
    end

    State -->|"REST JSON"| API
    API --> Auth
    API --> AI
    API --> DB
    AI -->|"Scan-to-Share Auto-Fill"| Mod4
```

---

## 6. How the Application Works

1. **Enter or Launch Demo:** Visitors land on the EcoLoop showcase page or jump straight into the **Expo Demo Flow** via the prominent **"Try Demo"** / **"Explore Demo"** entry point.
2. **Snap or Upload Waste:** Users capture a frame via webcam (where supported), upload any local image, or pick a curated demo sample (Cardboard Delivery Box, Glass Mason Jar, PET Bottle, AA Batteries, Used Coffee Grounds, Damaged USB Cable).
3. **Simulated AI Classification:** After a crisp scanning sweep animation, the simulated classifier outputs material type, waste bin category (`Dry Waste`, `Wet Waste`, `Hazardous`, `E-Waste`, `Reusable`), confidence score, preparation checklist, and reuse viability (`High`, `Medium`, `Low`).
4. **Decide: Sort or Loop:**
   - For non-reusable items, users follow the bin & preparation checklist and log a verified sort action for baseline Eco-Karma.
   - For high-reuse items, users select **"List for Reuse"**, jumping into **Scan-to-Share** with pre-filled listing details.
5. **Publish & Match Locally:** Listings appear immediately in **Explore Nearby** (filterable by category, search, and radius 0.5–5 km) and can match requests on the **In Need Board**.
6. **Claim & Coordinate Pickup:** A neighbor (or simulated demo neighbor trigger) claims the item, selects a pickup time window, and completes the handoff code/confirmation.
7. **Earn Eco-Karma & Track Impact:** Confirmed handoffs credit Eco-Karma points (guarded against duplicate/repeat farming), unlock badges, and update live Recharts visualizations for CO2 avoided, kg diverted, and neighborhood circularity.

---

## 7. Complete User Journey

```mermaid
flowchart LR
    A["User"] --> B["Scan Waste"]
    B --> C["AI Classification (Simulated)"]
    C --> D["Reuse Assessment"]
    D -->|"High Reuse Potential"| E["Marketplace Listing (Scan-to-Share)"]
    D -->|"Dispose Responsibly"| I["Bin Prep & Sort Credit"]
    E --> F["Neighbor Claims"]
    F --> G["Pickup Coordination & Confirmation"]
    G --> H["Eco-Karma Rewards & Impact Update"]
    I --> H
```

---

## 8. Detailed Explanation of Major Modules

### Module A — Identity, Onboarding & Demo Orchestrator
- **Simulated Auth & Onboarding:** Instant demo sign-in, neighborhood radius selection (`0.5 km` to `5 km`), household waste priorities, and interest tags stored locally.
- **Expo Demo Controller:** Persistent demo banner/drawer allowing presenters to trigger the 2–3 minute guided scenario step-by-step (including *"Simulate Neighbor Claim"* when needed) and **Reset Demo Data** cleanly between expo judges.

### Module B — AI Snap & Sort Scanner (`Simulated`)
- **Multi-Input Capture:** Drag-and-drop file upload, live browser camera capture (`navigator.mediaDevices.getUserMedia` with graceful fallback), and instant demo sample cards.
- **Transparent Simulation Notice:** Explicitly labels classifications as simulated AI predictions powered by deterministic/keyword-matched mock inference.
- **Actionable Output:** Bin color badge, confidence meter, 3-step prep instructions (clean/dry/flatten), disposal warning if hazardous/e-waste, and reuse opportunity scoring.

### Module C — Hyperlocal Reuse Marketplace & Scan-to-Share
- **Explore Nearby:** Searchable, category-filtered, radius-filtered cards showing distance (`0.3 km`, `0.8 km`, etc.), condition, Eco-Karma bounty, and availability status (`Available`, `Claimed`, `Picked Up`).
- **Scan-to-Share:** Seamless handoff from Scan Results to Create Listing—auto-populating item title, category, description, suggested pickup window, and preview image.
- **Pickup Coordination:** Dedicated view for active claims and listings with pickup window selection, neighborhood landmark note, 4-digit handoff confirmation, and instant state sync.

### Module D — Community "In Need" Request Board
- **Verified Community Requests:** Posts from local urban gardens, animal shelters, schools, makerspaces, and NGOs.
- **Create Request & Smart Matching:** Users can post a new material need; the system automatically highlights matching marketplace listings or recent scans.

### Module E — Eco-Karma, Environmental Impact & Rewards
- **Eco-Karma Ledger:** Tracks earned points by action type (`Segregation`, `Reuse Handoff`, `In-Need Fulfillment`) with idempotency guards preventing duplicate reward farming on the same listing or scan.
- **Impact Analytics (Recharts):** Weekly diversion trend charts, waste-stream breakdown, CO2 saved (kg), and water/landfill equivalents.
- **Achievements & Local Rewards:** Unlockable sustainability badges and redeemable community perks (e.g., compost kit voucher, local cafe cup discount).

---

## 9. Application Screens & Intended Visual Appearance

Every screen shares a calm, tactile environmental-tech aesthetic: **Warm Off-White (`#F8F8F4`)** canvas, crisp **Pure White (`#FFFFFF`)** elevated cards with subtle stone borders (`#E4E7E1`), **Forest Green (`#1B4332`)** primary actions, **Fresh Mint (`#52B788` / `#D8F3DC`)** highlights, and **Dark Charcoal (`#1E2421`)** typography.

| # | Screen | Route | Intended Visual Appearance & Layout |
| :--- | :--- | :--- | :--- |
| 1 | **Landing Page** | `/` | Editorial split hero with clean headline, live interactive preview card of a cardboard box scan-to-reuse loop, prominent **"Try Expo Demo"** CTA in Forest Green, 3-step visual explainer strip, and neighborhood impact counter. |
| 2 | **Login / Signup (Simulated)** | `/auth` | Centered elevated white card on warm off-white backdrop with soft botanical geometric accents; toggle between Sign In / Create Account, plus one-click **"Continue as Demo Resident (Aarav)"** shortcut. |
| 3 | **User Onboarding** | `/onboarding` | 3-step progressive card stepper: (1) Neighborhood & pickup radius slider, (2) Household focus pills (Packaging, Kitchen/Compost, Electronics, Books), (3) Goal confirmation with instant transition to Dashboard. |
| 4 | **Home Dashboard** | `/dashboard` | Top greeting with current Eco-Karma pill & **Expo Demo Guided Checklist** bar; 3 KPI cards (Items Segregated, Items Reused, CO2 Saved); quick-action hero cards for **Snap & Sort** and **Explore Nearby**; recent activity feed. |
| 5 | **AI Snap & Sort Scanner** | `/scan` | Clean two-column studio: Left/Top viewfinder frame with subtle corner brackets, camera toggle, upload dropzone, and animated laser-sweep scan state; Right/Bottom quick-pick demo sample tray (Cardboard Box, Glass Jar, PET Bottle, etc.). |
| 6 | **Scan Results** | `/scan/result` | High-clarity classification header showing material icon, bin badge (e.g., `Dry Waste — Blue/Paper`), simulated confidence bar (`94%`), contamination prep checklist, and a highlighted Fresh Mint banner when Reuse Potential is High. |
| 7 | **Reuse Recommendation** | `/scan/reuse` | Editorial card layout comparing **Recycle Properly** vs. **Reuse Locally** impact; lists 3 practical home/community reuse ideas, nearby matching "In Need" requests, and a primary **"List for Reuse (Scan-to-Share)"** button. |
| 8 | **Create Listing** | `/marketplace/create` | Clean structured form pre-populated when arriving from Scan-to-Share: photo preview, title, category pills, condition selector, quantity, neighborhood pickup spot, time window, and live card preview on desktop. |
| 9 | **Explore Nearby** | `/marketplace` | Sticky filter toolbar (search input, category chips, radius dropdown `0.5–5 km`, status filter) above a responsive 3-column card grid featuring item photo/illustration, distance badge (`0.4 km away`), Eco-Karma tag, and status pill. |
| 10 | **Item Details** | `/marketplace/[id]` | Two-column detail view: large item visual + reuse tags on left; neighbor profile card, distance/landmark info, preparation notes, Eco-Karma reward preview, and **"Claim Item"** CTA on right. |
| 11 | **In Need Board** | `/in-need` | Community request cards tagged by organization type (`NGO`, `School`, `Urban Garden`, `Small Business`), urgency badge, progress bar (e.g., `12 / 20 boxes fulfilled`), matching scan suggestions, and **"Post a Request"** modal/drawer. |
| 12 | **My Listings** | `/my-listings` | Tabbed management view (`Available`, `Claimed — Pending Pickup`, `Completed`) with quick status badges, one-click **"Simulate Neighbor Claim"** button for expo demos, and direct link to pickup coordination. |
| 13 | **My Claims** | `/my-claims` | Clean list of items the user has claimed from neighbors, showing pickup window countdown, neighbor landmark instructions, status timeline, and **"Coordinate Pickup"** action. |
| 14 | **Pickup Coordination** | `/pickup/[id]` | Focused handoff workspace showing item summary, two-party timeline (`Listed → Claimed → Pickup Scheduled → Confirmed`), time-slot selector, simulated chat/handoff notes, 4-digit pickup code, and **"Confirm Pickup & Award Eco-Karma"** action. |
| 15 | **Eco-Karma Dashboard** | `/eco-karma` | Celebratory yet clean summary header with circular level ring (`Neighborhood Steward`), point breakdown cards, recent Eco-Karma transaction ledger, and quick link to Rewards & Impact. |
| 16 | **Environmental Impact** | `/impact` | Data-rich Recharts dashboard: Area/Bar chart of weekly waste diverted (kg), Donut chart of waste streams (`Dry`, `Reusable`, `Wet`, `E-Waste`), CO2 & water equivalence cards, and neighborhood leaderboard snapshot. |
| 17 | **Rewards** | `/rewards` | Two-section layout: Top **Achievement Badges** grid (earned in full color, locked in muted monochrome with progress bars); Bottom **Community Perks** catalog where users can redeem simulated Eco-Karma points. |
| 18 | **Profile & Settings** | `/profile` | Resident profile card, editable neighborhood & radius preferences, notification toggles, demo mode controls (**Reset Demo Data**), and transparent prototype disclaimer card. |

---

## 10. Design Philosophy & UI Direction

EcoLoop rejects noisy, neon, generic admin templates in favor of an **editorial climate-tech aesthetic** inspired by modern circular-economy brands:
- **Color Palette:**
  - Primary Action & Brand Anchor: **Forest Green** (`#1B4332`)
  - Secondary Accent & Positive Reuse Cue: **Fresh Mint** (`#40916C` / `#D8F3DC`)
  - Page Canvas: **Warm Off-White** (`#F7F7F2`)
  - Card Surfaces: **Pure Clean White** (`#FFFFFF`) with hairline borders (`#E5E8E2`)
  - Primary Ink: **Dark Charcoal** (`#1C2420`) and muted slate-sage (`#5C6B63`)
  - Semantic Bin Indicators: Blue (`Dry`), Emerald (`Wet/Compost`), Amber (`Reuse`), Rose (`Hazardous/E-Waste`)
- **Typography:** `Plus Jakarta Sans` / `DM Sans` style geometric clarity paired with crisp tabular numbers for Eco-Karma scores, distances, and impact metrics.
- **Navigation Architecture:** Persistent collapsible **Desktop Sidebar** (`240px`) on `md+` screens and a thumb-friendly **Mobile Bottom Navigation Bar** (`Home`, `Scan`, `Nearby`, `In Need`, `Karma`) plus a top contextual bar with the Demo Tour & Reset controls.
- **Motion:** Purposeful micro-interactions only—smooth scanner sweep animation, subtle card elevation on hover, and crisp state transitions without fake blocking loaders.

---

## 11. Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | Modular routing, fast client transitions, clean component boundaries |
| **Language** | TypeScript | Strict domain interfaces for Scans, Listings, Claims, Requests, and Karma |
| **Styling** | Tailwind CSS | Design tokens, responsive desktop sidebar & mobile bottom nav |
| **Icons** | Lucide React | Crisp, consistent iconography across waste categories and navigation |
| **Charts** | Recharts | Interactive CO2, diversion trend, and waste-stream breakdowns |
| **State & Persistence** | React Context + REST API + `.ecoloop-data/db.json` | Optimistic client UI synced with atomic server JSON storage (`localStorage` offline fallback) |
| **Backend API** | Next.js Route Handlers (`src/app/api/**`) | 13 REST endpoints for auth cookies, AI scan, listing claims, pickup confirmation, In-Need pledges, and rewards |

---

## 12. Current Prototype Scope & Safeguards

To stay zero-config and rock-solid on-stage at the college expo while functioning as a real full-stack application:
- **Zero-Config Persistent Backend:** All scans, listings, neighbor claims, In-Need pledges, Eco-Karma ledger transactions, and reward redemptions persist on disk in `.ecoloop-data/db.json` via serialized atomic file writes (`src/lib/server/db.ts`), with server-side idempotency guards preventing duplicate Eco-Karma farming.
- **Vision AI with Graceful Fallback:** `POST /api/scan` uses Gemini Vision (`gemini-2.5-flash`) automatically when `GEMINI_API_KEY` is provided in `.env.local`, and falls back deterministically to the server demo classifier when running offline or without keys.
- **Expo Demo Acceleration:** Neighbor claims can be triggered in one click via **"Simulate Neighbor Claim"** on **My Listings** so a single presenter can demonstrate the complete multi-party loop smoothly.
- **No External Payment Gateways:** Community perks redeem via server-verified Eco-Karma balances and generated demo voucher codes.

---

## 13. Future Backend & AI Integration Roadmap

1. **Phase 1 — Real Vision AI Pipeline:** Replace `mockClassifier.ts` with a fine-tuned multimodal vision endpoint (e.g., Gemini Vision / custom YOLOv8 + VLM) returning structured JSON bin classification, contamination checks, and dimensions.
2. **Phase 2 — Persistent Backend & Auth:** Connect Supabase / PostgreSQL with Row-Level Security, OAuth/OTP authentication, and real-time claim locks (`SELECT ... FOR UPDATE`) to prevent double-claiming.
3. **Phase 3 — Geospatial Indexing & Notifications:** Integrate PostGIS radius queries (`ST_DWithin`), privacy-preserving neighborhood fuzzing before claim confirmation, and real-time pickup chat/push alerts.
4. **Phase 4 — Verified Community Partners & Municipal APIs:** Enable verified NGO/school onboarding, QR-code drop-off verification at campus/ward hubs, and municipal diversion reporting exports.

---

## 14. Installation & Execution Instructions

### Prerequisites
- **Node.js** `18+` (tested on Node `v26.13.0`)
- **npm** `10+`

### Run Locally

```bash
# 1. Clone the repository (or navigate into the project folder)
cd ecoloop

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### Running the 2–3 Minute Expo Demo Flow
1. Click **"Try Expo Demo"** on the Landing Page (or open the **Expo Demo Bar** at the top of the app).
2. Navigate to **Snap & Sort** (`/scan`) and select the **"Cardboard Delivery Box"** sample (or upload any cardboard box image).
3. Inspect the simulated `Dry Waste` + `High Reuse Potential` result and click **"List for Reuse"**.
4. Review the auto-populated listing in **Scan-to-Share** (`/marketplace/create`) and click **"Publish Listing"**.
5. On **My Listings** (or via the Expo Demo prompt), click **"Simulate Neighbor Claim"** to watch a neighbor reserve the box.
6. Open **Pickup Coordination**, click **"Confirm Pickup & Award Eco-Karma"**, and watch your **Eco-Karma** points and **Environmental Impact** charts update immediately.
7. Click **"Reset Demo Data"** in the top Expo Demo bar anytime to restore the pristine initial state for the next judge.

### Production Build Check

```bash
npm run build
npm run start
```
