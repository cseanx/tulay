import "server-only";

import { demoReceipt } from "./demo";
import { env } from "./env";
import {
  DEFAULT_CORRIDOR,
  type CorridorCode,
  type FiatCurrency,
} from "./format";
import {
  getReleasedTranche,
  listReleasedTranches,
} from "./settlement-store";
import {
  isReceiptReaderConfigured,
  readReceipt,
  stellarExpertTxUrl,
} from "./stellar";
import type { ReceiptView, UnifiedReceipt } from "./types";

export async function loadReceiptForEscrow(input: {
  escrowId: string;
  amountUsdc: number;
  corridor?: CorridorCode;
}): Promise<ReceiptView | null> {
  if (env.demoMode || !isReceiptReaderConfigured()) {
    return demoReceipt(
      input.escrowId,
      input.amountUsdc,
      input.corridor ?? DEFAULT_CORRIDOR,
    );
  }

  return readReceipt(input.escrowId);
}

export async function buildUnifiedReceipt(input: {
  escrowId?: string | null;
  milestoneIndex?: number | null;
  corridor: CorridorCode;
  orderId: string;
  localAmount: string;
  localCurrency: FiatCurrency;
  fxRate: string;
  settlementUsdc: number;
  gaianTxHash?: string | null;
  simulated: boolean;
}): Promise<UnifiedReceipt> {
  const corridor = input.corridor ?? DEFAULT_CORRIDOR;
  const tranche =
    input.escrowId && typeof input.milestoneIndex === "number"
      ? getReleasedTranche(input.escrowId, input.milestoneIndex)
      : null;

  let onChain: ReceiptView | null = null;

  if (input.escrowId) {
    onChain = await loadReceiptForEscrow({
      escrowId: input.escrowId,
      amountUsdc: input.settlementUsdc,
      corridor,
    }).catch(() => null);
  }

  if (onChain && tranche?.fystackSettlementId) {
    onChain = {
      ...onChain,
      fystackSettlementId: tranche.fystackSettlementId,
    };
  }

  const gaianExplorer = input.gaianTxHash
    ? stellarExpertTxUrl(input.gaianTxHash)
    : null;

  return {
    escrowId: input.escrowId ?? null,
    milestoneIndex: input.milestoneIndex ?? null,
    onChain,
    release: tranche
      ? {
          txHash: tranche.txHash,
          explorerUrl: tranche.explorerUrl,
          simulated: tranche.simulated,
        }
      : null,
    fystackSettlementId:
      tranche?.fystackSettlementId ?? onChain?.fystackSettlementId ?? null,
    custodyStatus:
      tranche?.custodyStatus ??
      (input.simulated ? "SIMULATED SANDBOX" : "UNLINKED"),
    gaian: {
      orderId: input.orderId,
      txHash: input.gaianTxHash ?? null,
      localAmount: input.localAmount,
      localCurrency: input.localCurrency,
      fxRate: input.fxRate,
      corridor,
      simulated: input.simulated,
    },
    stellarExpertUrl:
      onChain?.explorerUrl ??
      tranche?.explorerUrl ??
      gaianExplorer,
    oracleSource: "Reflector SEP-40",
    generatedAt: new Date().toISOString(),
    simulated: input.simulated || Boolean(onChain?.simulated),
  };
}

export function latestTrancheForEscrow(escrowId: string) {
  return listReleasedTranches(escrowId).at(-1) ?? null;
}
