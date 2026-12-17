import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";

import { getDb } from "../db";
import { stepUpGrants } from "../db/schema";
import { AppError } from "../errors";
import { generateSessionToken, sha256Hex } from "./crypto";

export const STEP_UP_GRANT_TTL_MS = 2 * 60 * 1000;

export type StepUpAction = "release" | "cashout";

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJson(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function stepUpReleaseParams(input: {
  engagementId: string;
  contractId: string;
  milestoneIndex: number;
  amountUsdc: number;
}) {
  return {
    action: "release" as const,
    engagementId: input.engagementId,
    contractId: input.contractId,
    milestoneIndex: input.milestoneIndex,
    amountUsdc: input.amountUsdc,
  };
}

export function stepUpCashoutParams(input: {
  qrString: string;
  amountLocal: number;
  country: string;
  escrowId: string | null;
  milestoneIndex: number | null;
}) {
  return {
    action: "cashout" as const,
    qrHash: sha256Hex(input.qrString),
    amountLocal: input.amountLocal,
    country: input.country,
    escrowId: input.escrowId,
    milestoneIndex: input.milestoneIndex,
  };
}

export function stepUpParamsHash(params: Record<string, unknown>): string {
  return sha256Hex(stableJson(params));
}

export function stepUpRequiredError(): AppError {
  return new AppError("Confirm this action with your passkey to continue.", {
    code: "STEP_UP_REQUIRED",
    status: 403,
    hint: "Passkey confirmation is missing, expired, or was issued for different action details. Try again.",
  });
}

export async function createStepUpGrant(input: {
  userId: string;
  action: string;
  paramsHash: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + STEP_UP_GRANT_TTL_MS);
  await getDb().insert(stepUpGrants).values({
    userId: input.userId,
    action: input.action,
    paramsHash: input.paramsHash,
    tokenHash: sha256Hex(token),
    expiresAt,
  });
  return { token, expiresAt };
}

/**
 * Single-use, user-, action-, and parameter-bound passkey confirmation. The
 * conditional UPDATE is the atomic claim: concurrent action requests cannot
 * both consume the same step-up grant.
 */
export async function consumeStepUpGrant(input: {
  userId: string;
  action: StepUpAction;
  paramsHash: string;
  token: string | null | undefined;
}): Promise<void> {
  if (!input.token || input.token.length < 20) {
    throw stepUpRequiredError();
  }

  const now = new Date();
  const rows = await getDb()
    .update(stepUpGrants)
    .set({ consumedAt: now })
    .where(
      and(
        eq(stepUpGrants.tokenHash, sha256Hex(input.token)),
        eq(stepUpGrants.userId, input.userId),
        eq(stepUpGrants.action, input.action),
        eq(stepUpGrants.paramsHash, input.paramsHash),
        isNull(stepUpGrants.consumedAt),
        gt(stepUpGrants.expiresAt, now),
      ),
    )
    .returning({ id: stepUpGrants.id });

  if (!rows[0]) throw stepUpRequiredError();
}
