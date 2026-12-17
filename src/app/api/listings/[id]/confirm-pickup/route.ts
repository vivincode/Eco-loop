import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
} from "@/lib/server/auth";
import { mutateDb } from "@/lib/server/db";
import { KarmaTransaction } from "@/types/ecoloop";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: listingId } = await context.params;
  const sessionToken = await getSessionTokenFromCookies();

  const out = await mutateDb((db) => {
    const target = db.listings.find((l) => l.id === listingId);
    if (!target) {
      return { db, result: { status: 404 as const, error: "Listing not found." } };
    }
    if (target.status === "Picked Up") {
      return {
        db,
        result: {
          status: 200 as const,
          awarded: false,
          awardedPoints: 0,
          state: buildClientStatePayload(db, sessionToken),
        },
      };
    }

    const actionKey = `pickup-${listingId}`;
    const alreadyAwarded = db.karmaTransactions.some(
      (t) => t.actionKey === actionKey
    );

    let nextTransactions = db.karmaTransactions;
    if (!alreadyAwarded) {
      const tx: KarmaTransaction = {
        id: `kt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionKey,
        type: "Reuse Handoff",
        title: `Completed reuse pickup: ${target.title}`,
        points: target.ecoKarmaValue,
        co2SavedKg: 1.45,
        weightDivertedKg: 0.65,
        timestamp: new Date().toISOString(),
      };
      nextTransactions = [tx, ...db.karmaTransactions];
    }

    const nextDb = {
      ...db,
      listings: db.listings.map((item) =>
        item.id === listingId
          ? {
              ...item,
              status: "Picked Up" as const,
              pickupConfirmedAt: new Date().toISOString(),
            }
          : item
      ),
      karmaTransactions: nextTransactions,
    };

    return {
      db: nextDb,
      result: {
        status: 200 as const,
        awarded: !alreadyAwarded,
        awardedPoints: alreadyAwarded ? 0 : target.ecoKarmaValue,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  if (out.status !== 200) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json(out);
}
