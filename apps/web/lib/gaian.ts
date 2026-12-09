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
import {
  corridorConfig,
  corridorFromCountry,
  isFiatCurrency,
  type CorridorCode,
  type FiatCurrency,
} from "./format";
import type { PayoutView, QuoteView } from "./types";

type OnChainQuoteRequest = QuoteRequest & { fromAddress: string };
type CashoutOrder = PlaceOrderResponse | PlacePrefundedOrderResponse;

export function isGaianConfigured(): boolean {
  return Boolean(env.gaian.apiKey && env.gaian.apiSecret && env.gaian.userId);
}

export function isOnChainStellarMode(): boolean {
  return env.gaian.settlementMode === "onchain";
}

export function isGaianRouteReady(): boolean {
  if (!isGaianConfigured()) return false;

  if (env.gaian.settlementMode === "onchain") {
    return Boolean(env.stellar.platformAddress && env.stellar.platformSecret);
  }

  return true;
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

export async function parseCashoutQr(
  qrString: string,
  country: CorridorCode = env.gaian.defaultCorridor,
): Promise<QRInfo> {
  const resolvedCountry = corridorFromCountry(country);
  const response = await client().parseQr({
    qrString,
    country: corridorConfig(resolvedCountry).country,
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
  amountLocal: number,
  country: CorridorCode = env.gaian.defaultCorridor,
): Promise<QuoteResponse> {
  const resolvedCountry = corridorFromCountry(country);
  const config = corridorConfig(resolvedCountry);

  if (!Number.isFinite(amountLocal) || amountLocal <= 0) {
    throw new AppError(
      `The ${config.currency} amount must be a positive number.`,
      {
        code: "INVALID_AMOUNT",
        status: 400,
      },
    );
  }

  if (env.gaian.settlementMode === "prefund") {
    const response = await client().quotePrefund({
      qrString,
      amount: amountLocal,
      country: config.country,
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
    amount: amountLocal,
    country: config.country,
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
    // PlacePrefundedOrderRequest only carries quoteId; the corridor is
    // already bound by quotePrefund and must not be re-specified here.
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
        hint: "Fund the platform Stellar account with testnet USDC or lower the local amount.",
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

export async function settleQr(
  qrString: string,
  amountLocal: number,
  country: CorridorCode = env.gaian.defaultCorridor,
  options?: { maxSettlementUsdc?: number },
) {
  const resolvedCountry = corridorFromCountry(country);
  const parsed = await parseCashoutQr(qrString, resolvedCountry);
  const quote = await quoteCashout(qrString, amountLocal, resolvedCountry);

  // Check the released-tranche budget before placing an order or signing.
  // The quote is the first point where the USDC settlement is known.
  if (
    options?.maxSettlementUsdc !== undefined &&
    Number(quote.settlementAmount) > options.maxSettlementUsdc
  ) {
    throw new AppError("The cash-out exceeds the released tranche.", {
      code: "TRANCH_EXCEEDED",
      status: 409,
      hint: `This tranche unlocked up to ${options.maxSettlementUsdc.toFixed(2)} USDC including Gaian fees. Lower the local amount or release another milestone.`,
    });
  }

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

function resolveFiatCurrency(
  value: string | undefined,
  fallback: FiatCurrency,
): FiatCurrency {
  const normalized = value?.toUpperCase();
  return isFiatCurrency(normalized) ? normalized : fallback;
}

export function toQuoteView(
  quote: QuoteResponse,
  country: CorridorCode = env.gaian.defaultCorridor,
): QuoteView {
  const corridor = corridorFromCountry(country);
  const config = corridorConfig(corridor);
  const fiatCurrency = resolveFiatCurrency(quote.fiatCurrency, config.currency);

  return {
    quoteId: quote.quoteId,
    corridor,
    fiatAmount: quote.fiatAmount,
    fiatCurrency,
    settlementAmount: quote.settlementAmount,
    settlementCurrency: "USDC",
    exchangeRate: quote.exchangeRate,
    protocolFeeUsd: quote.protocolFeeUsd,
    expiresAt: quote.expiresAt,
    qrInfo: {
      beneficiaryName: displayBeneficiary(quote.qrInfo),
      qrProvider: quote.qrInfo.qrProvider || config.rail,
      accountNumber: displayAccount(quote.qrInfo.accountNumber),
      country: quote.qrInfo.country || config.country,
    },
    simulated: false,
  };
}

export function toPayoutView(
  quote: QuoteResponse,
  order: Order,
  country: CorridorCode = env.gaian.defaultCorridor,
): PayoutView {
  const corridor = corridorFromCountry(country);
  const config = corridorConfig(corridor);
  const localCurrency = resolveFiatCurrency(
    order.fiatCurrency ?? quote.fiatCurrency,
    config.currency,
  );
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
    corridor,
    status: String(order.status),
    statusLabel,
    completed,
    localAmount: order.fiatAmount.toFixed(2),
    localCurrency,
    fxRate: order.exchangeRate,
    settlementAmount: order.settlementAmount,
    settlementCurrency: "USDC",
    merchantOrBankName: displayBeneficiary(quote.qrInfo),
    simulated: false,
    steps: [
      { key: "parsed", label: "QR decoded", status: "done" },
      {
        key: "quoted",
        label: `${localCurrency} rate locked`,
        status: "done",
      },
      { key: "ordered", label: "Gaian order placed", status: "done" },
      {
        key: "settled",
        label: failed
          ? "Settlement failed"
          : `${localCurrency} settled to wallet`,
        status: completed ? "done" : failed ? "todo" : "current",
      },
    ],
  };
}
