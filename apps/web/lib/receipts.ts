import "server-only";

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
  corridor?: CorridorCode;
}): Promise<ReceiptView | null> {
  if (!isReceiptReaderConfigured()) {
    return null;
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
}): Promise<UnifiedReceipt> {
  const corridor = input.corridor ?? DEFAULT_CORRIDOR;
  const tranche =
    input.escrowId && typeof input.milestoneIndex === "number"
      ? await getReleasedTranche(input.escrowId, input.milestoneIndex)
      : null;

  let onChain: ReceiptView | null = null;

  if (input.escrowId) {
    onChain = await loadReceiptForEscrow({
      escrowId: input.escrowId,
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
        }
      : null,
    fystackSettlementId:
      tranche?.fystackSettlementId ?? onChain?.fystackSettlementId ?? null,
    custodyStatus:
      tranche?.custodyStatus ??
      (onChain?.fystackSettlementId ? "LINKED" : "UNLINKED"),
    gaian: {
      orderId: input.orderId,
      txHash: input.gaianTxHash ?? null,
      localAmount: input.localAmount,
      localCurrency: input.localCurrency,
      fxRate: input.fxRate,
      corridor,
    },
    stellarExpertUrl:
      onChain?.explorerUrl ??
      tranche?.explorerUrl ??
      gaianExplorer,
    oracleSource: "Reflector SEP-40",
    generatedAt: new Date().toISOString(),
  };
}

export async function latestTrancheForEscrow(escrowId: string) {
  return (await listReleasedTranches(escrowId)).at(-1) ?? null;
}
