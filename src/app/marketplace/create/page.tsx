"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ImagePlus,
  MapPin,
  Package,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ListingCard } from "@/components/marketplace/ListingCard";
import {
  CONDITION_PRESETS,
  LISTING_CATEGORIES,
  PICKUP_SLOT_PRESETS,
  SAMPLE_LISTING_PHOTOS,
} from "@/components/marketplace/constants";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { ListingCategory, MarketplaceListing } from "@/types/ecoloop";

const KARMA_OPTIONS = [25, 35, 45, 60] as const;

export default function CreateListingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const appliedScanIdRef = useRef<string | null>(null);

  const {
    state,
    draftScan,
    clearDraftScan,
    createListing,
    showToast,
  } = useEcoLoop();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ListingCategory>("Packaging & Boxes");
  const [condition, setCondition] = useState<string>(CONDITION_PRESETS[0]);
  const [quantity, setQuantity] = useState("1 item");
  const [imageUrl, setImageUrl] = useState(SAMPLE_LISTING_PHOTOS[0].imageUrl);
  const [description, setDescription] = useState("");
  const [pickupLandmark, setPickupLandmark] = useState(
    `${state.user.neighborhood.split(",")[0]} Main Gate / Lobby`
  );
  const [pickupWindow, setPickupWindow] = useState<string>(
    PICKUP_SLOT_PRESETS[0]
  );
  const [ecoKarmaValue, setEcoKarmaValue] = useState<number>(45);
  const [tagsInput, setTagsInput] = useState("Neighbor Reuse, Clean");
  const [formError, setFormError] = useState<string | null>(null);

  // Sync draftScan fields when navigated from Scan-to-Share (including after hydration)
  useEffect(() => {
    if (!draftScan) return;
    if (appliedScanIdRef.current === draftScan.id) return;

    appliedScanIdRef.current = draftScan.id;
    setTitle(draftScan.suggestedTitle);
    setCategory(draftScan.suggestedCategory);
    setCondition(draftScan.suggestedCondition);
    setImageUrl(draftScan.imageUrl);

    const primaryIdea =
      draftScan.reuseIdeas[0] ?? "Great for direct neighborhood reuse";
    setDescription(
      `Material: ${draftScan.material}. Ideal for: ${primaryIdea}.`
    );
    setEcoKarmaValue(draftScan.suggestedKarma);
    setTagsInput(`${draftScan.category}, Scan-to-Share, Verified Clean`);
  }, [draftScan]);

  const handleResetToScratch = () => {
    clearDraftScan();
    appliedScanIdRef.current = null;
    setTitle("");
    setCategory("Packaging & Boxes");
    setCondition(CONDITION_PRESETS[0]);
    setQuantity("1 item");
    setImageUrl(SAMPLE_LISTING_PHOTOS[0].imageUrl);
    setDescription("");
    setEcoKarmaValue(40);
    setTagsInput("Neighbor Reuse, Clean");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
        showToast("Photo attached to listing preview!");
      }
    };
    reader.readAsDataURL(file);
  };

  const parsedTags = useMemo(
    () =>
      tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5),
    [tagsInput]
  );

  const previewListing: MarketplaceListing = useMemo(
    () => ({
      id: "preview-listing",
      title: title.trim() || "Sturdy Medium Cardboard Delivery Box (Clean)",
      description:
        description.trim() ||
        "Clean household item ready for direct neighborhood reuse.",
      category,
      condition: condition.trim() || "Like New",
      quantity: quantity.trim() || "1 item",
      imageUrl,
      ownerId: state.user.id,
      ownerName: state.user.name,
      ownerNeighborhood: state.user.neighborhood,
      distanceKm: 0.1,
      pickupLandmark:
        pickupLandmark.trim() || `${state.user.neighborhood} Lobby`,
      pickupWindow: pickupWindow.trim() || PICKUP_SLOT_PRESETS[0],
      status: "Available",
      ecoKarmaValue,
      createdAt: new Date().toISOString(),
      fromScanId: draftScan?.id,
      tags: parsedTags.length > 0 ? parsedTags : ["Neighbor Reuse"],
    }),
    [
      title,
      description,
      category,
      condition,
      quantity,
      imageUrl,
      state.user.id,
      state.user.name,
      state.user.neighborhood,
      pickupLandmark,
      pickupWindow,
      ecoKarmaValue,
      draftScan?.id,
      parsedTags,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a listing title before publishing.");
      return;
    }
    if (!description.trim()) {
      setFormError("Please add a brief description so neighbors know what to expect.");
      return;
    }
    if (!pickupLandmark.trim()) {
      setFormError("Please specify a convenient pickup landmark.");
      return;
    }

    setFormError(null);
    createListing({
      title: title.trim(),
      description: description.trim(),
      category,
      condition: condition.trim() || "Clean & Ready",
      quantity: quantity.trim() || "1 item",
      imageUrl,
      pickupLandmark: pickupLandmark.trim(),
      pickupWindow: pickupWindow.trim() || PICKUP_SLOT_PRESETS[0],
      ecoKarmaValue,
      fromScanId: draftScan?.id,
      tags: parsedTags.length > 0 ? parsedTags : ["Neighbor Reuse", "Verified Clean"],
    });

    router.push("/my-listings");
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6B63] hover:text-[#1B4332] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Explore Nearby
          </Link>

          <Link
            href="/scan"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#40916C] hover:text-[#1B4332] transition-colors"
          >
            <Camera className="h-3.5 w-3.5" />
            Or auto-fill via Snap & Sort
          </Link>
        </div>

        <PageHeader
          eyebrow="Scan-to-Share & Hyperlocal Listing"
          title="Share an Item for Reuse"
          subtitle="Turn clean packaging, glass jars, and spare household supplies into neighbor-ready listings in seconds."
        />

        {/* Fresh Mint Auto-filled Banner */}
        {draftScan && (
          <div className="rounded-2xl border border-[#40916C]/35 bg-[#D8F3DC] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1B4332] text-[#D8F3DC]">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1B4332]">
                  Auto-filled from Scan-to-Share
                </p>
                <p className="text-xs text-[#1B4332]/85 mt-0.5">
                  Pre-populated from your{" "}
                  <span className="font-semibold">{draftScan.itemName}</span>{" "}
                  scan ({draftScan.confidence}% AI confidence). Review pickup
                  details and publish!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetToScratch}
              className="inline-flex items-center gap-1 self-start sm:self-center rounded-xl border border-[#1B4332]/20 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#1B4332] hover:bg-white transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              Start Blank
            </button>
          </div>
        )}

        {/* Two-column layout: Form left, Live Preview right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
            <Card padding="md" className="space-y-5">
              {/* Photo Picker & Upload */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]">
                    Item Photo
                  </label>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:text-[#40916C] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload custom photo
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {SAMPLE_LISTING_PHOTOS.map((sample) => {
                    const selected = imageUrl === sample.imageUrl;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setImageUrl(sample.imageUrl);
                          if (!title.trim()) {
                            setCategory(sample.defaultCategory);
                          }
                        }}
                        title={sample.label}
                        className={`group relative aspect-square rounded-xl border p-1.5 bg-[#F7F7F2] transition-all cursor-pointer ${
                          selected
                            ? "border-[#1B4332] ring-2 ring-[#40916C]/35 bg-[#D8F3DC]/40"
                            : "border-[#E5E8E2] hover:border-[#40916C]/50"
                        }`}
                      >
                        <img
                          src={sample.imageUrl}
                          alt={sample.label}
                          className="h-full w-full object-contain"
                        />
                        {selected && (
                          <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#1B4332] text-white">
                            <CheckCircle2 className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#5C6B63]">
                  Pick a quick demo item photo above or upload your own photo from device.
                </p>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label
                  htmlFor="listing-title"
                  className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                >
                  Listing Title *
                </label>
                <input
                  id="listing-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Sturdy Medium Cardboard Delivery Box (Clean)"
                  className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/60 focus:border-[#40916C] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Category + Condition + Quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-1">
                  <label
                    htmlFor="listing-category"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Category
                  </label>
                  <select
                    id="listing-category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ListingCategory)
                    }
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  >
                    {LISTING_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="listing-condition"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Condition
                  </label>
                  <input
                    id="listing-condition"
                    type="text"
                    list="condition-presets"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    placeholder="Like New"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                  <datalist id="condition-presets">
                    {CONDITION_PRESETS.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="listing-quantity"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Quantity
                  </label>
                  <input
                    id="listing-quantity"
                    type="text"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g., 1 box, 4 jars"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label
                  htmlFor="listing-description"
                  className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                >
                  Description & Reuse Suggestions *
                </label>
                <textarea
                  id="listing-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe material, dimensions, cleanliness, and ideal reuse cases..."
                  className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2.5 text-sm text-[#1C2420] placeholder:text-[#5C6B63]/60 focus:border-[#40916C] focus:bg-white focus:outline-none resize-y"
                />
              </div>

              {/* Pickup Landmark & Window */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="listing-landmark"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#40916C]" />
                    Pickup Landmark *
                  </label>
                  <input
                    id="listing-landmark"
                    type="text"
                    value={pickupLandmark}
                    onChange={(e) => setPickupLandmark(e.target.value)}
                    placeholder="e.g., Greenwood Tower 2 Lobby"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="listing-window"
                    className="block text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    Pickup Window
                  </label>
                  <input
                    id="listing-window"
                    type="text"
                    value={pickupWindow}
                    onChange={(e) => setPickupWindow(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2.5 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick pickup window pills */}
              <div className="flex flex-wrap gap-1.5">
                {PICKUP_SLOT_PRESETS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setPickupWindow(slot)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      pickupWindow === slot
                        ? "bg-[#1B4332] text-white border-[#1B4332]"
                        : "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2] hover:border-[#40916C]/45"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>

              {/* Eco-Karma Value + Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]">
                    <Sparkles className="h-3.5 w-3.5 text-[#40916C]" />
                    Eco-Karma Reward
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {KARMA_OPTIONS.map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => setEcoKarmaValue(pts)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                          ecoKarmaValue === pts
                            ? "bg-[#D8F3DC] text-[#1B4332] border-[#40916C]"
                            : "bg-[#F7F7F2] text-[#5C6B63] border-[#E5E8E2] hover:text-[#1C2420]"
                        }`}
                      >
                        +{pts} Karma
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="listing-tags"
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[#5C6B63]"
                  >
                    <Tag className="h-3.5 w-3.5 text-[#40916C]" />
                    Reuse Tags (comma-separated)
                  </label>
                  <input
                    id="listing-tags"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="Moving, Shipping, Clean"
                    className="w-full rounded-xl border border-[#E5E8E2] bg-[#F7F7F2]/60 px-3.5 py-2 text-sm text-[#1C2420] focus:border-[#40916C] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-[#E5E8E2]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/marketplace")}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="lg">
                  <Package className="h-4 w-4" />
                  Publish to Explore Nearby
                </Button>
              </div>
            </Card>
          </form>

          {/* Right Column: Live Listing Card Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#5C6B63]">
                Live Neighbor Card Preview
              </p>
              <Badge variant="mint">
                <ImagePlus className="h-3 w-3" />
                Real-Time Preview
              </Badge>
            </div>

            <ListingCard listing={previewListing} isOwner isPreview />

            <Card padding="sm" className="bg-[#F7F7F2]/80 space-y-2">
              <p className="text-xs font-semibold text-[#1C2420]">
                What happens after you publish?
              </p>
              <ul className="space-y-1.5 text-xs text-[#5C6B63]">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#40916C] shrink-0" />
                  <span>
                    Neighbors within {state.user.radiusKm} km can claim it on{" "}
                    <strong className="text-[#1C2420]">Explore Nearby</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#40916C] shrink-0" />
                  <span>
                    In <strong className="text-[#1C2420]">My Listings</strong>,
                    you can click{" "}
                    <strong className="text-[#1B4332]">
                      Simulate Neighbor Claim
                    </strong>{" "}
                    to demo Maya claiming it instantly.
                  </span>
                </li>
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
