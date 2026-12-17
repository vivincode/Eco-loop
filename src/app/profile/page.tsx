"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Compass,
  Cpu,
  FlaskConical,
  LogOut,
  MapPin,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  PageHeader,
} from "@/components/ui/Primitives";
import { LinkButton } from "@/components/karma/LinkButton";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { ListingCategory } from "@/types/ecoloop";

const PRIORITY_OPTIONS: ListingCategory[] = [
  "Packaging & Boxes",
  "Glass & Jars",
  "Plastics & Containers",
  "Electronics & Cables",
  "Books & Stationery",
  "Garden & Compost",
  "Home & Craft",
];

const NEIGHBORHOOD_PRESETS = [
  "Greenwood Enclave, Sector 4",
  "Maple Court, Sector 4",
  "Cedar Lane Allotment",
  "Oakridge Park",
  "University Heights",
];

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "EC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfilePage() {
  const {
    state,
    hydrated,
    totalKarma,
    availableKarma,
    updateUser,
    resetDemoData,
  } = useEcoLoop();

  const [name, setName] = useState(state.user.name);
  const [email, setEmail] = useState(state.user.email);
  const [neighborhood, setNeighborhood] = useState(state.user.neighborhood);
  const [radiusKm, setRadiusKm] = useState(state.user.radiusKm);
  const [priorities, setPriorities] = useState<string[]>(state.user.priorities);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    state.user.notificationsEnabled
  );
  const [justSaved, setJustSaved] = useState(false);

  // Keep form synchronized when localStorage hydrates or Reset Demo Data runs
  useEffect(() => {
    setName(state.user.name);
    setEmail(state.user.email);
    setNeighborhood(state.user.neighborhood);
    setRadiusKm(state.user.radiusKm);
    setPriorities(state.user.priorities);
    setNotificationsEnabled(state.user.notificationsEnabled);
  }, [state.user, hydrated]);

  const togglePriority = (category: string) => {
    setPriorities((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || "EcoLoop Resident";
    const cleanEmail = email.trim() || "resident@ecoloop.demo";
    const cleanNeighborhood =
      neighborhood.trim() || "Greenwood Enclave, Sector 4";

    updateUser({
      name: cleanName,
      email: cleanEmail,
      neighborhood: cleanNeighborhood,
      radiusKm,
      priorities,
      notificationsEnabled,
      avatarInitials: computeInitials(cleanName),
    });

    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const handleReset = () => {
    resetDemoData();
    setJustSaved(false);
  };

  return (
    <AppShell>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="Resident Account"
          title="Profile & Prototype Settings"
          subtitle="Manage your hyperlocal reuse radius, material priorities, and Expo prototype controls."
          actions={
            <>
              <LinkButton href="/onboarding" variant="outline" size="md">
                <Compass className="h-4 w-4 text-[#40916C]" />
                Re-run Onboarding
              </LinkButton>
              <LinkButton href="/auth" variant="ghost" size="md">
                <LogOut className="h-4 w-4" />
                Switch / Simulated Sign Out
              </LinkButton>
            </>
          }
        />

        {/* Resident Identity Banner */}
        <Card padding="md" className="border-[#40916C]/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#1B4332] text-lg font-extrabold text-[#D8F3DC] shadow-xs">
                {computeInitials(name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[#1C2420] truncate">
                    {state.user.name}
                  </h2>
                  <Badge variant="mint">Verified Resident (Demo)</Badge>
                </div>
                <p className="text-xs sm:text-sm text-[#5C6B63] truncate">
                  {state.user.email} &bull; {state.user.neighborhood}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] px-3.5 py-2 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                  Available / Total
                </p>
                <p className="text-sm font-extrabold text-[#1B4332] tabular-nums">
                  {availableKarma} / {totalKarma} pts
                </p>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Editable Resident Form */}
          <Card padding="lg" className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E8E2]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4.5 w-4.5 text-[#40916C]" />
                  <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                    Resident Preferences
                  </h2>
                </div>
                {justSaved && (
                  <Badge variant="forest">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Saved
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#5C6B63]"
                  >
                    Display Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5C6B63]" />
                    <input
                      id="profile-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-9 pr-3 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:outline-none focus:ring-2 focus:ring-[#D8F3DC]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#5C6B63]"
                  >
                    Email Address
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-white px-3.5 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:outline-none focus:ring-2 focus:ring-[#D8F3DC]"
                  />
                </div>
              </div>

              {/* Neighborhood + Quick Presets */}
              <div className="space-y-2">
                <label
                  htmlFor="profile-neighborhood"
                  className="block text-xs font-semibold uppercase tracking-[0.05em] text-[#5C6B63]"
                >
                  Hyperlocal Neighborhood / Campus Zone
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#40916C]" />
                  <input
                    id="profile-neighborhood"
                    type="text"
                    required
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-white pl-9 pr-3 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:outline-none focus:ring-2 focus:ring-[#D8F3DC]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {NEIGHBORHOOD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNeighborhood(preset)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        neighborhood === preset
                          ? "bg-[#D8F3DC] text-[#1B4332] border border-[#40916C]/40"
                          : "bg-[#F7F7F2] text-[#5C6B63] border border-[#E5E8E2] hover:text-[#1C2420]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pickup Radius */}
              <div className="space-y-2.5 rounded-2xl bg-[#F7F7F2] border border-[#E5E8E2] p-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="profile-radius"
                    className="text-xs font-semibold uppercase tracking-[0.05em] text-[#5C6B63]"
                  >
                    Walk / Bike Pickup Radius
                  </label>
                  <span className="inline-flex items-center rounded-full bg-[#1B4332] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">
                    {radiusKm} km
                  </span>
                </div>
                <input
                  id="profile-radius"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full accent-[#1B4332] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-[#5C6B63]">
                  <span>1 km (Same block)</span>
                  <span>5 km (Ward-wide)</span>
                  <span>10 km (District)</span>
                </div>
              </div>

              {/* Reuse Priorities */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.05em] text-[#5C6B63]">
                    Material &amp; Reuse Priorities
                  </span>
                  <span className="text-xs text-[#5C6B63] tabular-nums">
                    {priorities.length} selected
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRIORITY_OPTIONS.map((category) => {
                    const selected = priorities.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => togglePriority(category)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? "bg-[#1B4332] text-white border-[#1B4332]"
                            : "bg-white text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/50 hover:text-[#1C2420]"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 text-[#D8F3DC]" />}
                        <span>{category}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notifications Toggle */}
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E5E8E2] bg-white p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8F3DC] text-[#1B4332]">
                    <Bell className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1C2420]">
                      Neighbor Claim &amp; Pickup Alerts
                    </p>
                    <p className="text-xs text-[#5C6B63]">
                      Show instant notifications when neighbors claim your
                      listings or request items nearby.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notificationsEnabled}
                  aria-label="Toggle pickup and match notifications"
                  onClick={() => setNotificationsEnabled((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    notificationsEnabled ? "bg-[#1B4332]" : "bg-[#E5E8E2]"
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      notificationsEnabled ? "translate-x-5.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <Button type="submit" variant="primary" size="md">
                  <Save className="h-4 w-4" />
                  Save Preferences
                </Button>
              </div>
            </form>
          </Card>

          {/* Right Column: Expo Demo & Prototype Controls + Quick Links */}
          <div className="lg:col-span-5 space-y-5">
            <Card
              padding="lg"
              className="border-[#1B4332]/25 bg-gradient-to-b from-white to-[#F7F7F2]"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <div>
                  <Badge variant="amber" className="mb-1">
                    Expo Prototype Controls
                  </Badge>
                  <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                    Reset &amp; Demo State Inspector
                  </h2>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#5C6B63] leading-relaxed mb-4">
                Running live judge demos back-to-back? Resetting restores the
                pristine initial state (Aarav Mehta, 220 initial Karma, and clean
                demo milestones) in{" "}
                <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E5E8E2]">
                  localStorage
                </code>
                .
              </p>

              <div className="grid grid-cols-3 gap-2 mb-5">
                <div className="rounded-xl bg-white border border-[#E5E8E2] p-2.5 text-center">
                  <p className="text-base font-extrabold text-[#1C2420] tabular-nums">
                    {state.scans.length}
                  </p>
                  <p className="text-[11px] text-[#5C6B63]">Scans</p>
                </div>
                <div className="rounded-xl bg-white border border-[#E5E8E2] p-2.5 text-center">
                  <p className="text-base font-extrabold text-[#1C2420] tabular-nums">
                    {state.listings.length}
                  </p>
                  <p className="text-[11px] text-[#5C6B63]">Listings</p>
                </div>
                <div className="rounded-xl bg-white border border-[#E5E8E2] p-2.5 text-center">
                  <p className="text-base font-extrabold text-[#1C2420] tabular-nums">
                    {state.karmaTransactions.length}
                  </p>
                  <p className="text-[11px] text-[#5C6B63]">Karma Logs</p>
                </div>
              </div>

              <Button
                variant="danger"
                size="lg"
                fullWidth
                onClick={handleReset}
              >
                <RotateCcw className="h-4 w-4" />
                Reset Demo Data
              </Button>
            </Card>

            {/* Transparent Prototype vs Production Disclaimer */}
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4.5 w-4.5 text-amber-600 shrink-0" />
                <h3 className="text-sm font-bold text-[#1C2420]">
                  Simulated vs. Planned Production Architecture
                </h3>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3 space-y-1.5">
                  <p className="font-bold text-[#1B4332] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#40916C]" />
                    Simulated in This Interactive Prototype
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#5C6B63]">
                    <li>
                      Client-side AI Snap &amp; Sort classifier with curated
                      demo items &amp; filename heuristics.
                    </li>
                    <li>
                      Browser <code className="font-mono">localStorage</code>{" "}
                      persistence, one-click simulated neighbor claim, and
                      instant demo voucher codes.
                    </li>
                    <li>
                      Blended historical baseline for multi-week charts and
                      ward-level leaderboard snapshot.
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl bg-[#D8F3DC]/35 border border-[#40916C]/30 p-3 space-y-1.5">
                  <p className="font-bold text-[#1B4332] flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-[#1B4332]" />
                    Planned Production Capabilities
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#5C6B63]">
                    <li>
                      Cloud Vision multimodal inference mapped to municipal
                      ward-specific MRF bin rules.
                    </li>
                    <li>
                      Real-time neighborhood messaging, geo-fenced pickup QR
                      handshakes, and verified NGO accounts.
                    </li>
                    <li>
                      POS-integrated campus &amp; local business voucher APIs
                      with server-side Karma ledger auditing.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5E8E2] flex flex-col sm:flex-row gap-2">
                <LinkButton
                  href="/onboarding"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Re-run Onboarding
                </LinkButton>
                <LinkButton
                  href="/auth"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch / Sign Out
                </LinkButton>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
