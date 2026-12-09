import "server-only";

import {
  GaianClient,
  GaianError,
  OrderCompleted,
  isTerminal,
  type Order,
  type PlaceOrderResponse,
  type PlacePrefundedOrderResponse,
  type QRInfo,
  type QuoteRequest,
  type QuoteResponse,
} from "@gaian-network/sdk";
import { Horizon, Keypair, TransactionBuilder } from "@stellar/stellar-sdk";

import { env } from "./env";
import { AppError } from "./errors";
import type { PayoutView, QuoteView } from "./types";

type OnChainQuoteRequest = QuoteRequest & { fromAddress: string };
type CashoutOrder = PlaceOrderResponse | PlacePrefundedOrderResponse;

export function isGaianConfigured(): boolean {
  return Boolean(env.gaian.apiKey && env.gaian.apiSecret && env.gaian.userId);
}

export function isOnChainStellarMode(): boolean {
  return env.gaian.settlementMode === "onchain";
}

export function isGaianFallbackAllowed(error: unknown): boolean {
  return (
    error instanceof GaianError &&
    (error.code === "NETWORK_ERROR" || error.code === "SERVER_ERROR")
  );
}

let cachedClient: GaianClient | null = null;

function client(): GaianClient {
  if (!isGaianConfigured()) {
    throw new AppError("Gaian sandbox credentials are not configured.", {
      code: "GAIAN_NOT_CONFIGURED",
      status: 503,
      hint: "Set GAIAN_API_KEY, GAIAN_API_SECRET and GAIAN_USER_ID, or keep TULAY_DEMO=1.",
    });
  }

  cachedClient ??= new GaianClient({
    apiKey: env.gaian.apiKey,
    secretKey: env.gaian.apiSecret,
    environment: env.gaian.environment,
    debug: false,
  });

  return cachedClient;
}

function assertOnChainPayer(): void {
  if (!env.stellar.platformAddress || !env.stellar.platformSecret) {
    throw new AppError(
      "Gaian on-chain Stellar settlement needs a funded platform payer.",
      {
        code: "GAIAN_PLATFORM_PAYER_MISSING",
        status: 503,
        hint: "Set STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET. The payer must hold USDC and XLM on testnet.",
      },
    );
  }
}

export async function parseCashoutQr(qrString: string): Promise<QRInfo> {
  const response = await client().parseQr({
    qrString,
    country: env.gaian.country,
  });

  if (!response.data) {
    throw new AppError("Gaian returned an empty QR parse result.", {
      code: "GAIAN_EMPTY_PARSE",
      status: 502,
    });
  }

  return response.data;
}

export async function quoteCashout(
  qrString: string,
  amountPhp: number,
): Promise<QuoteResponse> {
  if (!Number.isFinite(amountPhp) || amountPhp <= 0) {
    throw new AppError("The PHP amount must be a positive number.", {
      code: "INVALID_AMOUNT",
      status: 400,
    });
  }

  if (env.gaian.settlementMode === "prefund") {
    const response = await client().quotePrefund({
      qrString,
      amount: amountPhp,
      country: env.gaian.country,
      settlementCurrency: env.gaian.settlementCurrency,
      userId: env.gaian.userId,
    });

    if (!response.data) {
      throw new AppError("Gaian returned an empty prefund quote.", {
        code: "GAIAN_EMPTY_QUOTE",
        status: 502,
      });
    }

    return response.data;
  }

  assertOnChainPayer();

  const request: OnChainQuoteRequest = {
    qrString,
    amount: amountPhp,
    country: env.gaian.country,
    chainId: env.gaian.chainId,
    settlementCurrency: "USDC",
    userId: env.gaian.userId,
    fromAddress: env.stellar.platformAddress,
  };

  const response = await client().quote(request);

  if (!response.data) {
    throw new AppError("Gaian returned an empty on-chain quote.", {
      code: "GAIAN_EMPTY_QUOTE",
      status: 502,
    });
  }

  return response.data;
}

export async function placeCashoutOrder(
  quoteId: string,
): Promise<CashoutOrder> {
  if (env.gaian.settlementMode === "prefund") {
    const response = await client().placePrefundedOrder({ quoteId });

    if (!response.data) {
      throw new AppError("Gaian returned an empty prefunded order.", {
        code: "GAIAN_EMPTY_ORDER",
        status: 502,
      });
    }

    return response.data;
  }

  const response = await client().placeOrder({ quoteId });

  if (!response.data) {
    throw new AppError("Gaian returned an empty on-chain order.", {
      code: "GAIAN_EMPTY_ORDER",
      status: 502,
    });
  }

  return response.data;
}

type HorizonBalance = {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
};

async function assertPayerCanPay(settlementAmount: string): Promise<void> {
  assertOnChainPayer();

  const server = new Horizon.Server(env.stellar.horizonUrl);
  const account = await server.loadAccount(env.stellar.platformAddress);

  const usdc = (account.balances as HorizonBalance[]).find(
    (balance) =>
      balance.asset_type !== "native" &&
      balance.asset_code === "USDC" &&
      balance.asset_issuer === env.stellar.usdcIssuer,
  );

  const available = Number(usdc?.balance ?? "0");
  const required = Number(settlementAmount);

  if (!Number.isFinite(required) || available < required) {
    throw new AppError(
      `The platform payer holds ${available.toFixed(7)} USDC, but this payout needs ${required.toFixed(7)} USDC.`,
      {
        code: "GAIAN_INSUFFICIENT_BALANCE",
        status: 503,
        hint: "Fund the platform Stellar account with testnet USDC or lower the PHP amount.",
      },
    );
  }
}

async function signAndSubmitStellar(encodedTransaction: string): Promise<string> {
  assertOnChainPayer();

  const transaction = TransactionBuilder.fromXDR(
    encodedTransaction,
    env.stellar.networkPassphrase,
  );

  if (!("sign" in transaction)) {
    throw new AppError("Gaian returned an unsupported Stellar envelope.", {
      code: "GAIAN_UNSUPPORTED_STELLAR_TX",
      status: 502,
    });
  }

  transaction.sign(Keypair.fromSecret(env.stellar.platformSecret));

  const server = new Horizon.Server(env.stellar.horizonUrl);
  const response = await server.submitTransaction(transaction);

  return response.hash;
}

async function verifyCashoutPayment(
  orderId: string,
  transactionHash: string,
): Promise<void> {
  const startedAt = Date.now();

  while (Date.now() - startedAt < 30_000) {
    const response = await client().verifyOrder({
      orderId,
      transactionHash,
    });

    const data = response.data;

    if (data?.status === 1) return;

    if (data?.status === 2) {
      throw new AppError(
        data.message || "Gaian could not verify the Stellar payment.",
        {
          code: "GAIAN_VERIFY_FAILED",
          status: 502,
          hint: "Confirm the transaction memo and that the payment came from the quoted fromAddress.",
        },
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }

  throw new AppError("Gaian verification did not settle in time.", {
    code: "GAIAN_VERIFY_TIMEOUT",
    status: 504,
  });
}

export async function waitForOrder(
  orderId: string,
  timeoutMs = 45_000,
): Promise<Order> {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const response = await client().getOrderStatus({ orderId });

    if (response.data && isTerminal(response.data.status)) {
      return response.data;
    }

    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }

  throw new AppError("Gaian order did not reach a terminal state in time.", {
    code: "GAIAN_ORDER_TIMEOUT",
    status: 504,
  });
}

export async function settleQr(qrString: string, amountPhp: number) {
  const parsed = await parseCashoutQr(qrString);
  const quote = await quoteCashout(qrString, amountPhp);

  if (env.gaian.settlementMode === "onchain") {
    await assertPayerCanPay(quote.settlementAmount);
  }

  const order = await placeCashoutOrder(quote.quoteId);

  let transactionHash: string | undefined;

  if (env.gaian.settlementMode === "onchain") {
    if (!("encodedTransaction" in order) || !order.encodedTransaction) {
      throw new AppError("Gaian did not return a Stellar payment transaction.", {
        code: "GAIAN_NO_ENCODED_TX",
        status: 502,
      });
    }

    transactionHash = await signAndSubmitStellar(order.encodedTransaction);
    await verifyCashoutPayment(order.orderId, transactionHash);
  }

  const finalOrder = await waitForOrder(order.orderId);

  return {
    parsed,
    quote,
    order,
    finalOrder,
    transactionHash,
  };
}

function displayBeneficiary(qr: QRInfo): string {
  const name = qr.beneficiaryName?.trim();
  return name && name.toUpperCase() !== "UNKNOWN" ? name : "QR beneficiary";
}

function displayAccount(accountNumber: string | null | undefined): string {
  const value = accountNumber?.trim();
  if (!value) return "••••";
  if (value.length <= 8) return value;
  return `•••• ${value.slice(-4)}`;
}

export function toQuoteView(quote: QuoteResponse): QuoteView {
  return {
    quoteId: quote.quoteId,
    fiatAmount: quote.fiatAmount,
    fiatCurrency: "PHP",
    settlementAmount: quote.settlementAmount,
    settlementCurrency: "USDC",
    exchangeRate: quote.exchangeRate,
    protocolFeeUsd: quote.protocolFeeUsd,
    expiresAt: quote.expiresAt,
    qrInfo: {
      beneficiaryName: displayBeneficiary(quote.qrInfo),
      qrProvider: quote.qrInfo.qrProvider || "QR Ph",
      accountNumber: displayAccount(quote.qrInfo.accountNumber),
      country: quote.qrInfo.country || env.gaian.country,
    },
    simulated: false,
  };
}

export function toPayoutView(
  quote: QuoteResponse,
  order: Order,
): PayoutView {
  const completed = order.status === OrderCompleted;
  const failed = ["FAILED", "CANCELLED", "EXPIRED"].includes(
    order.statusLabel?.toUpperCase() ?? "",
  );
  const statusLabel = order.statusLabel
    ? order.statusLabel.replaceAll("_", " ").toUpperCase()
    : String(order.status);

  return {
    payoutId: order.orderId,
    orderId: order.orderId,
    status: String(order.status),
    statusLabel,
    completed,
    phpAmount: order.fiatAmount.toFixed(2),
    fxRate: order.exchangeRate,
    settlementAmount: order.settlementAmount,
    settlementCurrency: "USDC",
    merchantOrBankName: displayBeneficiary(quote.qrInfo),
    simulated: false,
    steps: [
      { key: "parsed", label: "QR decoded", status: "done" },
      { key: "quoted", label: "PHP rate locked", status: "done" },
      { key: "ordered", label: "Gaian order placed", status: "done" },
      {
        key: "settled",
        label: failed ? "Settlement failed" : "PHP settled to wallet",
        status: completed ? "done" : failed ? "todo" : "current",
      },
    ],
  };
}
