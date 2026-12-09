import "server-only";

import { createHash } from "node:crypto";

import {
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

import { env } from "./env";
import { AppError } from "./errors";
import {
  DEFAULT_CORRIDOR,
  corridorConfig,
  stroopsToUsdc,
  usdcToStroops,
  type CorridorCode,
} from "./format";
import {
  getEscrowReceipt,
  rememberEscrowReceipt,
} from "./settlement-store";
import type { BridgeReceiptSummary, ReceiptView } from "./types";

export function isReceiptReaderConfigured(): boolean {
  return Boolean(env.stellar.bridgeContractId && env.stellar.platformAddress);
}

export function stellarExpertTxUrl(txHash: string): string {
  return `${env.stellar.explorerBase}/tx/${txHash}`;
}

export function stellarExpertContractUrl(contractId: string): string {
  return `${env.stellar.explorerBase}/contract/${contractId}`;
}

function pick(
  raw: Record<string, unknown>,
  snake: string,
  camel: string,
): unknown {
  return raw[snake] ?? raw[camel];
}

function corridorFromPayoutRail(payoutRail: string): CorridorCode {
  const normalized = payoutRail.toUpperCase();
  if (normalized.includes("VIET")) return "VN";
  if (normalized.includes("PROMPT")) return "TH";
  if (normalized.includes("PIX")) return "BR";
  return DEFAULT_CORRIDOR;
}

function rpcServer(): rpc.Server {
  return new rpc.Server(env.stellar.rpcUrl, {
    allowHttp: env.stellar.rpcUrl.startsWith("http://"),
  });
}

export async function readReceipt(
  escrowId: string,
): Promise<ReceiptView | null> {
  if (!isReceiptReaderConfigured()) return null;

  const server = rpcServer();

  let account;
  try {
    account = await server.getAccount(env.stellar.platformAddress);
  } catch {
    return null;
  }

  const contract = new Contract(env.stellar.bridgeContractId);
  const transaction = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: env.stellar.networkPassphrase,
  })
    .addOperation(
      contract.call(
        "get_receipt",
        nativeToScVal(escrowId, { type: "string" }),
      ),
    )
    .setTimeout(30)
    .build();

  const simulation = await server.simulateTransaction(transaction);

  if ("error" in simulation && simulation.error) {
    throw new AppError(
      `Could not simulate TulayBridge.get_receipt: ${simulation.error}`,
      {
        code: "RECEIPT_SIMULATION_FAILED",
        status: 502,
        hint: "Check TULAY_BRIDGE_CONTRACT_ID and STELLAR_RPC_URL.",
      },
    );
  }

  if (!("result" in simulation) || !simulation.result) {
    return null;
  }

  const raw = scValToNative(simulation.result.retval) as
    | Record<string, unknown>
    | null;

  if (!raw) return null;

  const stroops = String(
    pick(raw, "usdc_amount_stroops", "usdcAmountStroops") ?? "0",
  );
  const payoutRail = String(
    pick(raw, "payout_rail", "payoutRail") ?? "QRPH",
  );
  const corridor = corridorFromPayoutRail(payoutRail);
  const config = corridorConfig(corridor);
  const receiptTx = getEscrowReceipt(escrowId);

  return {
    escrowId: String(pick(raw, "escrow_id", "escrowId") ?? escrowId),
    sender: String(pick(raw, "sender", "sender") ?? ""),
    recipient: String(pick(raw, "recipient", "recipient") ?? ""),
    usdcAmountStroops: stroops,
    usdcAmount: stroopsToUsdc(stroops).toFixed(2),
    oraclePrice: String(pick(raw, "oracle_price", "oraclePrice") ?? "0"),
    oracleDecimals: Number(
      pick(raw, "oracle_decimals", "oracleDecimals") ?? 0,
    ),
    oracleTimestamp: String(
      pick(raw, "oracle_timestamp", "oracleTimestamp") ?? "0",
    ),
    recordedAt: String(
      pick(raw, "recorded_at_ledger_ts", "recordedAtLedgerTs") ?? "0",
    ),
    payoutRail,
    simulated: false,
    corridor,
    localCurrency: config.currency,
    txHash: receiptTx?.txHash,
    explorerUrl: receiptTx?.explorerUrl ?? null,
    eventTopic: "tulay_lck",
    oracleSource: "Reflector SEP-40",
  };
}

export type RecordEscrowReceiptInput = {
  escrowId: string;
  /** Must be the funded platform G... that signs the transaction. */
  sender: string;
  recipient: string;
  amountUsdc: number;
  payoutRail?: string;
};

function simulatedReceipt(
  input: RecordEscrowReceiptInput,
): BridgeReceiptSummary {
  const hash = createHash("sha256")
    .update(`${input.escrowId}:${input.recipient}:${input.amountUsdc}`)
    .digest("hex");

  return {
    receiptId: input.escrowId,
    escrowId: input.escrowId,
    txHash: `sim_${hash.slice(0, 56)}`,
    explorerUrl: null,
    eventTopic: "tulay_lck",
    payoutRail: input.payoutRail ?? "QRPH",
    simulated: true,
    recordedAt: new Date().toISOString(),
    ledger: 0,
    oraclePrice: "100000000000000",
    oracleDecimals: 14,
  };
}

/**
 * Writes the immutable TulayBridge receipt for an escrow. Best-effort by
 * design: the Trustless Work escrow is the custody layer, so a receipt failure
 * is surfaced to the caller instead of unwinding a funded escrow.
 */
export async function recordEscrowReceipt(
  input: RecordEscrowReceiptInput,
): Promise<BridgeReceiptSummary> {
  if (
    !env.stellar.platformAddress ||
    !env.stellar.platformSecret ||
    !env.stellar.bridgeContractId
  ) {
    return simulatedReceipt(input);
  }

  // Idempotency: never try to record the same escrow twice.
  try {
    const existing = await readReceipt(input.escrowId);
    if (existing) {
      return {
        receiptId: existing.escrowId,
        escrowId: existing.escrowId,
        txHash: existing.txHash ?? "",
        explorerUrl: existing.explorerUrl ?? null,
        eventTopic: "tulay_lck",
        payoutRail: existing.payoutRail,
        simulated: false,
        recordedAt: existing.recordedAt,
        oraclePrice: existing.oraclePrice,
        oracleDecimals: existing.oracleDecimals,
      };
    }
  } catch {
    // A missing account or an uninitialized contract is handled below.
  }

  const server = rpcServer();
  const payoutRail = (input.payoutRail ?? "QRPH").toUpperCase().slice(0, 9);

  try {
    const account = await server.getAccount(env.stellar.platformAddress);
    const contract = new Contract(env.stellar.bridgeContractId);

    const transaction = new TransactionBuilder(account, {
      fee: "1000000",
      networkPassphrase: env.stellar.networkPassphrase,
    })
      .addOperation(
        contract.call(
          "lock_and_record",
          nativeToScVal(input.sender, { type: "address" }),
          nativeToScVal(input.recipient, { type: "address" }),
          nativeToScVal(input.escrowId, { type: "string" }),
          nativeToScVal(usdcToStroops(input.amountUsdc), { type: "i128" }),
          nativeToScVal(payoutRail, { type: "symbol" }),
        ),
      )
      .setTimeout(60)
      .build();

    const prepared = await server.prepareTransaction(transaction);
    prepared.sign(Keypair.fromSecret(env.stellar.platformSecret));

    const sent = await server.sendTransaction(prepared);

    if (String(sent.status) === "ERROR") {
      throw new AppError("Stellar rejected the receipt transaction.", {
        code: "RECEIPT_SUBMIT_FAILED",
        status: 502,
        hint: "Check the platform signer balance, the contract ID, and the oracle freshness.",
      });
    }

    const startedAt = Date.now();
    let result = await server.getTransaction(sent.hash);

    while (String(result.status) === "NOT_FOUND" && Date.now() - startedAt < 30_000) {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      result = await server.getTransaction(sent.hash);
    }

    if (String(result.status) !== "SUCCESS") {
      throw new AppError(
        `Stellar receipt transaction did not succeed (${String(result.status)}).`,
        {
          code: "RECEIPT_TX_FAILED",
          status: 502,
          hint: "The oracle tick may be stale or the escrow ID may already be recorded.",
        },
      );
    }

    const raw =
      "returnValue" in result && result.returnValue
        ? (scValToNative(result.returnValue) as Record<string, unknown>)
        : null;

    const explorerUrl = stellarExpertTxUrl(sent.hash);
    const summary: BridgeReceiptSummary = {
      receiptId: input.escrowId,
      escrowId: input.escrowId,
      txHash: sent.hash,
      explorerUrl,
      eventTopic: "tulay_lck",
      payoutRail,
      simulated: false,
      recordedAt: new Date().toISOString(),
      ledger: "ledger" in result ? result.ledger : undefined,
      oraclePrice: raw
        ? String(pick(raw, "oracle_price", "oraclePrice") ?? "0")
        : undefined,
      oracleDecimals: raw
        ? Number(pick(raw, "oracle_decimals", "oracleDecimals") ?? 0)
        : undefined,
    };

    rememberEscrowReceipt(input.escrowId, {
      txHash: sent.hash,
      explorerUrl,
      simulated: false,
      recordedAt: summary.recordedAt,
    });

    return summary;
  } catch (error) {
    if (error instanceof AppError) throw error;

    throw new AppError(
      error instanceof Error
        ? `Could not record the TulayBridge receipt: ${error.message}`
        : "Could not record the TulayBridge receipt.",
      {
        code: "RECEIPT_RECORD_FAILED",
        status: 502,
        hint: "Confirm the platform signer has XLM, the contract is initialized, and Reflector's tick is fresh.",
        cause: error,
      },
    );
  }
}
