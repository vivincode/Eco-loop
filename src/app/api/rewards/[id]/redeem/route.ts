import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
} from "@/lib/server/auth";
import { mutateDb } from "@/lib/server/db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rewardId } = await context.params;
  const sessionToken = await getSessionTokenFromCookies();

  const out = await mutateDb((db) => {
    const total = db.karmaTransactions.reduce((a, t) => a + t.points, 0);
    const spent = db.rewards
      .filter((r) => r.redeemed)
      .reduce((a, r) => a + r.costKarma, 0);
    const avail = total - spent;

    const target = db.rewards.find((r) => r.id === rewardId);
    if (!target) {
      return { db, result: { status: 404 as const, error: "Reward not found." } };
    }
    if (target.redeemed || avail < target.costKarma) {
      return {
        db,
        result: {
          status: 400 as const,
          error: "Already redeemed or insufficient Eco-Karma balance.",
        },
      };
    }

    const nextDb = {
      ...db,
      rewards: db.rewards.map((r) =>
        r.id === rewardId
          ? {
              ...r,
              redeemed: true,
              redeemedCode: `ECO-${Math.random()
                .toString(36)
                .slice(2, 7)
                .toUpperCase()}`,
            }
          : r
      ),
    };

    return {
      db: nextDb,
      result: {
        status: 200 as const,
        redeemed: true,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  if (out.status !== 200) {
    return NextResponse.json({ error: out.error }, { status: out.status });
  }
  return NextResponse.json(out);
}
