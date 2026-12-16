import "server-only";

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { env } from "./env";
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

type PersistedStore = {
  version: 1;
  releases: ReleasedTranche[];
  receipts: Array<[string, EscrowReceiptRef]>;
};

const globalForStore = globalThis as typeof globalThis & {
  __tulaySettlementStore?: SettlementStore;
  __tulaySettlementStoreWarned?: boolean;
};

function stateFilePath(): string {
  if (env.stage.stateFile) return path.resolve(env.stage.stateFile);
  return path.join(process.cwd(), ".data", "settlement-store.json");
}

function loadStore(): SettlementStore {
  const empty: SettlementStore = { releases: new Map(), receipts: new Map() };
  const file = stateFilePath();

  try {
    if (!existsSync(file)) return empty;
    const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<PersistedStore>;

    if (Array.isArray(raw.releases)) {
      for (const tranche of raw.releases) {
        if (
          tranche &&
          typeof tranche.escrowId === "string" &&
          Number.isInteger(tranche.milestoneIndex)
        ) {
          empty.releases.set(
            trancheKey(tranche.escrowId, tranche.milestoneIndex),
            tranche,
          );
        }
      }
    }

    if (Array.isArray(raw.receipts)) {
      for (const entry of raw.receipts) {
        if (
          Array.isArray(entry) &&
          typeof entry[0] === "string" &&
          entry[1] &&
          typeof entry[1].txHash === "string"
        ) {
          empty.receipts.set(entry[0], entry[1]);
        }
      }
    }

    return empty;
  } catch (error) {
    console.error(
      `Could not read settlement store at ${file}; starting with an empty in-memory store:`,
      error,
    );
    return empty;
  }
}

const store: SettlementStore = (globalForStore.__tulaySettlementStore ??=
  loadStore());

function persistStore(): void {
  const file = stateFilePath();
  const payload: PersistedStore = {
    version: 1,
    releases: [...store.releases.values()],
    receipts: [...store.receipts.entries()],
  };

  try {
    mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(payload, null, 2), "utf8");
    renameSync(temp, file);
  } catch (error) {
    if (!globalForStore.__tulaySettlementStoreWarned) {
      globalForStore.__tulaySettlementStoreWarned = true;
      console.error(
        `Could not persist settlement store to ${file}; continuing in memory:`,
        error,
      );
    }
  }
}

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
  persistStore();
}

export function getEscrowReceipt(escrowId: string): EscrowReceiptRef | null {
  return store.receipts.get(escrowId) ?? null;
}

export function recordReleasedTranche(
  input: Omit<ReleasedTranche, "cashout" | "cashoutPending">,
): ReleasedTranche {
  const key = trancheKey(input.escrowId, input.milestoneIndex);
  const existing = store.releases.get(key);

  if (existing) {
    const merged: ReleasedTranche = {
      ...existing,
      ...input,
      cashout: existing.cashout,
      cashoutPending: existing.cashoutPending ?? null,
    };
    store.releases.set(key, merged);
    persistStore();
    return merged;
  }

  const tranche: ReleasedTranche = {
    ...input,
    cashoutPending: null,
    cashout: null,
  };
  store.releases.set(key, tranche);
  persistStore();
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

export type TrancheReservationResult =
  | { ok: true; tranche: ReleasedTranche }
  | { ok: false; reason: "not_found" | "already_cashed_out" | "pending" };

/**
 * Atomically claims an open tranche for one in-flight cash-out and persists
 * the pending marker so a restart or concurrent request cannot spend it twice.
 */
export function reserveTrancheCashout(
  escrowId: string,
  milestoneIndex: number,
): TrancheReservationResult {
  const key = trancheKey(escrowId, milestoneIndex);
  const existing = store.releases.get(key);

  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.cashout) return { ok: false, reason: "already_cashed_out" };
  if (existing.cashoutPending) return { ok: false, reason: "pending" };

  const reserved: ReleasedTranche = {
    ...existing,
    cashoutPending: { startedAt: new Date().toISOString() },
  };
  store.releases.set(key, reserved);
  persistStore();
  return { ok: true, tranche: reserved };
}

export function clearTrancheCashoutPending(
  escrowId: string,
  milestoneIndex: number,
): void {
  const key = trancheKey(escrowId, milestoneIndex);
  const existing = store.releases.get(key);
  if (!existing || existing.cashout || !existing.cashoutPending) return;

  store.releases.set(key, { ...existing, cashoutPending: null });
  persistStore();
}

export function markTrancheCashedOut(
  escrowId: string,
  milestoneIndex: number,
  cashout: NonNullable<ReleasedTranche["cashout"]>,
): ReleasedTranche | null {
  const key = trancheKey(escrowId, milestoneIndex);
  const existing = store.releases.get(key);
  if (!existing) return null;

  const updated: ReleasedTranche = {
    ...existing,
    cashoutPending: null,
    cashout,
  };
  store.releases.set(key, updated);
  persistStore();
  return updated;
}

/** Test/demo helper; not exposed over HTTP. */
export function resetSettlementStore(): void {
  store.releases.clear();
  store.receipts.clear();
  persistStore();
}
