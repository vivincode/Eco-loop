import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  buildClientStatePayload,
} from "@/lib/server/auth";
import { resetServerDb } from "@/lib/server/db";

export async function POST() {
  const db = await resetServerDb();
  const res = NextResponse.json({
    ok: true,
    state: buildClientStatePayload(db, null),
  });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
