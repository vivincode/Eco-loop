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
  const { id: scanId } = await context.params;
  const sessionToken = await getSessionTokenFromCookies();

  const out = await mutateDb((db) => {
    const scan = db.scans.find((s) => s.id === scanId);
    if (!scan) {
      return { db, result: { notFound: true as const } };
    }

    const actionKey = `sort-${scanId}`;
    const alreadyRewarded = db.karmaTransactions.some(
      (t) => t.actionKey === actionKey
    );

    let nextTransactions = db.karmaTransactions;
    if (!alreadyRewarded) {
      const tx: KarmaTransaction = {
        id: `kt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionKey,
        type: "Segregation",
        title: `Sorted ${scan.itemName} (${scan.category})`,
        points: 15,
        co2SavedKg: Number((scan.co2SavedKg * 0.4).toFixed(2)),
        weightDivertedKg: scan.weightKg,
        timestamp: new Date().toISOString(),
      };
      nextTransactions = [tx, ...db.karmaTransactions];
    }

    const nextDb = {
      ...db,
      scans: db.scans.map((s) =>
        s.id === scanId ? { ...s, sortLogged: true } : s
      ),
      karmaTransactions: nextTransactions,
    };

    return {
      db: nextDb,
      result: {
        notFound: false as const,
        awarded: !alreadyRewarded,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  if (out.notFound) {
    return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  }
  return NextResponse.json({ awarded: out.awarded, state: out.state });
}
