import "server-only";

import {
  Contract,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";

import { env } from "./env";
import { AppError } from "./errors";
import { stroopsToUsdc } from "./format";
import type { ReceiptView } from "./types";

export function isReceiptReaderConfigured(): boolean {
  return Boolean(env.stellar.bridgeContractId && env.stellar.platformAddress);
}

function pick(
  raw: Record<string, unknown>,
  snake: string,
  camel: string,
): unknown {
  return raw[snake] ?? raw[camel];
}

export async function readReceipt(
  escrowId: string,
): Promise<ReceiptView | null> {
  if (!isReceiptReaderConfigured()) return null;

  const server = new rpc.Server(env.stellar.rpcUrl, {
    allowHttp: env.stellar.rpcUrl.startsWith("http://"),
  });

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
    payoutRail: String(pick(raw, "payout_rail", "payoutRail") ?? "QRPH"),
    simulated: false,
  };
}
