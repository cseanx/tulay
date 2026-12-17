/**
 * Exercises auth foundations: COSE key conversion, single-use/expiring
 * challenges, hashed sessions, and revocation.
 * Usage: npm run check:auth
 */
import { eq } from "drizzle-orm";

import {
  consumeAuthChallenge,
  storeAuthChallenge,
} from "../lib/auth/challenges";
import { hashSessionToken, sha256Hex } from "../lib/auth/crypto";
import {
  createStepUpGrant,
  consumeStepUpGrant,
  stepUpParamsHash,
  stepUpReleaseParams,
} from "../lib/auth/step-up";
import {
  createSession,
  revokeSessionByToken,
} from "../lib/auth/session";
import { coseToUncompressedP256 } from "../lib/auth/webauthn";
import { closeDb, getDb } from "../lib/db";
import {
  authChallenges,
  sessions,
  stepUpGrants,
  users,
} from "../lib/db/schema";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

function assertBytesEqual(actual: Uint8Array, expected: Uint8Array, message: string) {
  if (Buffer.compare(Buffer.from(actual), Buffer.from(expected)) !== 0) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function assertRejects(action: () => Promise<unknown>, message: string) {
  let rejected = false;
  try {
    await action();
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error(`Assertion failed: ${message}`);
}

function buildCoseP256Key(x: Uint8Array, y: Uint8Array): Uint8Array {
  // CBOR map(5): {1: 2 (EC2), 3: -7 (ES256), -1: 1 (P-256), -2: x, -3: y}
  const parts: number[] = [0xa5];
  parts.push(0x01, 0x02);
  parts.push(0x03, 0x26);
  parts.push(0x20, 0x01);
  parts.push(0x21, 0x58, 0x20, ...x);
  parts.push(0x22, 0x58, 0x20, ...y);
  return Uint8Array.from(parts);
}

const challengeIds: string[] = [];
let userId: string | null = null;

async function cleanup() {
  const db = getDb();
  for (const id of challengeIds) {
    await db.delete(authChallenges).where(eq(authChallenges.id, id));
  }
  if (userId) {
    await db.delete(users).where(eq(users.id, userId));
  }
}

async function main() {
  try {
    const x = new Uint8Array(32).fill(0x11);
    const y = new Uint8Array(32).fill(0x22);
    const raw = coseToUncompressedP256(buildCoseP256Key(x, y));
    assertBytesEqual(
      raw,
      Uint8Array.from([0x04, ...x, ...y]),
      "COSE P-256 key converts to 65-byte uncompressed key",
    );
    console.log("  ok  COSE P-256 key conversion");

    const stream = crypto.randomUUID();
    const first = await storeAuthChallenge({
      type: "registration",
      challenge: `${stream}-one`,
      payload: { displayName: "Auth Check" },
    });
    challengeIds.push(first.id);
    const consumed = await consumeAuthChallenge({
      id: first.id,
      type: "registration",
      challenge: `${stream}-one`,
    });
    assert(consumed.ok && consumed.payload.displayName === "Auth Check", "challenge consumed once");
    const replay = await consumeAuthChallenge({
      id: first.id,
      type: "registration",
      challenge: `${stream}-one`,
    });
    assert(!replay.ok && replay.reason === "used", "challenge replay rejected");
    console.log("  ok  challenge single-use replay rejection");

    const expiry = await storeAuthChallenge({
      type: "authentication",
      challenge: `${stream}-expired`,
      ttlMs: -1_000,
    });
    challengeIds.push(expiry.id);
    const expired = await consumeAuthChallenge({
      id: expiry.id,
      type: "authentication",
      challenge: `${stream}-expired`,
    });
    assert(!expired.ok && expired.reason === "expired", "expired challenge rejected");
    console.log("  ok  challenge expiry rejection");

    const wrong = await storeAuthChallenge({
      type: "authentication",
      challenge: `${stream}-expected`,
    });
    challengeIds.push(wrong.id);
    const mismatch = await consumeAuthChallenge({
      id: wrong.id,
      type: "authentication",
      challenge: `${stream}-different`,
    });
    assert(!mismatch.ok && mismatch.reason === "mismatch", "challenge mismatch rejected");
    console.log("  ok  challenge value mismatch rejection");

    const typed = await storeAuthChallenge({
      type: "registration",
      challenge: `${stream}-typed`,
    });
    challengeIds.push(typed.id);
    const wrongType = await consumeAuthChallenge({
      id: typed.id,
      type: "authentication",
      challenge: `${stream}-typed`,
    });
    assert(!wrongType.ok && wrongType.reason === "not_found", "challenge type mismatch rejected");
    console.log("  ok  challenge type binding");

    const db = getDb();
    const [user] = await db
      .insert(users)
      .values({
        smartAccountId: `C-AUTH-CHECK-${Date.now()}`,
        displayName: "Auth Check",
      })
      .returning();
    userId = user.id;

    const session = await createSession(user.id);
    assert(
      session.token.length >= 32 && session.expiresAt.getTime() > Date.now(),
      "session token created",
    );
    const stored = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(session.token)))
      .limit(1);
    assert(stored.length === 1, "session lookup works via token hash");
    assert(stored[0].tokenHash === sha256Hex(session.token), "token is stored hashed");
    assert(stored[0].tokenHash !== session.token, "raw token is not stored");
    await revokeSessionByToken(session.token);
    const afterRevoke = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, stored[0].id));
    assert(afterRevoke.length === 0, "session revoked on logout");
    console.log("  ok  hashed session storage + revocation");

    const releaseParams = stepUpReleaseParams({
      engagementId: `auth-check-${Date.now()}`,
      contractId: "C-AUTH-CHECK-CONTRACT",
      milestoneIndex: 0,
      amountUsdc: 5,
    });
    const paramsHash = stepUpParamsHash(releaseParams);
    const grant = await createStepUpGrant({
      userId: user.id,
      action: "release",
      paramsHash,
    });
    const storedGrants = await db
      .select()
      .from(stepUpGrants)
      .where(eq(stepUpGrants.userId, user.id));
    assert(
      storedGrants.some(
        (row) => row.tokenHash === sha256Hex(grant.token) && row.tokenHash !== grant.token,
      ),
      "step-up token is stored hashed",
    );
    await assertRejects(
      () =>
        consumeStepUpGrant({
          userId: user.id,
          action: "release",
          paramsHash: stepUpParamsHash({ ...releaseParams, amountUsdc: 6 }),
          token: grant.token,
        }),
      "step-up grant rejects parameter tampering",
    );
    await assertRejects(
      () =>
        consumeStepUpGrant({
          userId: user.id,
          action: "cashout",
          paramsHash,
          token: grant.token,
        }),
      "step-up grant rejects wrong action",
    );
    await assertRejects(
      () =>
        consumeStepUpGrant({
          userId: "00000000-0000-0000-0000-000000000000",
          action: "release",
          paramsHash,
          token: grant.token,
        }),
      "step-up grant rejects wrong user",
    );
    await consumeStepUpGrant({
      userId: user.id,
      action: "release",
      paramsHash,
      token: grant.token,
    });
    await assertRejects(
      () =>
        consumeStepUpGrant({
          userId: user.id,
          action: "release",
          paramsHash,
          token: grant.token,
        }),
      "step-up grant is single-use",
    );

    const expiredGrant = await createStepUpGrant({
      userId: user.id,
      action: "cashout",
      paramsHash,
    });
    await db
      .update(stepUpGrants)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(stepUpGrants.userId, user.id));
    await assertRejects(
      () =>
        consumeStepUpGrant({
          userId: user.id,
          action: "cashout",
          paramsHash,
          token: expiredGrant.token,
        }),
      "step-up grant rejects expired token",
    );
    console.log("  ok  step-up grant binding, single-use, and expiry");

    await cleanup();
    console.log("Auth foundation check passed.");
  } catch (error) {
    console.error("Auth foundation check failed:", error);
    try {
      await cleanup();
    } catch {
      // best-effort cleanup
    }
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
