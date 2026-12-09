import {
  DEFAULT_CORRIDOR,
  corridorConfig,
  type CorridorCode,
} from "./format";
import type {
  BridgeReceiptSummary,
  EscrowView,
  PayoutView,
  QuoteView,
  ReceiptView,
} from "./types";

export const DEMO_SENDER =
  "CBSI53OUVDKG2VPIPQSD3RMBMZYD4P43QNE3DXAKPSOOJQOUYL3WW2Y5";
export const DEMO_ESCROW_CONTRACT =
  "CB3BZRB35IL3EOFUXU6XFVTYKEFPAFIDVJYBUTHNQY7WDKESPUQP3OZ7";
export const DEMO_RECIPIENT =
  "GC5V4SCE6T77VRTTROYF7WRLPNSR35O5WRJ24TPIYWGZW4VOQTNUW26V";
export const DEMO_PLATFORM =
  "GBABIEOHAE4HW6444YQHYYSYK3YKOD5GL46P3RR6ZJY6PLQO2BYMNTJG";
export const DEMO_USDC_SAC =
  "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
export const DEMO_TX_HASH =
  "b1946ac92492d2347c6235b4d2611184a8d53f7a8e6e9b4f0c79a2b30e5c4f3a";
export const DEMO_RATE = 57.5;

/** A Philippine e-wallet QR-shaped payload for the demo scanner. */
export const DEMO_QR =
  "351CENTURY6006MAKATI62560014com.paymaya.qr0522WDCgPhz9nBDmiwXCC47XLe0708222859336304E411";

export const DEMO_MILESTONES = [
  { description: "Family support — first tranche", amountUsdc: 150 },
  { description: "Living costs and utilities", amountUsdc: 100 },
  { description: "Education — final tranche", amountUsdc: 50 },
];

/** Deterministic non-cryptographic hash so demo IDs never look like live hashes. */
function demoHash(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const out: string[] = [];
  const length = Math.max(1, seed.length);

  for (let i = 0; i < 64; i++) {
    const ch = seed.charCodeAt(i % length);
    h1 = Math.imul(h1 ^ ch, 16_777_619) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 2_246_822_519) >>> 0;
    const nibble = ((h1 ^ (h2 >>> (i % 24))) >>> (i % 28)) & 0xf;
    out.push(nibble.toString(16));
  }

  return out.join("");
}

function demoReference(prefix: string, seed: string): string {
  return `${prefix}_${demoHash(seed).slice(0, 24)}`;
}

export function demoBridgeReceipt(
  escrowId: string,
  corridor: CorridorCode = DEFAULT_CORRIDOR,
): BridgeReceiptSummary {
  return {
    receiptId: escrowId,
    escrowId,
    txHash: `sim_${demoHash(`receipt:${escrowId}`).slice(0, 56)}`,
    explorerUrl: null,
    eventTopic: "tulay_lck",
    payoutRail: corridorConfig(corridor).payoutRail,
    simulated: true,
    recordedAt: new Date().toISOString(),
    ledger: 0,
    oraclePrice: "100000000000000",
    oracleDecimals: 14,
  };
}

export function demoEscrow(input?: {
  title?: string;
  engagementId?: string;
  sender?: string;
  recipient?: string;
  corridor?: CorridorCode;
  milestones?: Array<{ description: string; amountUsdc: number }>;
}): EscrowView {
  const corridor = input?.corridor ?? DEFAULT_CORRIDOR;
  const milestones = (input?.milestones ?? DEMO_MILESTONES).map(
    (milestone, index) => ({
      index,
      description: milestone.description,
      amountUsdc: milestone.amountUsdc,
      status: "pending" as const,
      receiver: input?.recipient ?? DEMO_RECIPIENT,
    }),
  );

  const totalUsdc = milestones.reduce((sum, m) => sum + m.amountUsdc, 0);
  const engagementId = input?.engagementId ?? "tulay-demo-001";

  return {
    engagementId,
    contractId: DEMO_ESCROW_CONTRACT,
    title: input?.title ?? "Family support and education for Maria",
    description:
      "Passkey-authorized USDC milestone settlement with multi-corridor QR cash-out.",
    sender: input?.sender ?? DEMO_SENDER,
    recipient: input?.recipient ?? DEMO_RECIPIENT,
    approver: DEMO_PLATFORM,
    totalUsdc,
    milestones,
    status: "funded",
    createdAt: "2026-12-09T09:30:00.000Z",
    simulated: true,
    corridor,
    deployTxHash:
      "7c1e5b1a4cf0e0e8a2d1d8b5b9e4b0b7f4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5",
    fundTxHash:
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    bridgeReceipt: demoBridgeReceipt(engagementId, corridor),
  };
}

export function demoQuote(
  amountLocal: number,
  corridor: CorridorCode = DEFAULT_CORRIDOR,
): QuoteView {
  const config = corridorConfig(corridor);
  const safeAmount =
    Number.isFinite(amountLocal) && amountLocal > 0
      ? amountLocal
      : config.demoAmount;
  const settlement = safeAmount / config.indicativeRate;

  return {
    quoteId: demoReference("qt_demo", `${corridor}:${safeAmount}`),
    corridor,
    fiatAmount: safeAmount,
    fiatCurrency: config.currency,
    settlementAmount: settlement.toFixed(2),
    settlementCurrency: "USDC",
    exchangeRate: config.indicativeRate.toFixed(4),
    protocolFeeUsd: "1.50",
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    qrInfo: {
      beneficiaryName: config.beneficiary,
      qrProvider: config.provider,
      accountNumber: `•••• ${config.code}`,
      country: config.country,
    },
    simulated: true,
  };
}

export function demoPayout(
  amountLocal: number,
  corridor: CorridorCode = DEFAULT_CORRIDOR,
): PayoutView {
  const config = corridorConfig(corridor);
  const quote = demoQuote(amountLocal, corridor);

  return {
    payoutId: demoReference("payout_demo", `${corridor}:${quote.fiatAmount}`),
    orderId: demoReference("ord_demo", `${corridor}:${quote.fiatAmount}`),
    corridor,
    status: "20",
    statusLabel: "SIMULATED SANDBOX",
    completed: true,
    localAmount: quote.fiatAmount.toFixed(2),
    localCurrency: config.currency,
    fxRate: quote.exchangeRate,
    settlementAmount: quote.settlementAmount,
    settlementCurrency: "USDC",
    merchantOrBankName: `${config.beneficiary} · ${config.provider}`,
    simulated: true,
    steps: [
      { key: "parsed", label: "QR decoded", status: "done" },
      {
        key: "quoted",
        label: `${config.currency} rate locked`,
        status: "done",
      },
      { key: "ordered", label: "Gaian order placed", status: "done" },
      {
        key: "settled",
        label: `${config.currency} settled to wallet`,
        status: "done",
      },
    ],
  };
}

export function demoReceipt(
  escrowId?: string,
  amountUsdc = 300,
  corridor: CorridorCode = DEFAULT_CORRIDOR,
): ReceiptView {
  const config = corridorConfig(corridor);
  const safeAmount =
    Number.isFinite(amountUsdc) && amountUsdc > 0 ? amountUsdc : 300;
  const resolvedEscrowId = escrowId ?? "tulay-demo-001";

  return {
    escrowId: resolvedEscrowId,
    sender: DEMO_SENDER,
    recipient: DEMO_RECIPIENT,
    usdcAmountStroops: String(Math.round(safeAmount * 10_000_000)),
    usdcAmount: safeAmount.toFixed(2),
    oraclePrice: "100000000000000",
    oracleDecimals: 14,
    oracleTimestamp: "1796722100",
    recordedAt: "1796722200",
    payoutRail: config.payoutRail,
    simulated: true,
    corridor,
    localAmount: (safeAmount * config.indicativeRate).toFixed(2),
    localCurrency: config.currency,
    txHash: `sim_${demoHash(`receipt:${resolvedEscrowId}`).slice(0, 56)}`,
    explorerUrl: null,
    eventTopic: "tulay_lck",
    oracleSource: "Reflector SEP-40",
    fystackSettlementId: demoReference(
      "fst_sim",
      `${resolvedEscrowId}:0`,
    ),
  };
}

export function demoWalletSubmission() {
  return {
    success: true as const,
    hash: "f1d2c3b4a5968778695a4b3c2d1e0f1a2b3c4d5e6f708192a3b4c5d6e7f80912",
    simulated: true as const,
  };
}

export function demoRelease(input?: {
  escrowId?: string;
  milestoneIndex?: number;
  amountUsdc?: number;
}) {
  const escrowId = input?.escrowId ?? "tulay-demo-001";
  const milestoneIndex = input?.milestoneIndex ?? 0;

  return {
    success: true as const,
    txHash: `sim_${demoHash(`release:${escrowId}:${milestoneIndex}`).slice(0, 56)}`,
    releasedAt: new Date().toISOString(),
    fystackSettlementId: demoReference(
      "fst_sim",
      `${escrowId}:${milestoneIndex}`,
    ),
    custodyStatus: "SIMULATED SANDBOX",
    treasuryUsdc: 9.97,
    simulated: true as const,
  };
}

export function demoFystackProbe() {
  return {
    supported: true,
    simulated: true,
    walletId: "9c63178b-aba7-4de1-a560-126c017107b6",
    addressType: "mpc",
    assets: [
      {
        symbol: "XLM",
        name: "Stellar Lumens",
        network: "Stellar Testnet",
        chainId: 1002,
        isEvm: false,
        addressType: "stellar",
        depositAddress:
          "GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC",
      },
      {
        symbol: "USDC",
        name: "USD Coin (Stellar testnet)",
        network: "Stellar Testnet",
        chainId: 1002,
        isEvm: false,
        addressType: "stellar",
        depositAddress:
          "GCUN6RWFUOJ5UNQAYXZ4OMTYRJ4BHGA2KPUP5EUYGJTVRP3EXTYQGBFC",
      },
    ],
    evidence:
      "Fystack sandbox created a Stellar Testnet MPC wallet and activated a USDC trustline. A live escrow released 9.97 USDC to this wallet.",
    recommendation:
      "Use the Fystack Stellar wallet as the settlement receiver. The live proof is recorded in the README.",
  };
}
