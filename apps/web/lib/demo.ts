import type {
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
  { description: "Tuition — first tranche", amountUsdc: 150 },
  { description: "Groceries and utilities", amountUsdc: 100 },
  { description: "Tuition — final tranche", amountUsdc: 50 },
];

export function demoEscrow(input?: {
  title?: string;
  engagementId?: string;
  sender?: string;
  recipient?: string;
  milestones?: Array<{ description: string; amountUsdc: number }>;
}): EscrowView {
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

  return {
    engagementId: input?.engagementId ?? "tulay-demo-001",
    contractId: DEMO_ESCROW_CONTRACT,
    title: input?.title ?? "Tuition and family allowance for Maria",
    description:
      "Passkey-authorized USDC locked in a milestone escrow. Each tranche settles independently and cashes out to QR Ph.",
    sender: input?.sender ?? DEMO_SENDER,
    recipient: input?.recipient ?? DEMO_RECIPIENT,
    approver: DEMO_PLATFORM,
    totalUsdc,
    milestones,
    status: "funded",
    createdAt: "2026-12-08T09:30:00.000Z",
    simulated: true,
    deployTxHash:
      "7c1e5b1a4cf0e0e8a2d1d8b5b9e4b0b7f4b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5",
    fundTxHash:
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  };
}

export function demoQuote(amountPhp: number): QuoteView {
  const safeAmount = Number.isFinite(amountPhp) && amountPhp > 0 ? amountPhp : 17250;
  const settlement = safeAmount / DEMO_RATE;

  return {
    quoteId: `qt_demo_${Math.round(safeAmount)}`,
    fiatAmount: safeAmount,
    fiatCurrency: "PHP",
    settlementAmount: settlement.toFixed(2),
    settlementCurrency: "USDC",
    exchangeRate: DEMO_RATE.toFixed(4),
    protocolFeeUsd: "1.50",
    expiresAt: new Date(Date.now() + 120_000).toISOString(),
    qrInfo: {
      beneficiaryName: "Maria Santos",
      qrProvider: "Maya",
      accountNumber: "•••• 1234",
      country: "PH",
    },
    simulated: true,
  };
}

export function demoPayout(amountPhp: number): PayoutView {
  const quote = demoQuote(amountPhp);

  return {
    payoutId: `payout_demo_${Math.round(quote.fiatAmount)}`,
    orderId: `ord_demo_${Math.round(quote.fiatAmount)}`,
    status: "20",
    statusLabel: "COMPLETED",
    completed: true,
    phpAmount: quote.fiatAmount.toFixed(2),
    fxRate: quote.exchangeRate,
    settlementAmount: quote.settlementAmount,
    settlementCurrency: "USDC",
    merchantOrBankName: "Maria Santos · Maya",
    simulated: true,
    steps: [
      { key: "parsed", label: "QR decoded", status: "done" },
      { key: "quoted", label: "PHP rate locked", status: "done" },
      { key: "ordered", label: "Prefunded order placed", status: "done" },
      { key: "settled", label: "PHP settled to wallet", status: "done" },
    ],
  };
}

export function demoReceipt(
  escrowId?: string,
  amountUsdc = 300,
): ReceiptView {
  const safeAmount =
    Number.isFinite(amountUsdc) && amountUsdc > 0 ? amountUsdc : 300;

  return {
    escrowId: escrowId ?? "tulay-demo-001",
    sender: DEMO_SENDER,
    recipient: DEMO_RECIPIENT,
    usdcAmountStroops: String(Math.round(safeAmount * 10_000_000)),
    usdcAmount: safeAmount.toFixed(2),
    oraclePrice: "100000000000000",
    oracleDecimals: 14,
    oracleTimestamp: "1796722100",
    recordedAt: "1796722200",
    payoutRail: "QRPH",
    simulated: true,
  };
}

export function demoWalletSubmission() {
  return {
    success: true as const,
    hash: "f1d2c3b4a5968778695a4b3c2d1e0f1a2b3c4d5e6f708192a3b4c5d6e7f80912",
    simulated: true as const,
  };
}

export function demoRelease() {
  return {
    success: true as const,
    txHash:
      "9f8e7d6c5b4a39281706f5e4d3c2b1a09f8e7d6c5b4a39281706f5e4d3c2b1a0",
    releasedAt: new Date().toISOString(),
    simulated: true as const,
  };
}

export function demoFystackProbe() {
  return {
    supported: false,
    simulated: true,
    walletId: "demo-fystack-wallet",
    addressType: "mpc",
    assets: [
      {
        symbol: "USDC",
        name: "USD Coin",
        network: "Ethereum Sepolia",
        chainId: 11155111,
        isEvm: true,
        addressType: "evm",
        depositAddress: "0x8f3a2b1c9d4e5f60718293a4b5c6d7e8f9012345",
      },
      {
        symbol: "SOL",
        name: "Solana",
        network: "Solana Devnet",
        chainId: 101,
        isEvm: false,
        addressType: "sol",
        depositAddress: "9xQeWvG816bUx9EPjHmaT23yvVM5p1VQ3j7Z1s2K3L4M",
      },
    ],
    evidence:
      "The installed @fystack/sdk 0.2.0 only exposes EVM, Bitcoin, Solana and Tron address types. No Stellar address type is present in the SDK.",
    recommendation:
      "Confirm Stellar support with the Fystack team before treating the MPC wallet as a Stellar settlement account. Until then, keep the prefund reconciliation path and label it clearly.",
  };
}
