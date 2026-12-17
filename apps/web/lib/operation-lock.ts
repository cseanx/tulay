import "server-only";

import { randomUUID } from "node:crypto";

import { and, eq, lt } from "drizzle-orm";

import { getDb } from "./db";
import { operationLocks } from "./db/schema";

const DEFAULT_LOCK_TTL_MS = 5 * 60 * 1000;

/**
 * Acquires a cross-instance operation lock backed by Neon Postgres.
 *
 * The conditional upsert is the lock: only one caller can claim an absent or
 * expired key, and a stale lock from a crashed request expires on its own.
 * Returns an owner token to pass back to {@link releaseOperationLock}.
 */
export async function acquireOperationLock(
  key: string,
  ttlMs = DEFAULT_LOCK_TTL_MS,
): Promise<string | null> {
  const token = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);

  const rows = await getDb()
    .insert(operationLocks)
    .values({ key, token, expiresAt, createdAt: now })
    .onConflictDoUpdate({
      target: operationLocks.key,
      set: { token, expiresAt, createdAt: now },
      setWhere: lt(operationLocks.expiresAt, now),
    })
    .returning({ token: operationLocks.token });

  return rows[0]?.token === token ? token : null;
}

export async function releaseOperationLock(
  key: string,
  token: string,
): Promise<void> {
  await getDb()
    .delete(operationLocks)
    .where(and(eq(operationLocks.key, key), eq(operationLocks.token, token)));
}
