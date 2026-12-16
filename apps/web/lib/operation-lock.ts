import "server-only";

const globalForLocks = globalThis as typeof globalThis & {
  __tulayOperationLocks?: Map<string, number>;
};

const locks: Map<string, number> = (globalForLocks.__tulayOperationLocks ??=
  new Map());

const DEFAULT_LOCK_TTL_MS = 5 * 60 * 1000;

/**
 * Best-effort in-process lock for non-idempotent partner calls. Requests are
 * short-lived and the app is expected to run as a single Node process; stale
 * locks expire so a crashed call cannot block the demo forever.
 */
export function acquireOperationLock(
  key: string,
  ttlMs = DEFAULT_LOCK_TTL_MS,
): boolean {
  const now = Date.now();
  const existing = locks.get(key);
  if (existing !== undefined && now - existing < ttlMs) return false;
  locks.set(key, now);
  return true;
}

export function releaseOperationLock(key: string): void {
  locks.delete(key);
}
