<div align="center">
  <img src="apps/mobile/assets/icon.png" alt="EcoLoop App Icon" width="96" height="96" />
  <h1>EcoLoop</h1>
  <p><strong>From Waste to Worth.</strong></p>
  <p>An Android app that helps households sort waste accurately, give usable items to neighbors nearby, and turn everyday recycling and reuse into measurable community impact.</p>
</div>

---

## Our Core Rule

> **Reuse First → Recycle Second → Dispose Responsibly**

Before something goes into a trash bin, EcoLoop helps you answer three everyday questions:
1. **What is this made of, and which bin does it belong in?**
2. **Do I need to rinse, flatten, or handle it safely first?**
3. **Could a neighbor, gardener, school, or community group nearby reuse it instead?**

---

## The Problem We Solve

- **Bin confusion:** Most households guess whether packaging, containers, or electronics go into wet waste, dry recycling, or hazardous drop-off—causing whole batches of recyclables to get ruined.
- **Good things thrown away:** Clean cardboard boxes, glass jars, plastic containers, used books, tools, and clothes end up in landfills simply because there is no easy way to hand them to someone a few streets away.
- **Safety risks:** Items like batteries, expired medicines, and broken glass need special care so they do not harm sanitation workers or neighbors.

---

## How EcoLoop Works

```mermaid
flowchart LR
    A["1. Snap Photo or Scan Barcode"] --> B["2. See Bin & Prep Guide"]
    B --> C{"Can Someone Reuse It?"}
    C -- "Yes" --> D["3. Share with Neighbors Nearby"]
    C -- "No" --> E["Recycle or Dispose Safely"]
    D --> F["Neighbor Claims & Chats in App"]
    F --> G["Both Confirm Pickup"]
    G --> H["4. Earn Eco-Karma & Track Impact"]
```

1. **Snap & Sort:** Take a photo, choose one from your phone, or scan a product barcode. EcoLoop identifies the material, checks if it needs rinsing or drying, flags safety hazards, and matches your city's local bin rules (**Green** for food/compost, **Blue** for clean dry recycling, **Red** for hazardous items).
2. **Share Nearby:** If an item can be reused, list it in seconds as a **Free Giveaway**, **Lending**, or **Exchange** so people within `500 m` to `5 km` can find it.
3. **Answer Community Needs:** Browse the **In Need** board where local gardeners, schools, small businesses, and charities post what materials they are looking for (such as jars, clean bottles, boxes, or books), and get matched automatically.
4. **Coordinate & Earn Eco-Karma:** Schedule a safe pickup point, chat privately inside the app, and confirm the handoff together. Once both people confirm, both earn **Eco-Karma points** and see real waste diverted on the neighborhood impact dashboard.

---

## What Is Inside the App

| Section | What It Does |
| :--- | :--- |
| **Home** | Your personal dashboard showing your recent activity, completed exchanges, Eco-Karma points, and quick shortcuts. |
| **AI Scanner** | Camera, photo picker, and barcode reader that gives bin sorting steps, cleaning tips, safety warnings, and reuse ideas. |
| **Explore Nearby** | Browse or view a neighborhood map of reusable items near you (`500 m`, `1 km`, `2 km`, or `5 km`), filter by category, and claim items. |
| **In Need Board** | Post requests for materials you need or offer matching items you already have at home. |
| **Pickup & Chat** | Track every step of an exchange (`Available → Claimed → Pickup Scheduled → Handed Over → Completed`) and message privately without sharing phone numbers. |
| **Eco-Karma & Impact** | Earn verified points, unlock achievement badges, redeem community rewards, and view how much waste your neighborhood has kept out of landfills. |
| **Profile & Privacy** | Choose your account role (Household, Gardener, Artisan/Small Business, NGO/School, or Recycler), switch city waste rules, and manage your location privacy. |

---

## Built With Privacy & Safety in Mind

- **Your home address stays private:** Neighbors only see your general area and approximate distance (for example, `~500 m away`), never your exact home coordinates or personal phone number.
- **Dangerous waste is protected:** Batteries, e-waste, medicines, chemicals, and broken glass are automatically marked with safety handling warnings and cannot be shared as reusable items.
- **Honest rewards & impact numbers:** Eco-Karma points and waste-diverted totals are only added after both people confirm a real exchange—scanning alone does not grant unlimited points, and clearly separates real measured exchanges from estimated savings.
- **No fake data:** Every user profile, AI scan, neighborhood listing, chat message, and impact metric connects to a live database and real vision AI service.

---

## App Screenshots

All screenshots below were captured directly on a live Android device running EcoLoop (`v1.0.5`):

| Home Dashboard | AI Waste Scanner | Explore Nearby | In Need Board |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/01-home.png" alt="EcoLoop Home Dashboard" width="210" /> | <img src="docs/screenshots/02-scan.png" alt="EcoLoop AI Waste Scanner" width="210" /> | <img src="docs/screenshots/03-explore.png" alt="EcoLoop Explore Nearby" width="210" /> | <img src="docs/screenshots/04-in-need.png" alt="EcoLoop In Need Board" width="210" /> |

| Eco-Karma Dashboard | Reward Catalog | Profile & Preferences |
| :---: | :---: | :---: |
| <img src="docs/screenshots/05-karma.png" alt="EcoLoop Eco-Karma Dashboard" width="210" /> | <img src="docs/screenshots/07-rewards.png" alt="EcoLoop Reward Catalog" width="210" /> | <img src="docs/screenshots/06-profile.png" alt="EcoLoop Profile Screen" width="210" /> |

---

## Try It on Android

1. **Install the Android APK** built from `apps/mobile`:
   - Connect your Android phone with USB Debugging enabled and run:
     ```powershell
     adb install -r "apps/mobile/android/app/build/outputs/apk/release/app-release.apk"
     ```
   - Or copy `app-release.apk` to your phone and tap it to install.
2. **Sign in quickly:** Tap **Sign In / Demo Login** → **Demo Login (Live Test Account)** to try the live app immediately, or create your own account with email.

---

## Project Layout & Developer Guides

```text
ecoloop/
  apps/mobile/          # Android mobile app (React Native + Expo)
  supabase/             # Database setup, security rules, and server functions
  docs/                 # Technical architecture, database, AI, security, and build guides
```

For technical setup, database details, security architecture, and Android build steps, see:
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Guide](docs/DATABASE.md)
- [AI Waste Recognition Guide](docs/AI.md)
- [Security & Privacy Model](docs/SECURITY.md)
- [Android Build Instructions](docs/ANDROID_BUILD.md)
- [QA & Verification Report](docs/QA_REPORT.md)

---

## Credits

This app was crafted by **Vivin M**, **Rohan Kumar**, **Sukesh**, **Varshana Shree**, and **Suruthika**.
