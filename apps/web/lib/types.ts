import type { CorridorCode, FiatCurrency } from "./format";

export type MilestoneInput = {
  description: string;
  amountUsdc: number;
};

export type EscrowMilestone = {
  index: number;
  description: string;
  amountUsdc: number;
  status: "pending" | "approved" | "released";
  receiver: string;
};

export type BridgeReceiptSummary = {
  receiptId: string;
  escrowId: string;
  txHash: string;
  explorerUrl: string | null;
  eventTopic: "tulay_lck";
  payoutRail: string;
  recordedAt: string;
  ledger?: number;
  oraclePrice?: string;
  oracleDecimals?: number;
};

export type EscrowView = {
  engagementId: string;
  contractId: string;
  title: string;
  description: string;
  sender: string;
  recipient: string;
  approver: string;
  totalUsdc: number;
  milestones: EscrowMilestone[];
  status: "deployed" | "funded" | "partially_released" | "released" | "awaiting_signature";
  createdAt: string;
  corridor?: CorridorCode;
  unsignedXdr?: string;
  deployTxHash?: string;
  fundTxHash?: string;
  bridgeReceipt?: BridgeReceiptSummary;
  bridgeReceiptError?: string;
};

export type QuoteView = {
  quoteId: string;
  corridor: CorridorCode;
  fiatAmount: number;
  fiatCurrency: FiatCurrency;
  settlementAmount: string;
  settlementCurrency: "USDC";
  exchangeRate: string;
  protocolFeeUsd: string;
  expiresAt: string;
  qrInfo: {
    beneficiaryName: string;
    qrProvider: string;
    accountNumber: string;
    country: string;
  };
};

export type PayoutView = {
  payoutId: string;
  orderId: string;
  corridor: CorridorCode;
  status: string;
  statusLabel: string;
  completed: boolean;
  localAmount: string;
  localCurrency: FiatCurrency;
  fxRate: string;
  settlementAmount: string;
  settlementCurrency: "USDC";
  merchantOrBankName: string;
  steps: Array<{
    key: "parsed" | "quoted" | "ordered" | "settled";
    label: string;
    status: "done" | "current" | "todo";
  }>;
};

export type ReceiptView = {
  escrowId: string;
  sender: string;
  recipient: string;
  usdcAmountStroops: string;
  usdcAmount: string;
  oraclePrice: string;
  oracleDecimals: number;
  oracleTimestamp: string;
  recordedAt: string;
  payoutRail: string;
  corridor?: CorridorCode;
  localAmount?: string;
  localCurrency?: FiatCurrency;
  txHash?: string;
  explorerUrl?: string | null;
  eventTopic?: string;
  oracleSource?: string;
  fystackSettlementId?: string | null;
};

export type ReleasedTranche = {
  escrowId: string;
  contractId: string;
  milestoneIndex: number;
  amountUsdc: number;
  releasedAt: string;
  txHash: string | null;
  explorerUrl: string | null;
  fystackSettlementId: string | null;
  custodyStatus: string;
  treasuryUsdc: number | null;
  /** Set while a cash-out is in flight so a retry cannot spend the tranche twice. */
  cashoutPending?: { startedAt: string } | null;
  cashout: {
    orderId: string;
    txHash: string | null;
    localAmount: string;
    localCurrency: FiatCurrency;
    corridor: CorridorCode;
    settledAt: string;
  } | null;
};

export type UnifiedReceipt = {
  escrowId: string | null;
  milestoneIndex: number | null;
  onChain: ReceiptView | null;
  release: {
    txHash: string | null;
    explorerUrl: string | null;
  } | null;
  fystackSettlementId: string | null;
  custodyStatus: string;
  gaian: {
    orderId: string;
    txHash: string | null;
    localAmount: string;
    localCurrency: FiatCurrency;
    fxRate: string;
    corridor: CorridorCode;
  };
  stellarExpertUrl: string | null;
  oracleSource: "Reflector SEP-40";
  generatedAt: string;
};

export type SavedEscrow = {
  escrow: EscrowView;
  released: number[];
};

export type IntegrationState = "live" | "unconfigured";

export type IntegrationHealth = {
  ok: boolean;
  database: "live" | "unconfigured" | "error";
  network: string;
  contractId: string | null;
  integrations: {
    trustlessWork: IntegrationState;
    gaian: IntegrationState;
    fystack: IntegrationState;
    smartAccount: IntegrationState;
    reflector: IntegrationState;
  };
};

export type ApiError = {
  ok: false;
  error: string;
  code?: string;
  hint?: string;
};
