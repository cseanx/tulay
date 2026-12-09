import "server-only";

import { createHash } from "node:crypto";

import type { ReleasedTranche } from "./types";

export type EscrowReceiptRef = {
  txHash: string;
  explorerUrl: string | null;
  simulated: boolean;
  recordedAt: string;
};

type SettlementStore = {
  releases: Map<string, ReleasedTranche>;
  receipts: Map<string, EscrowReceiptRef>;
};

const globalForStore = globalThis as typeof globalThis & {
  __tulaySettlementStore?: SettlementStore;
};

const store: SettlementStore = (globalForStore.__tulaySettlementStore ??= {
  releases: new Map(),
  receipts: new Map(),
});

export function stableId(prefix: string, ...parts: Array<string | number>): string {
  const hash = createHash("sha256").update(parts.join(":")).digest("hex");
  return `${prefix}_${hash.slice(0, 24)}`;
}

export function trancheKey(escrowId: string, milestoneIndex: number): string {
  return `${escrowId}:${milestoneIndex}`;
}

export function fystackSettlementIdFor(
  escrowId: string,
  milestoneIndex: number,
): string {
  return stableId("fst", escrowId, milestoneIndex);
}

export function rememberEscrowReceipt(
  escrowId: string,
  ref: EscrowReceiptRef,
): void {
  store.receipts.set(escrowId, ref);
}

export function getEscrowReceipt(escrowId: string): EscrowReceiptRef | null {
  return store.receipts.get(escrowId) ?? null;
}

export function recordReleasedTranche(
  input: Omit<ReleasedTranche, "cashout">,
): ReleasedTranche {
  const key = trancheKey(input.escrowId, input.milestoneIndex);
  const existing = store.releases.get(key);

  if (existing) {
    const merged: ReleasedTranche = {
      ...existing,
      ...input,
      cashout: existing.cashout,
    };
    store.releases.set(key, merged);
    return merged;
  }

  const tranche: ReleasedTranche = { ...input, cashout: null };
  store.releases.set(key, tranche);
  return tranche;
}

export function getReleasedTranche(
  escrowId: string,
  milestoneIndex: number,
): ReleasedTranche | null {
  return store.releases.get(trancheKey(escrowId, milestoneIndex)) ?? null;
}

export function listReleasedTranches(escrowId: string): ReleasedTranche[] {
  return [...store.releases.values()]
    .filter((tranche) => tranche.escrowId === escrowId)
    .sort((a, b) => a.milestoneIndex - b.milestoneIndex);
}

export function markTrancheCashedOut(
  escrowId: string,
  milestoneIndex: number,
  cashout: NonNullable<ReleasedTranche["cashout"]>,
): ReleasedTranche | null {
  const key = trancheKey(escrowId, milestoneIndex);
  const existing = store.releases.get(key);
  if (!existing) return null;

  const updated: ReleasedTranche = { ...existing, cashout };
  store.releases.set(key, updated);
  return updated;
}

/** Test/demo helper; not exposed over HTTP. */
export function resetSettlementStore(): void {
  store.releases.clear();
  store.receipts.clear();
}
