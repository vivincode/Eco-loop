import { NextResponse } from "next/server";
import { readDb } from "@/lib/server/db";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({
    ok: true,
    service: "ecoloop-api",
    storage: "persistent-local-json-db",
    aiEngine:
      process.env.GEMINI_API_KEY || process.env.VISION_AI_API_KEY
        ? "gemini-vision+fallback"
        : "server-demo-classifier",
    counts: {
      users: db.users.length,
      scans: db.scans.length,
      listings: db.listings.length,
      inNeedRequests: db.inNeedRequests.length,
      karmaTransactions: db.karmaTransactions.length,
    },
  });
}
