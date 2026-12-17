import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
} from "@/lib/server/auth";
import { mutateDb, readDb } from "@/lib/server/db";
import { InNeedOrgType, InNeedRequest, ListingCategory } from "@/types/ecoloop";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ inNeedRequests: db.inNeedRequests });
}

export async function POST(request: Request) {
  const sessionToken = await getSessionTokenFromCookies();
  const body = (await request.json()) as {
    clientId?: string;
    title: string;
    orgName: string;
    orgType: InNeedOrgType;
    description: string;
    category: ListingCategory;
    quantityNeeded: number;
    urgency: "Urgent" | "This Week" | "Ongoing";
    neighborhood: string;
  };

  if (!body.title?.trim() || !body.orgName?.trim()) {
    return NextResponse.json(
      { error: "Title and organization name are required." },
      { status: 400 }
    );
  }

  const out = await mutateDb((db) => {
    const req: InNeedRequest = {
      id: body.clientId || `need-${Date.now().toString(36)}`,
      title: body.title.trim(),
      orgName: body.orgName.trim(),
      orgType: body.orgType || "NGO",
      description: body.description?.trim() || "Community reuse request.",
      category: body.category || "Packaging & Boxes",
      quantityNeeded: Math.max(1, Number(body.quantityNeeded) || 5),
      quantityFulfilled: 0,
      distanceKm: 0.2,
      urgency: body.urgency || "This Week",
      neighborhood: body.neighborhood?.trim() || "Sector 4",
      createdAt: new Date().toISOString(),
      keywords: body.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2),
      pledgedListingIds: [],
    };

    const nextDb = {
      ...db,
      inNeedRequests: [req, ...db.inNeedRequests],
    };

    return {
      db: nextDb,
      result: {
        request: req,
        state: buildClientStatePayload(nextDb, sessionToken),
      },
    };
  });

  return NextResponse.json(out, { status: 201 });
}
