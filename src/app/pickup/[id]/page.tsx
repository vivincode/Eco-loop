"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  Leaf,
  MapPin,
  MessageSquare,
  Package,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListingStatusBadge,
  PageHeader,
} from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";

interface CoordinationNote {
  id: string;
  sender: string;
  isSelf: boolean;
  text: string;
  timeLabel: string;
}

const QUICK_REPLIES = [
  "On my way now — 5 mins out!",
  "Left cleanly by the pickup landmark.",
  "Thank you for keeping this in the loop!",
] as const;

export default function PickupCoordinationPage() {
  const params = useParams<{ id: string }>();
  const listingId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const { state, confirmPickup, simulateNeighborClaim, claimListing } =
    useEcoLoop();

  const listing = useMemo(
    () => state.listings.find((item) => item.id === listingId),
    [state.listings, listingId]
  );

  const [customNotes, setCustomNotes] = useState<CoordinationNote[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [codeInput, setCodeInput] = useState("");

  if (!listing) {
    return (
      <AppShell>
        <div className="py-8">
          <EmptyState
            icon={<Package className="h-6 w-6" />}
            title="Pickup record not found"
            description="This listing may have been cleared when demo data was reset."
            action={
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link href="/my-listings">
                  <Button variant="primary">Go to My Listings</Button>
                </Link>
                <Link href="/marketplace">
                  <Button variant="outline">Explore Nearby</Button>
                </Link>
              </div>
            }
          />
        </div>
      </AppShell>
    );
  }

  const isOwner = listing.ownerId === state.user.id;
  const isClaimedOrDone =
    listing.status === "Claimed" || listing.status === "Picked Up";
  const isPickedUp = listing.status === "Picked Up";
  const pickupCode = listing.pickupCode || "7392";
  const activeSlot = listing.pickupSlot || listing.pickupWindow;

  const timelineSteps = [
    {
      key: "listed",
      label: "Listed",
      detail: "Published to Explore Nearby",
      done: true,
    },
    {
      key: "claimed",
      label: "Claimed",
      detail: listing.claimedByName
        ? `Reserved by ${listing.claimedByName}`
        : "Awaiting neighbor claim",
      done: isClaimedOrDone,
    },
    {
      key: "window",
      label: "Pickup Window Set",
      detail: activeSlot,
      done: isClaimedOrDone && Boolean(activeSlot),
    },
    {
      key: "confirmed",
      label: "Confirmed & Karma Awarded",
      detail: isPickedUp
        ? `+${listing.ecoKarmaValue} Karma credited`
        : "Verify handoff to complete",
      done: isPickedUp,
    },
  ];

  const baseSeedNotes: CoordinationNote[] = [
    {
      id: "seed-1",
      sender: listing.ownerName,
      isSelf: isOwner,
      text: `Item is clean and ready at ${listing.pickupLandmark} for ${activeSlot}.`,
      timeLabel: "Listed",
    },
    ...(isClaimedOrDone
      ? [
          {
            id: "seed-2",
            sender: listing.claimedByName || "Neighbor",
            isSelf: listing.claimedById === state.user.id,
            text: `Confirmed! I'll arrive during ${activeSlot} and share code ${pickupCode}.`,
            timeLabel: "Claimed",
          },
        ]
      : []),
    ...(isPickedUp
      ? [
          {
            id: "seed-3",
            sender: "EcoLoop System",
            isSelf: false,
            text: `Handoff verified! +${listing.ecoKarmaValue} Eco-Karma & 1.45 kg CO2e saved added to your ledger.`,
            timeLabel: "Confirmed",
          },
        ]
      : []),
  ];

  const allNotes = [...baseSeedNotes, ...customNotes];

  const appendNote = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setCustomNotes((prev) => [
      ...prev,
      {
        id: `note-${Date.now()}`,
        sender: state.user.name,
        isSelf: true,
        text: trimmed,
        timeLabel: "Just now",
      },
    ]);
    setNoteInput("");
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    appendNote(noteInput);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={isOwner ? "/my-listings" : "/my-claims"}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isOwner ? "Back to My Listings" : "Back to My Claims"}
          </Link>

          <Link
            href={`/marketplace/${listing.id}`}
            className="text-xs font-semibold text-[#40916C] hover:text-[#1B4332] transition-colors"
          >
            View full item details →
          </Link>
        </div>

        <PageHeader
          eyebrow="Handoff & Verification"
          title="Pickup Coordination"
          subtitle="Verify the 4-digit handoff code, message your neighbor, and confirm pickup to unlock Eco-Karma."
          actions={<ListingStatusBadge status={listing.status} />}
        />

        {/* 4-Step Handoff Timeline */}
        <Card padding="md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {timelineSteps.map((step, index) => (
              <div
                key={step.key}
                className={`relative rounded-xl border p-3.5 transition-colors ${
                  step.done
                    ? "border-[#40916C]/40 bg-[#D8F3DC]/45"
                    : "border-[#E5E8E2] bg-[#F7F7F2]/70"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      step.done
                        ? "bg-[#1B4332] text-white"
                        : "bg-white border border-[#E5E8E2] text-[#5C6B63]"
                    }`}
                  >
                    {step.done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                  </span>
                  <p
                    className={`text-xs font-bold ${
                      step.done ? "text-[#1B4332]" : "text-[#5C6B63]"
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
                <p className="mt-2 text-xs text-[#5C6B63] line-clamp-2 pl-8">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </Card>

        {/* Celebratory Banner once Picked Up */}
        {isPickedUp && (
          <div className="rounded-2xl bg-[#1B4332] text-white border border-[#40916C]/40 p-5 sm:p-6 shadow-[0_14px_34px_-12px_rgba(27,67,50,0.45)]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D8F3DC] text-[#1B4332]">
                  <Award className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D8F3DC]/20 border border-[#D8F3DC]/30 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#D8F3DC]">
                      <CheckCircle2 className="h-3 w-3" />
                      Circular Loop Completed
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
                    Pickup Confirmed &amp; +{listing.ecoKarmaValue} Eco-Karma Awarded!
                  </h2>
                  <p className="text-xs sm:text-sm text-[#D8F3DC]/90 max-w-2xl">
                    You diverted 0.65 kg of reusable material from landfill and
                    avoided 1.45 kg CO2e emissions. Explore your updated ledger
                    and impact metrics below.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link href="/eco-karma">
                  <Button variant="secondary" size="md">
                    <Sparkles className="h-4 w-4" />
                    View Eco-Karma
                  </Button>
                </Link>
                <Link href="/impact">
                  <Button
                    variant="outline"
                    size="md"
                    className="!bg-white !text-[#1B4332] border-transparent hover:!bg-[#D8F3DC]"
                  >
                    <BarChart3 className="h-4 w-4" />
                    View Impact
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Two-column Coordination Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Item Summary + Landmark + Simulated Neighbor Notes */}
          <div className="lg:col-span-7 space-y-5">
            {/* Item Summary */}
            <Card padding="md" className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="h-24 w-24 shrink-0 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-2.5 flex items-center justify-center">
                  <img
                    src={listing.imageUrl}
                    alt={listing.title}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">{listing.category}</Badge>
                    <Badge variant="mint">{listing.condition}</Badge>
                  </div>
                  <h2 className="text-lg font-bold text-[#1C2420]">
                    {listing.title}
                  </h2>
                  <p className="text-xs text-[#5C6B63]">
                    Shared by{" "}
                    <strong className="text-[#1C2420]">
                      {listing.ownerName}
                    </strong>{" "}
                    •{" "}
                    {listing.claimedByName
                      ? `Claimed by ${listing.claimedByName}`
                      : "Unclaimed"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#5C6B63]">
                      Pickup Landmark
                    </p>
                    <p className="font-bold text-[#1C2420] mt-0.5">
                      {listing.pickupLandmark}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-[#40916C] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#5C6B63]">
                      Scheduled Window
                    </p>
                    <p className="font-bold text-[#1C2420] mt-0.5">
                      {activeSlot}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            {/* Simulated Neighbor Chat / Note Log */}
            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#40916C]" />
                  <h3 className="text-sm font-bold text-[#1C2420]">
                    Neighbor Handoff Notes
                  </h3>
                </div>
                <Badge variant="neutral">Simulated Chat</Badge>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {allNotes.map((note) => (
                  <div
                    key={note.id}
                    className={`rounded-xl px-3.5 py-2.5 text-xs ${
                      note.isSelf
                        ? "bg-[#D8F3DC]/65 border border-[#40916C]/30 ml-6"
                        : "bg-[#F7F7F2] border border-[#E5E8E2] mr-6"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-[#1C2420]">
                        {note.sender}
                      </span>
                      <span className="text-[11px] text-[#5C6B63]">
                        {note.timeLabel}
                      </span>
                    </div>
                    <p className="text-[#1C2420] leading-relaxed">{note.text}</p>
                  </div>
                ))}
              </div>

              {/* Quick Reply Chips */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => appendNote(reply)}
                    className="rounded-full border border-[#E5E8E2] bg-[#F7F7F2] px-2.5 py-1 text-[11px] font-semibold text-[#5C6B63] hover:border-[#40916C]/50 hover:text-[#1B4332] transition-colors cursor-pointer"
                  >
                    + {reply}
                  </button>
                ))}
              </div>

              <form onSubmit={handleNoteSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Write a quick handoff note (e.g., At Tower 2 gate)..."
                  className="flex-1 rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-xs sm:text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                />
                <Button type="submit" variant="secondary" size="md">
                  <Send className="h-3.5 w-3.5" />
                  Send
                </Button>
              </form>
            </Card>
          </div>

          {/* Right Column: 4-Digit Verification Code & Confirm Button */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-6">
            <Card padding="md" className="space-y-5">
              {/* 4-Digit Verification Code */}
              <div className="rounded-2xl border border-[#40916C]/30 bg-[#D8F3DC]/45 p-5 text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#1B4332]">
                  <KeyRound className="h-3.5 w-3.5" />
                  4-Digit Handoff Code
                </div>
                <p className="font-mono text-4xl font-extrabold tracking-[0.25em] text-[#1B4332] tabular-nums pl-2">
                  {pickupCode}
                </p>
                <p className="text-xs text-[#1B4332]/85">
                  Share or verify this code at handoff to close the circular
                  loop safely.
                </p>
              </div>

              {/* Impact Preview */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Karma Reward
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-[#1B4332] tabular-nums">
                    +{listing.ecoKarmaValue} pts
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F7F2] border border-[#E5E8E2] p-3 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C6B63]">
                    CO2 Avoided
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-[#40916C] tabular-nums">
                    1.45 kg
                  </p>
                </div>
              </div>

              {/* Action Controls */}
              {listing.status === "Available" ? (
                <div className="space-y-3 pt-1">
                  <p className="text-xs text-[#5C6B63] text-center">
                    This item hasn&apos;t been claimed yet. Claim it or simulate
                    a neighbor claim first to proceed with pickup.
                  </p>
                  {isOwner ? (
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      onClick={() => simulateNeighborClaim(listing.id)}
                    >
                      <UserCheck className="h-4 w-4" />
                      Simulate Neighbor Claim
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      onClick={() => claimListing(listing.id)}
                    >
                      Claim Item Now
                    </Button>
                  )}
                </div>
              ) : !isPickedUp ? (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="verify-code"
                      className="block text-xs font-semibold text-[#5C6B63]"
                    >
                      Optional: Enter neighbor&apos;s 4-digit code to verify
                    </label>
                    <input
                      id="verify-code"
                      type="text"
                      maxLength={4}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder={`Enter ${pickupCode} (optional for demo)`}
                      className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/70 px-3.5 py-2 text-center font-mono text-sm font-bold tracking-[0.2em] text-[#1C2420] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:border-[#40916C] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => confirmPickup(listing.id)}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Confirm Pickup &amp; Award Eco-Karma
                  </Button>
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <div className="rounded-xl bg-[#D8F3DC]/60 border border-[#40916C]/30 p-3 flex items-center justify-center gap-2 text-xs font-bold text-[#1B4332]">
                    <Leaf className="h-4 w-4" />
                    Pickup Verified &amp; Eco-Karma Credited
                  </div>
                  <Link href="/eco-karma" className="block">
                    <Button variant="primary" size="md" fullWidth>
                      <Sparkles className="h-4 w-4" />
                      View Eco-Karma Ledger
                    </Button>
                  </Link>
                  <Link href="/impact" className="block">
                    <Button variant="outline" size="md" fullWidth>
                      <BarChart3 className="h-4 w-4" />
                      View Environmental Impact
                    </Button>
                  </Link>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
