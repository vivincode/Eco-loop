import crypto from "node:crypto";
import { cookies } from "next/headers";
import { INITIAL_USER } from "@/data/mockData";
import { ServerDatabase, StoredUser, sanitizeUser } from "@/lib/server/db";
import { UserProfile } from "@/types/ecoloop";

export const SESSION_COOKIE_NAME = "ecoloop_session";

export function hashPassword(password: string, salt?: string): string {
  const useSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, useSalt, 64).toString("hex");
  return `${useSalt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, original] = storedHash.split(":");
  if (!salt || !original) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(original, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function createSessionToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export function resolveCurrentUser(
  db: ServerDatabase,
  sessionToken: string | null
): StoredUser {
  if (sessionToken && db.sessions[sessionToken]) {
    const userId = db.sessions[sessionToken];
    const found = db.users.find((u) => u.id === userId);
    if (found) return found;
  }
  return db.users.find((u) => u.id === INITIAL_USER.id) ?? db.users[0];
}

export function buildClientStatePayload(
  db: ServerDatabase,
  sessionToken: string | null
): {
  user: UserProfile;
  scans: ServerDatabase["scans"];
  activeScanId: string | null;
  listings: ServerDatabase["listings"];
  inNeedRequests: ServerDatabase["inNeedRequests"];
  karmaTransactions: ServerDatabase["karmaTransactions"];
  rewards: ServerDatabase["rewards"];
  draftListingFromScanId: string | null;
  demoModeBannerOpen: boolean;
} {
  const user = sanitizeUser(resolveCurrentUser(db, sessionToken));
  return {
    user,
    scans: db.scans,
    activeScanId: db.activeScanId,
    listings: db.listings,
    inNeedRequests: db.inNeedRequests,
    karmaTransactions: db.karmaTransactions,
    rewards: db.rewards,
    draftListingFromScanId: db.draftListingFromScanId,
    demoModeBannerOpen: db.demoModeBannerOpen,
  };
}
