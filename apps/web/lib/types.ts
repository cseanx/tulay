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
  simulated: boolean;
  unsignedXdr?: string;
  deployTxHash?: string;
  fundTxHash?: string;
};

export type QuoteView = {
  quoteId: string;
  fiatAmount: number;
  fiatCurrency: "PHP";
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
  simulated: boolean;
};

export type PayoutView = {
  payoutId: string;
  orderId: string;
  status: string;
  statusLabel: string;
  completed: boolean;
  phpAmount: string;
  fxRate: string;
  settlementAmount: string;
  settlementCurrency: "USDC";
  merchantOrBankName: string;
  simulated: boolean;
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
  simulated: boolean;
};

export type IntegrationHealth = {
  ok: boolean;
  demoMode: boolean;
  network: string;
  contractId: string | null;
  integrations: {
    trustlessWork: "live" | "demo" | "unconfigured";
    gaian: "live" | "demo" | "unconfigured";
    fystack: "live" | "demo" | "unconfigured";
    smartAccount: "live" | "demo" | "unconfigured";
    reflector: "live" | "demo" | "unconfigured";
  };
};

export type ApiError = {
  ok: false;
  error: string;
  code?: string;
  hint?: string;
};
