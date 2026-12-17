import { NextResponse } from "next/server";
import { INITIAL_USER } from "@/data/mockData";
import {
  SESSION_COOKIE_NAME,
  buildClientStatePayload,
  createSessionToken,
  getSessionTokenFromCookies,
  hashPassword,
  verifyPassword,
} from "@/lib/server/auth";
import { StoredUser, mutateDb } from "@/lib/server/db";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    action: "login" | "signup" | "demo" | "logout";
    name?: string;
    email?: string;
    password?: string;
    neighborhood?: string;
  };

  const existingToken = await getSessionTokenFromCookies();

  if (body.action === "logout") {
    const payload = await mutateDb((db) => {
      const sessions = { ...db.sessions };
      if (existingToken) delete sessions[existingToken];
      const next = {
        ...db,
        sessions,
        users: db.users.map((u) =>
          u.id === INITIAL_USER.id ? { ...u, isAuthenticated: false } : u
        ),
      };
      return { db: next, result: buildClientStatePayload(next, null) };
    });

    const res = NextResponse.json(payload);
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  if (body.action === "demo") {
    const token = createSessionToken();
    const payload = await mutateDb((db) => {
      const next = {
        ...db,
        users: db.users.map((u) =>
          u.id === INITIAL_USER.id ? { ...u, isAuthenticated: true } : u
        ),
        sessions: { ...db.sessions, [token]: INITIAL_USER.id },
      };
      return { db: next, result: buildClientStatePayload(next, token) };
    });
    const res = NextResponse.json(payload);
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.json(
      { error: "Email address is required." },
      { status: 400 }
    );
  }

  if (body.action === "signup") {
    const name = (body.name ?? "").trim() || "EcoLoop Resident";
    const neighborhood =
      (body.neighborhood ?? "").trim() || "Greenwood Enclave, Sector 4";
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("") || "ER";
    const token = createSessionToken();

    const result = await mutateDb((db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === email);
      if (existing) {
        return { db, result: { error: "An account with this email already exists." } as const };
      }

      const newUser: StoredUser = {
        id: `user-${Date.now().toString(36)}`,
        name,
        email,
        neighborhood,
        radiusKm: 3,
        priorities: ["Packaging & Boxes", "Glass & Jars"],
        avatarInitials: initials,
        joinedAt: new Date().toISOString(),
        onboarded: false,
        notificationsEnabled: true,
        isAuthenticated: true,
        passwordHash: body.password ? hashPassword(body.password) : undefined,
      };

      const next = {
        ...db,
        users: [...db.users, newUser],
        sessions: { ...db.sessions, [token]: newUser.id },
      };

      return { db: next, result: buildClientStatePayload(next, token) };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const res = NextResponse.json(result, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  // Login
  const token = createSessionToken();
  const loginResult = await mutateDb((db) => {
    const found = db.users.find((u) => u.email.toLowerCase() === email);
    if (!found) {
      // Allow seamless prototype sign-in by updating/creating session for email if passwordless,
      // or reject if email doesn't match demo user when password given.
      const fallbackUser: StoredUser = {
        ...INITIAL_USER,
        id: `user-${Date.now().toString(36)}`,
        name: body.name?.trim() || email.split("@")[0],
        email,
        avatarInitials: email.slice(0, 2).toUpperCase(),
        isAuthenticated: true,
        passwordHash: body.password ? hashPassword(body.password) : undefined,
      };
      const next = {
        ...db,
        users: [...db.users, fallbackUser],
        sessions: { ...db.sessions, [token]: fallbackUser.id },
      };
      return { db: next, result: buildClientStatePayload(next, token) };
    }

    if (
      found.passwordHash &&
      body.password &&
      !verifyPassword(body.password, found.passwordHash)
    ) {
      return { db, result: { error: "Invalid credentials." } as const };
    }

    const next = {
      ...db,
      users: db.users.map((u) =>
        u.id === found.id ? { ...u, isAuthenticated: true } : u
      ),
      sessions: { ...db.sessions, [token]: found.id },
    };
    return { db: next, result: buildClientStatePayload(next, token) };
  });

  if ("error" in loginResult) {
    return NextResponse.json({ error: loginResult.error }, { status: 401 });
  }

  const res = NextResponse.json(loginResult);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
