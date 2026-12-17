import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";

import { getDb } from "../db";
import { authChallenges } from "../db/schema";
import { hashChallenge, hashesMatch } from "./crypto";

export type AuthChallengeType = "registration" | "authentication" | "step_up";
export type AuthChallengePayload = Record<string, unknown>;

export const AUTH_CHALLENGE_TTL_MS = 5 * 60 * 1000;

export async function storeAuthChallenge(input: {
  type: AuthChallengeType;
  challenge: string;
  payload?: AuthChallengePayload;
  userId?: string | null;
  ttlMs?: number;
}): Promise<{ id: string }> {
  const expiresAt = new Date(
    Date.now() + (input.ttlMs ?? AUTH_CHALLENGE_TTL_MS),
  );
  const rows = await getDb()
    .insert(authChallenges)
    .values({
      challengeHash: hashChallenge(input.challenge),
      type: input.type,
      userId: input.userId ?? null,
      payload: input.payload ?? {},
      expiresAt,
    })
    .returning({ id: authChallenges.id });

  return { id: rows[0].id };
}

export type ConsumeChallengeResult =
  | { ok: true; payload: AuthChallengePayload; userId: string | null }
  | { ok: false; reason: "not_found" | "expired" | "used" | "mismatch" };

/**
 * Single-use, type-checked challenge consumption. The conditional UPDATE is
 * the atomic claim: two concurrent requests cannot both consume the challenge.
 */
export async function consumeAuthChallenge(input: {
  id: string;
  type: AuthChallengeType;
  challenge: string;
}): Promise<ConsumeChallengeResult> {
  const db = getDb();
  const existing = await db
    .select()
    .from(authChallenges)
    .where(
      and(
        eq(authChallenges.id, input.id),
        eq(authChallenges.type, input.type),
      ),
    )
    .limit(1);
  const row = existing[0];
  if (!row) return { ok: false, reason: "not_found" };
  if (row.consumedAt) return { ok: false, reason: "used" };
  if (row.expiresAt.getTime() <= Date.now()) {
    return { ok: false, reason: "expired" };
  }

  const now = new Date();
  const claimed = await db
    .update(authChallenges)
    .set({ consumedAt: now })
    .where(
      and(
        eq(authChallenges.id, input.id),
        eq(authChallenges.type, input.type),
        isNull(authChallenges.consumedAt),
        gt(authChallenges.expiresAt, now),
      ),
    )
    .returning();

  if (!claimed[0]) return { ok: false, reason: "used" };

  const expectedHash = hashChallenge(input.challenge);
  if (!hashesMatch(expectedHash, claimed[0].challengeHash)) {
    return { ok: false, reason: "mismatch" };
  }

  return {
    ok: true,
    payload: claimed[0].payload ?? {},
    userId: claimed[0].userId ?? null,
  };
}
