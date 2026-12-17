import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
} from "@/lib/server/auth";
import { mutateDb } from "@/lib/server/db";
import { KarmaTransaction } from "@/types/ecoloop";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: requestId } = await context.params;
  const sessionToken = await getSessionTokenFromCookies();
  const body = (await request.json()) as { listingId: string };

  const out = await mutateDb((db) => {
    const req = db.inNeedRequests.find((r) => r.id === requestId);
    const listing = db.listings.find((l) => l.id === body.listingId);
    if (!req || !listing) {
      return {
        db,
        result: { status: 404 as const, error: "Request or listing not found." },
      };
    }
    if (req.pledgedListingIds.includes(body.listingId)) {
      return {
        db,
        result: {
          status: 200 as const,
          pledged: false,
          state: buildClientStatePayload(db, sessionToken),
        },
      };
    }

    const actionKey = `inneed-${requestId}-${body.listingId}`;
    const alreadyAwarded = db.karmaTransactions.some(
      (t) => t.actionKey === actionKey
    );

    let nextTransactions = db.karmaTransactions;
    if (!alreadyAwarded) {
      const tx: KarmaTransaction = {
        id: `kt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionKey,
        type: "In-Need Fulfillment",
        title: `Matched "${listing.title}" to ${req.orgName}`,
        points: 35,
        co2SavedKg: 1.1,
        weightDivertedKg: 0.5,
        timestamp: new Date().toISOString(),
      };
      nextTransactions = [tx, ...db.karmaTransactions];
    }

    const nextDb = {
      ...db,
      inNeedRequests: db.inNeedRequests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              quantityFulfilled: Math.min(
                r.quantityNeeded,
                r.quantityFulfilled + 1
              ),
              pledgedListingIds: [...r.pledgedListingIds, body.listingId],
            }
          : r
      ),
      karmaTransactions: nextTransactions,
    };

    return {
      db: nextDb,
      result: {
        status: 200 as const,
        pledged: true,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  if (out.status !== 200) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json(out);
}
