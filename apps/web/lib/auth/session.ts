import "server-only";

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { and, eq, gt } from "drizzle-orm";

import { getDb } from "../db";
import { sessions, users } from "../db/schema";
import { env } from "../env";
import { isHttpsRequest } from "./config";
import { generateSessionToken, hashSessionToken } from "./crypto";

export const SESSION_COOKIE_NAME = "tulay_session";

export type AuthUser = {
  id: string;
  smartAccountId: string;
  displayName: string;
  username: string | null;
  email: string | null;
  createdAt: string;
  sessionId: string;
};

function sessionExpiry(): Date {
  return new Date(Date.now() + env.auth.sessionTtlDays * 24 * 60 * 60 * 1000);
}

export function prepareSession(): {
  token: string;
  expiresAt: Date;
  tokenHash: string;
} {
  const token = generateSessionToken();
  return {
    token,
    expiresAt: sessionExpiry(),
    tokenHash: hashSessionToken(token),
  };
}

export async function createSession(
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const prepared = prepareSession();
  await getDb().insert(sessions).values({
    userId,
    tokenHash: prepared.tokenHash,
    expiresAt: prepared.expiresAt,
  });
  return { token: prepared.token, expiresAt: prepared.expiresAt };
}

export async function setSessionCookie(
  request: NextRequest,
  token: string,
  expiresAt: Date,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(
  request: NextRequest,
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionToken(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getSessionToken();
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const db = getDb();
  const rows = await db
    .select({
      sessionId: sessions.id,
      lastSeenAt: sessions.lastSeenAt,
      id: users.id,
      smartAccountId: users.smartAccountId,
      displayName: users.displayName,
      username: users.username,
      email: users.email,
      createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  if (now.getTime() - row.lastSeenAt.getTime() > 5 * 60 * 1000) {
    await db
      .update(sessions)
      .set({ lastSeenAt: now })
      .where(eq(sessions.id, row.sessionId));
  }

  return {
    id: row.id,
    smartAccountId: row.smartAccountId,
    displayName: row.displayName,
    username: row.username,
    email: row.email,
    createdAt: row.createdAt.toISOString(),
    sessionId: row.sessionId,
  };
}

export async function revokeSessionByToken(token: string): Promise<void> {
  await getDb()
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashSessionToken(token)));
}
