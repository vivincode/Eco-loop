import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
  resolveCurrentUser,
} from "@/lib/server/auth";
import { mutateDb } from "@/lib/server/db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: listingId } = await context.params;
  const sessionToken = await getSessionTokenFromCookies();
  const body = (await request.json().catch(() => ({}))) as {
    pickupSlot?: string;
    simulateNeighbor?: boolean;
  };

  const out = await mutateDb((db) => {
    const target = db.listings.find((l) => l.id === listingId);
    if (!target) {
      return { db, result: { status: 404 as const, error: "Listing not found." } };
    }
    if (target.status !== "Available") {
      return {
        db,
        result: { status: 409 as const, error: "Listing is no longer available." },
      };
    }

    const user = resolveCurrentUser(db, sessionToken);
    const isSimulated = Boolean(body.simulateNeighbor);

    const nextDb = {
      ...db,
      listings: db.listings.map((item) =>
        item.id === listingId
          ? {
              ...item,
              status: "Claimed" as const,
              claimedById: isSimulated ? "neighbor-maya" : user.id,
              claimedByName: isSimulated
                ? "Maya Lin (0.4 km away)"
                : user.name,
              claimedAt: new Date().toISOString(),
              pickupSlot:
                body.pickupSlot ||
                (isSimulated ? "Today, 5:30 PM – 6:30 PM" : item.pickupWindow),
              pickupCode: isSimulated
                ? "7392"
                : String(Math.floor(1000 + Math.random() * 9000)),
            }
          : item
      ),
    };

    return {
      db: nextDb,
      result: {
        status: 200 as const,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  if (out.status !== 200) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json({ state: out.state });
}
