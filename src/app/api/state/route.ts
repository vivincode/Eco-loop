import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
} from "@/lib/server/auth";
import { mutateDb, readDb } from "@/lib/server/db";

export async function GET() {
  const sessionToken = await getSessionTokenFromCookies();
  const db = await readDb();
  return NextResponse.json(buildClientStatePayload(db, sessionToken));
}

export async function PATCH(request: Request) {
  const sessionToken = await getSessionTokenFromCookies();
  const body = (await request.json()) as {
    activeScanId?: string | null;
    draftListingFromScanId?: string | null;
    demoModeBannerOpen?: boolean;
  };

  const state = await mutateDb((db) => {
    const next = {
      ...db,
      activeScanId:
        body.activeScanId !== undefined ? body.activeScanId : db.activeScanId,
      draftListingFromScanId:
        body.draftListingFromScanId !== undefined
          ? body.draftListingFromScanId
          : db.draftListingFromScanId,
      demoModeBannerOpen:
        body.demoModeBannerOpen !== undefined
          ? body.demoModeBannerOpen
          : db.demoModeBannerOpen,
    };
    return {
      db: next,
      result: buildClientStatePayload(next, sessionToken),
    };
  });

  return NextResponse.json(state);
}
