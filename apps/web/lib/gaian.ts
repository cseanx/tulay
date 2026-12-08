import "server-only";

import {
  GaianClient,
  GaianError,
  OrderCompleted,
  isTerminal,
  type Order,
  type QRInfo,
  type QuoteResponse,
} from "@gaian-network/sdk";

import { env } from "./env";
import { AppError } from "./errors";
import type { PayoutView, QuoteView } from "./types";

export function isGaianConfigured(): boolean {
  return Boolean(env.gaian.apiKey && env.gaian.apiSecret && env.gaian.userId);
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

  if (env.gaian.settlementMode !== "prefund") {
    throw new AppError(
      "Tuláy currently uses Gaian's prefunded settlement flow because Gaian v2 does not list Stellar as a chain.",
      {
        code: "GAIAN_ONCHAIN_STELLAR_UNAVAILABLE",
        status: 501,
        hint: "Set GAIAN_SETTLEMENT_MODE=prefund and confirm prefund billing on the sandbox tenant.",
      },
    );
  }

  const response = await client().quotePrefund({
    qrString,
    amount: amountPhp,
    country: env.gaian.country,
    settlementCurrency: env.gaian.settlementCurrency,
    userId: env.gaian.userId,
  });

  if (!response.data) {
    throw new AppError("Gaian returned an empty quote.", {
      code: "GAIAN_EMPTY_QUOTE",
      status: 502,
    });
  }

  return response.data;
}

export async function placeCashoutOrder(quoteId: string) {
  const response = await client().placePrefundedOrder({ quoteId });

  if (!response.data) {
    throw new AppError("Gaian returned an empty prefunded order.", {
      code: "GAIAN_EMPTY_ORDER",
      status: 502,
    });
  }

  return response.data;
}

export async function waitForOrder(
  orderId: string,
  timeoutMs = 45_000,
): Promise<Order> {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const response = await client().getOrderStatus({ orderId });

    if (response.data) {
      if (isTerminal(response.data.status)) {
        return response.data;
      }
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
  const order = await placeCashoutOrder(quote.quoteId);
  const finalOrder = await waitForOrder(order.orderId);

  return {
    parsed,
    quote,
    order,
    finalOrder,
  };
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
      beneficiaryName: quote.qrInfo.beneficiaryName || "QR beneficiary",
      qrProvider: quote.qrInfo.qrProvider || "QR Ph",
      accountNumber: quote.qrInfo.accountNumber
        ? `•••• ${quote.qrInfo.accountNumber.slice(-4)}`
        : "••••",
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

  return {
    payoutId: order.orderId,
    orderId: order.orderId,
    status: String(order.status),
    statusLabel: order.statusLabel,
    completed,
    phpAmount: order.fiatAmount.toFixed(2),
    fxRate: order.exchangeRate,
    settlementAmount: order.settlementAmount,
    settlementCurrency: "USDC",
    merchantOrBankName: quote.qrInfo.beneficiaryName || "QR beneficiary",
    simulated: false,
    steps: [
      { key: "parsed", label: "QR decoded", status: "done" },
      { key: "quoted", label: "PHP rate locked", status: "done" },
      { key: "ordered", label: "Prefunded order placed", status: "done" },
      {
        key: "settled",
        label: failed ? "Settlement failed" : "PHP settled to wallet",
        status: completed ? "done" : failed ? "todo" : "current",
      },
    ],
  };
}
