import { NextResponse } from "next/server";
import {
  buildClientStatePayload,
  getSessionTokenFromCookies,
  resolveCurrentUser,
} from "@/lib/server/auth";
import { mutateDb } from "@/lib/server/db";
import { UserProfile } from "@/types/ecoloop";

export async function PATCH(request: Request) {
  const sessionToken = await getSessionTokenFromCookies();
  const partial = (await request.json()) as Partial<UserProfile>;

  const payload = await mutateDb((db) => {
    const active = resolveCurrentUser(db, sessionToken);
    const updatedName = partial.name?.trim() || active.name;
    const initials =
      partial.avatarInitials ||
      updatedName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0].toUpperCase())
        .join("") ||
      active.avatarInitials;

    const next = {
      ...db,
      users: db.users.map((u) =>
        u.id === active.id
          ? {
              ...u,
              ...partial,
              id: active.id,
              name: updatedName,
              avatarInitials: initials,
            }
          : u
      ),
    };
    return { db: next, result: buildClientStatePayload(next, sessionToken) };
  });

  return NextResponse.json(payload);
}
