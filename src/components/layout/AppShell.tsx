"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Gift,
  HandHeart,
  Home,
  Inbox,
  Leaf,
  MapPin,
  Menu,
  Package,
  PlusCircle,
  RotateCcw,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useEcoLoop } from "@/lib/ecoloopStore";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string[];
  exact?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: "Core",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: Home },
      {
        label: "Snap & Sort",
        href: "/scan",
        icon: Camera,
        matchPrefix: ["/scan"],
      },
      {
        label: "Explore Nearby",
        href: "/marketplace",
        icon: Compass,
        exact: true,
      },
      { label: "In Need Board", href: "/in-need", icon: HandHeart },
    ],
  },
  {
    heading: "My Activity",
    items: [
      {
        label: "Create Listing",
        href: "/marketplace/create",
        icon: PlusCircle,
      },
      { label: "My Listings", href: "/my-listings", icon: Package },
      {
        label: "My Claims",
        href: "/my-claims",
        icon: Inbox,
        matchPrefix: ["/my-claims", "/pickup"],
      },
    ],
  },
  {
    heading: "Impact & Karma",
    items: [
      { label: "Eco-Karma", href: "/eco-karma", icon: Sparkles },
      { label: "Environmental Impact", href: "/impact", icon: BarChart3 },
      { label: "Rewards", href: "/rewards", icon: Gift },
      { label: "Profile & Settings", href: "/profile", icon: User },
    ],
  },
];

const MOBILE_TABS: Array<{
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: string[];
  exact?: boolean;
}> = [
  { label: "Home", href: "/dashboard", icon: Home },
  { label: "Scan", href: "/scan", icon: Camera, matchPrefix: ["/scan"] },
  {
    label: "Nearby",
    href: "/marketplace",
    icon: Compass,
    exact: true,
  },
  { label: "In Need", href: "/in-need", icon: HandHeart },
  { label: "Karma", href: "/eco-karma", icon: Sparkles },
];

function isRouteActive(
  pathname: string,
  item: { href: string; matchPrefix?: string[]; exact?: boolean }
): boolean {
  if (item.exact) {
    if (pathname === item.href) return true;
    // Highlight Explore Nearby on listing detail pages (/marketplace/[id]) but NOT /marketplace/create
    if (
      item.href === "/marketplace" &&
      pathname.startsWith("/marketplace/") &&
      !pathname.startsWith("/marketplace/create")
    ) {
      return true;
    }
    return false;
  }

  if (item.matchPrefix) {
    return item.matchPrefix.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function EcoLoopBrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-white shadow-xs">
        <Leaf className="h-4.5 w-4.5 text-[#D8F3DC]" />
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#40916C]" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-base font-extrabold tracking-[-0.025em] text-[#1C2420]">
            EcoLoop
          </span>
        </div>
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#D8F3DC] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#1B4332]">
          Expo Prototype
        </span>
      </div>
    </div>
  );
}

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    state,
    availableKarma,
    demoChecklist,
    toastMessage,
    dismissToast,
    toggleDemoBanner,
    resetDemoData,
  } = useEcoLoop();

  const milestones = [
    {
      key: "scan",
      label: "1. Scan Box",
      done: demoChecklist.scannedCardboard,
      href: "/scan",
    },
    {
      key: "list",
      label: "2. List for Reuse",
      done: demoChecklist.publishedFromScan,
      href: "/scan/reuse",
    },
    {
      key: "claim",
      label: "3. Neighbor Claim",
      done: demoChecklist.neighborClaimed,
      href: "/my-listings",
    },
    {
      key: "pickup",
      label: "4. Confirm Pickup",
      done: demoChecklist.pickupConfirmed,
      href: "/my-listings",
    },
  ];

  const completedCount = milestones.filter((m) => m.done).length;
  const isBannerOpen = state.demoModeBannerOpen;

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-[#1C2420] flex flex-col md:flex-row">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:sticky md:top-0 md:h-screen bg-white border-r border-[#E5E8E2]">
        <div className="px-5 py-5 border-b border-[#E5E8E2]">
          <Link href="/dashboard" className="block focus:outline-none">
            <EcoLoopBrandMark />
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5C6B63]">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isRouteActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                        active
                          ? "bg-[#1B4332] text-white shadow-xs"
                          : "text-[#5C6B63] hover:bg-[#F7F7F2] hover:text-[#1C2420]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[#D8F3DC]" : "text-[#5C6B63]"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Neighborhood + Eco-Karma + Reset Card */}
        <div className="p-3 border-t border-[#E5E8E2] bg-[#F7F7F2]/60">
          <div className="rounded-2xl bg-white border border-[#E5E8E2] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1C2420] truncate">
                  {state.user.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#5C6B63] truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-[#40916C]" />
                  <span className="truncate">{state.user.neighborhood}</span>
                </p>
              </div>
              <Link
                href="/eco-karma"
                className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC] px-2.5 py-1 text-xs font-bold text-[#1B4332] tabular-nums shrink-0 hover:bg-[#C6ECCB] transition-colors"
                title="Available Eco-Karma"
              >
                <Sparkles className="h-3 w-3" />
                {availableKarma}
              </Link>
            </div>

            <button
              type="button"
              onClick={resetDemoData}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2] px-3 py-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] hover:border-[#40916C]/40 hover:bg-[#D8F3DC]/40 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Header */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E8E2]">
          <div className="flex items-center justify-between px-4 py-3 gap-2">
            <Link href="/dashboard" className="min-w-0">
              <EcoLoopBrandMark />
            </Link>

            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                href="/my-listings"
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  isRouteActive(pathname, { href: "/my-listings" })
                    ? "bg-[#1B4332] text-white border-[#1B4332]"
                    : "bg-[#F7F7F2] text-[#1C2420] border-[#E5E8E2]"
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                <span>Listings</span>
              </Link>

              <Link
                href="/profile"
                aria-label="Profile & Settings"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors ${
                  isRouteActive(pathname, { href: "/profile" })
                    ? "bg-[#1B4332] text-white border-[#1B4332]"
                    : "bg-[#F7F7F2] text-[#1C2420] border-[#E5E8E2]"
                }`}
              >
                <User className="h-4 w-4" />
              </Link>

              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E5E8E2] bg-white text-[#1C2420] cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Slide-Down Drawer */}
          {mobileMenuOpen && (
            <div className="border-t border-[#E5E8E2] bg-white px-4 py-4 space-y-4 max-h-[75vh] overflow-y-auto shadow-lg">
              <div className="flex items-center justify-between rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1C2420] truncate">
                    {state.user.name}
                  </p>
                  <p className="text-[11px] text-[#5C6B63] truncate">
                    {state.user.neighborhood}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC] px-2.5 py-0.5 text-xs font-bold text-[#1B4332] tabular-nums">
                  <Sparkles className="h-3 w-3" />
                  {availableKarma} Karma
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
                  const active = isRouteActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[#1B4332] text-white border-[#1B4332]"
                          : "bg-white text-[#1C2420] border-[#E5E8E2] hover:bg-[#F7F7F2]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setMobileMenuOpen(false);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2] px-3 py-2 text-xs font-semibold text-[#5C6B63] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </button>
            </div>
          )}
        </header>

        {/* Top Collapsible Expo Demo Progress Bar */}
        <div className="border-b border-[#E5E8E2] bg-white/85 backdrop-blur-xs">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC] px-2.5 py-0.5 text-[11px] font-bold text-[#1B4332]">
                  <Award className="h-3 w-3" />
                  Expo Demo Flow
                </span>
                <span className="text-xs font-semibold text-[#1C2420] tabular-nums">
                  {completedCount}/4 milestones
                </span>
                {!isBannerOpen && (
                  <span className="hidden sm:inline text-xs text-[#5C6B63] truncate">
                    Scan → List → Neighbor Claim → Confirm Pickup
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/scan"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1B4332] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#143326] transition-colors"
                >
                  <Camera className="h-3 w-3" />
                  <span>Jump to Scan</span>
                </Link>
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E8E2] bg-white px-2.5 py-1 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] hover:border-[#40916C]/45 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden sm:inline">Reset Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleDemoBanner()}
                  aria-expanded={isBannerOpen}
                  aria-label={
                    isBannerOpen
                      ? "Collapse demo progress bar"
                      : "Expand demo progress bar"
                  }
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E8E2] bg-[#F7F7F2] text-[#5C6B63] hover:text-[#1C2420] transition-colors cursor-pointer"
                >
                  {isBannerOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {isBannerOpen && (
              <div className="mt-2.5 grid grid-cols-2 lg:grid-cols-4 gap-2">
                {milestones.map((step) => (
                  <Link
                    key={step.key}
                    href={step.href}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      step.done
                        ? "bg-[#D8F3DC]/65 border-[#40916C]/35 text-[#1B4332]"
                        : "bg-[#F7F7F2] border-[#E5E8E2] text-[#5C6B63] hover:border-[#40916C]/40 hover:text-[#1C2420]"
                    }`}
                  >
                    <span
                      className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full ${
                        step.done
                          ? "bg-[#1B4332] text-white"
                          : "border border-[#5C6B63]/40 bg-white text-transparent"
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                    <span className="truncate">{step.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Page Container */}
        <main className="flex-1 pb-24 md:pb-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {children}
          </div>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (5 core tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5E8E2] px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_TABS.map((tab) => {
            const active = isRouteActive(pathname, tab);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-[#D8F3DC]/75 text-[#1B4332]"
                    : "text-[#5C6B63] hover:text-[#1C2420]"
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 ${
                    active ? "text-[#1B4332]" : "text-[#5C6B63]"
                  }`}
                />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Toast Notification Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-96 z-50"
        >
          <div className="flex items-start gap-3 rounded-2xl bg-[#1B4332] text-white px-4 py-3.5 shadow-[0_14px_32px_-8px_rgba(27,67,50,0.45)] border border-[#40916C]/40">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D8F3DC] mt-0.5" />
            <p className="flex-1 text-sm font-medium leading-snug">
              {toastMessage}
            </p>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-[#D8F3DC] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
