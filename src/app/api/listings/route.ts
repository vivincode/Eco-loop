import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
  resolveCurrentUser,
} from "@/lib/server/auth";
import { mutateDb, readDb } from "@/lib/server/db";
import { ListingCategory, MarketplaceListing } from "@/types/ecoloop";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const radiusParam = searchParams.get("radiusKm");
  const radiusKm = radiusParam ? Number(radiusParam) : null;

  const db = await readDb();
  const filtered = db.listings.filter((item) => {
    if (category && category !== "All" && item.category !== category) {
      return false;
    }
    if (status && status !== "All" && item.status !== status) {
      return false;
    }
    if (radiusKm && !Number.isNaN(radiusKm) && item.distanceKm > radiusKm) {
      return false;
    }
    if (q) {
      const hay = `${item.title} ${item.description} ${item.ownerNeighborhood} ${item.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({ listings: filtered });
}

export async function POST(request: Request) {
  const sessionToken = await getSessionTokenFromCookies();
  const body = (await request.json()) as {
    clientId?: string;
    title: string;
    description: string;
    category: ListingCategory;
    condition: string;
    quantity: string;
    imageUrl: string;
    pickupLandmark: string;
    pickupWindow: string;
    ecoKarmaValue: number;
    fromScanId?: string;
    tags?: string[];
  };

  if (!body.title?.trim()) {
    return NextResponse.json(
      { error: "Listing title is required." },
      { status: 400 }
    );
  }

  const out = await mutateDb((db) => {
    const user = resolveCurrentUser(db, sessionToken);
    const newListing: MarketplaceListing = {
      id: body.clientId || `listing-${Date.now().toString(36)}`,
      title: body.title.trim(),
      description: body.description?.trim() || "Clean reusable household item.",
      category: body.category || "Packaging & Boxes",
      condition: body.condition || "Like New",
      quantity: body.quantity || "1 item",
      imageUrl: body.imageUrl || "/demo-items/cardboard-box.svg",
      ownerId: user.id,
      ownerName: user.name,
      ownerNeighborhood: user.neighborhood,
      distanceKm: 0.1,
      pickupLandmark: body.pickupLandmark || "Building Lobby",
      pickupWindow: body.pickupWindow || "Today, 5:00 PM – 7:00 PM",
      status: "Available",
      ecoKarmaValue: Math.max(10, Math.min(100, Number(body.ecoKarmaValue) || 40)),
      createdAt: new Date().toISOString(),
      fromScanId: body.fromScanId,
      tags: body.tags ?? ["Neighbor Reuse", "Verified Clean"],
    };

    const nextDb = {
      ...db,
      listings: [newListing, ...db.listings],
      draftListingFromScanId: null,
      scans: body.fromScanId
        ? db.scans.map((s) =>
            s.id === body.fromScanId ? { ...s, listedForReuse: true } : s
          )
        : db.scans,
    };

    return {
      db: nextDb,
      result: {
        listing: newListing,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  return NextResponse.json(out, { status: 201 });
}
