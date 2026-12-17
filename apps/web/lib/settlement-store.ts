import "server-only";

import { createHash } from "node:crypto";

import { and, asc, eq, isNotNull, isNull, lt, or } from "drizzle-orm";

import { getDb } from "./db";
import { cashouts, escrowReceipts, releasedTranches } from "./db/schema";
import type { CorridorCode, FiatCurrency } from "./format";
import type { ReleasedTranche } from "./types";

export type EscrowReceiptRef = {
  txHash: string;
  explorerUrl: string | null;
  recordedAt: string;
};

function trancheKey(escrowId: string, milestoneIndex: number): string {
  return `${escrowId}:${milestoneIndex}`;
}

export { trancheKey };

export function stableId(prefix: string, ...parts: Array<string | number>): string {
  const hash = createHash("sha256").update(parts.join(":")).digest("hex");
  return `${prefix}_${hash.slice(0, 24)}`;
}

export function fystackSettlementIdFor(
  escrowId: string,
  milestoneIndex: number,
): string {
  return stableId("fst", escrowId, milestoneIndex);
}

type TrancheRow = typeof releasedTranches.$inferSelect;

function rowToTranche(row: TrancheRow): ReleasedTranche {
  const cashout =
    row.cashoutOrderId &&
    row.cashoutSettledAt &&
    row.cashoutLocalAmount &&
    row.cashoutLocalCurrency &&
    row.cashoutCorridor
      ? {
          orderId: row.cashoutOrderId,
          txHash: row.cashoutTxHash ?? null,
          localAmount: row.cashoutLocalAmount,
          localCurrency: row.cashoutLocalCurrency as FiatCurrency,
          corridor: row.cashoutCorridor as CorridorCode,
          settledAt: row.cashoutSettledAt.toISOString(),
        }
      : null;

  return {
    escrowId: row.escrowId,
    contractId: row.contractId,
    milestoneIndex: row.milestoneIndex,
    amountUsdc: Number(row.amountUsdc),
    releasedAt: row.releasedAt.toISOString(),
    txHash: row.txHash ?? null,
    explorerUrl: row.explorerUrl ?? null,
    fystackSettlementId: row.fystackSettlementId ?? null,
    custodyStatus: row.custodyStatus,
    treasuryUsdc: row.treasuryUsdc === null ? null : Number(row.treasuryUsdc),
    cashoutPending: row.cashoutPendingStartedAt
      ? { startedAt: row.cashoutPendingStartedAt.toISOString() }
      : null,
    cashout,
  };
}

export async function rememberEscrowReceipt(
  escrowId: string,
  ref: EscrowReceiptRef,
): Promise<void> {
  const recordedAt = new Date(ref.recordedAt);
  await getDb()
    .insert(escrowReceipts)
    .values({
      escrowId,
      txHash: ref.txHash,
      explorerUrl: ref.explorerUrl,
      recordedAt: Number.isNaN(recordedAt.getTime()) ? new Date() : recordedAt,
    })
    .onConflictDoUpdate({
      target: escrowReceipts.escrowId,
      set: {
        txHash: ref.txHash,
        explorerUrl: ref.explorerUrl,
        recordedAt: Number.isNaN(recordedAt.getTime()) ? new Date() : recordedAt,
      },
    });
}

export async function getEscrowReceipt(
  escrowId: string,
): Promise<EscrowReceiptRef | null> {
  const rows = await getDb()
    .select()
    .from(escrowReceipts)
    .where(eq(escrowReceipts.escrowId, escrowId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    txHash: row.txHash,
    explorerUrl: row.explorerUrl ?? null,
    recordedAt: row.recordedAt.toISOString(),
  };
}

export async function recordReleasedTranche(
  input: Omit<ReleasedTranche, "cashout" | "cashoutPending">,
): Promise<ReleasedTranche> {
  const values = {
    escrowId: input.escrowId,
    milestoneIndex: input.milestoneIndex,
    contractId: input.contractId,
    amountUsdc: String(input.amountUsdc),
    releasedAt: new Date(input.releasedAt),
    txHash: input.txHash,
    explorerUrl: input.explorerUrl,
    fystackSettlementId: input.fystackSettlementId,
    custodyStatus: input.custodyStatus,
    treasuryUsdc: input.treasuryUsdc === null ? null : String(input.treasuryUsdc),
  };

  const rows = await getDb()
    .insert(releasedTranches)
    .values(values)
    .onConflictDoUpdate({
      target: [releasedTranches.escrowId, releasedTranches.milestoneIndex],
      set: {
        contractId: values.contractId,
        amountUsdc: values.amountUsdc,
        releasedAt: values.releasedAt,
        txHash: values.txHash,
        explorerUrl: values.explorerUrl,
        fystackSettlementId: values.fystackSettlementId,
        custodyStatus: values.custodyStatus,
        treasuryUsdc: values.treasuryUsdc,
      },
    })
    .returning();

  return rowToTranche(rows[0]);
}

export async function getReleasedTranche(
  escrowId: string,
  milestoneIndex: number,
): Promise<ReleasedTranche | null> {
  const rows = await getDb()
    .select()
    .from(releasedTranches)
    .where(
      and(
        eq(releasedTranches.escrowId, escrowId),
        eq(releasedTranches.milestoneIndex, milestoneIndex),
      ),
    )
    .limit(1);
  return rows[0] ? rowToTranche(rows[0]) : null;
}

export async function listReleasedTranches(
  escrowId: string,
): Promise<ReleasedTranche[]> {
  const rows = await getDb()
    .select()
    .from(releasedTranches)
    .where(eq(releasedTranches.escrowId, escrowId))
    .orderBy(asc(releasedTranches.milestoneIndex));
  return rows.map(rowToTranche);
}

export type TrancheReservationResult =
  | { ok: true; tranche: ReleasedTranche }
  | { ok: false; reason: "not_found" | "already_cashed_out" | "pending" };

/** How long one request may hold a cash-out reservation before it is stale. */
export const CASHOUT_RESERVATION_TTL_MS = 10 * 60 * 1000;

/**
 * Atomically claims an open tranche for one in-flight cash-out. The SQL
 * conditional update is the lock: concurrent requests cannot both reserve it,
 * and a reservation abandoned by a crashed request is reclaimed after its TTL.
 */
export async function reserveTrancheCashout(
  escrowId: string,
  milestoneIndex: number,
): Promise<TrancheReservationResult> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - CASHOUT_RESERVATION_TTL_MS);

  const updated = await getDb()
    .update(releasedTranches)
    .set({ cashoutPendingStartedAt: now })
    .where(
      and(
        eq(releasedTranches.escrowId, escrowId),
        eq(releasedTranches.milestoneIndex, milestoneIndex),
        isNull(releasedTranches.cashoutOrderId),
        or(
          isNull(releasedTranches.cashoutPendingStartedAt),
          lt(releasedTranches.cashoutPendingStartedAt, staleBefore),
        ),
      ),
    )
    .returning();

  if (updated[0]) {
    return { ok: true, tranche: rowToTranche(updated[0]) };
  }

  const existing = await getReleasedTranche(escrowId, milestoneIndex);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.cashout) return { ok: false, reason: "already_cashed_out" };
  return { ok: false, reason: "pending" };
}

export async function clearTrancheCashoutPending(
  escrowId: string,
  milestoneIndex: number,
): Promise<void> {
  await getDb()
    .update(releasedTranches)
    .set({ cashoutPendingStartedAt: null })
    .where(
      and(
        eq(releasedTranches.escrowId, escrowId),
        eq(releasedTranches.milestoneIndex, milestoneIndex),
        isNull(releasedTranches.cashoutOrderId),
        isNotNull(releasedTranches.cashoutPendingStartedAt),
      ),
    );
}

export async function markTrancheCashedOut(
  escrowId: string,
  milestoneIndex: number,
  cashout: NonNullable<ReleasedTranche["cashout"]>,
): Promise<ReleasedTranche | null> {
  const rows = await getDb()
    .update(releasedTranches)
    .set({
      cashoutPendingStartedAt: null,
      cashoutOrderId: cashout.orderId,
      cashoutTxHash: cashout.txHash,
      cashoutLocalAmount: cashout.localAmount,
      cashoutLocalCurrency: cashout.localCurrency,
      cashoutCorridor: cashout.corridor,
      cashoutSettledAt: new Date(cashout.settledAt),
    })
    .where(
      and(
        eq(releasedTranches.escrowId, escrowId),
        eq(releasedTranches.milestoneIndex, milestoneIndex),
      ),
    )
    .returning();

  return rows[0] ? rowToTranche(rows[0]) : null;
}

export async function recordCashout(input: {
  escrowId: string;
  milestoneIndex: number;
  orderId: string;
  quoteId?: string | null;
  localAmount: string;
  localCurrency: string;
  fxRate: string;
  settlementUsdc: number;
  gaianTxHash?: string | null;
  status?: string;
}): Promise<void> {
  const values = {
    escrowId: input.escrowId,
    milestoneIndex: input.milestoneIndex,
    orderId: input.orderId,
    quoteId: input.quoteId ?? null,
    localAmount: input.localAmount,
    localCurrency: input.localCurrency,
    fxRate: input.fxRate,
    settlementUsdc: String(input.settlementUsdc),
    gaianTxHash: input.gaianTxHash ?? null,
    status: input.status ?? "completed",
  };

  await getDb()
    .insert(cashouts)
    .values(values)
    .onConflictDoUpdate({
      target: cashouts.orderId,
      set: {
        quoteId: values.quoteId,
        localAmount: values.localAmount,
        localCurrency: values.localCurrency,
        fxRate: values.fxRate,
        settlementUsdc: values.settlementUsdc,
        gaianTxHash: values.gaianTxHash,
        status: values.status,
      },
    });
}

/** Test helper; not exposed over HTTP. */
export async function resetSettlementStore(): Promise<void> {
  const db = getDb();
  await db.delete(releasedTranches);
  await db.delete(cashouts);
  await db.delete(escrowReceipts);
}
