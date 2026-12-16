import "server-only";

import { readFileSync } from "node:fs";

import {
  Environment,
  FystackSDK,
  LocalPrivateKeySigner,
  WalletPurpose,
  WalletType,
  type APICredentials,
  type WalletAsset,
} from "@fystack/sdk";
import { Horizon } from "@stellar/stellar-sdk";

import { env } from "./env";
import { AppError } from "./errors";
import { fystackSettlementIdFor } from "./settlement-store";

export function isFystackConfigured(): boolean {
  return Boolean(
    env.fystack.apiKey &&
      (env.fystack.apiSecret ||
        env.fystack.privateKeyPath ||
        env.fystack.privateKeyPem),
  );
}

function resolvePrivateKeyPem(): string | null {
  if (env.fystack.privateKeyPem) {
    return env.fystack.privateKeyPem.replace(/\\n/g, "\n");
  }

  if (env.fystack.privateKeyPath) {
    try {
      return readFileSync(env.fystack.privateKeyPath, "utf8");
    } catch (error) {
      throw new AppError("Could not read the Fystack Ed25519 private key.", {
        code: "FYSTACK_PRIVATE_KEY_UNREADABLE",
        status: 503,
        hint: `Check FYSTACK_PRIVATE_KEY_PATH (${env.fystack.privateKeyPath}).`,
        cause: error,
      });
    }
  }

  return null;
}

function credentials(): APICredentials {
  const privateKeyPem = resolvePrivateKeyPem();

  if (privateKeyPem) {
    return {
      apiKey: env.fystack.apiKey,
      signer: new LocalPrivateKeySigner(privateKeyPem),
    };
  }

  return {
    apiKey: env.fystack.apiKey,
    apiSecret: env.fystack.apiSecret,
  };
}

let cachedSdk: FystackSDK | null = null;

export function fystackSdk(): FystackSDK {
  if (!isFystackConfigured()) {
    throw new AppError("Fystack sandbox credentials are not configured.", {
      code: "FYSTACK_NOT_CONFIGURED",
      status: 503,
      hint: "Set FYSTACK_API_KEY plus either FYSTACK_API_SECRET (HMAC) or FYSTACK_PRIVATE_KEY_PATH/_PEM (Ed25519), and FYSTACK_WORKSPACE_ID.",
    });
  }

  cachedSdk ??= new FystackSDK({
    credentials: credentials(),
    workspaceId: env.fystack.workspaceId || undefined,
    environment:
      env.fystack.environment === "production"
        ? Environment.Production
        : Environment.Sandbox,
    debug: false,
  });

  return cachedSdk;
}

export async function createMpcWallet(name: string) {
  const result = await fystackSdk().createWallet(
    {
      name,
      walletType: WalletType.MPC,
      walletPurpose: WalletPurpose.Payment,
    },
    true,
  );

  return {
    walletId: result.wallet_id,
    status: result.status,
  };
}

type AssetSummary = {
  symbol: string;
  name: string;
  network: string;
  chainId: number | null;
  isEvm: boolean;
  addressType: string;
  depositAddress: string;
};

function summarizeAsset(asset: WalletAsset): AssetSummary {
  const detail = asset.asset;
  const network = detail.network;

  return {
    symbol: detail.symbol,
    name: detail.name,
    network: network?.name ?? detail.network_id,
    chainId: network?.chain_id ?? null,
    isEvm: network?.is_evm ?? false,
    addressType: detail.address_type,
    depositAddress: asset.deposit_address,
  };
}

export async function probeStellarSupport(walletId?: string) {
  // Prefer the configured treasury wallet. Only create a probe wallet when
  // neither the caller nor the environment names an existing wallet.
  let resolvedWalletId = walletId || env.fystack.walletId || undefined;

  if (!resolvedWalletId) {
    const wallet = await createMpcWallet("Tuláy Stellar probe");
    resolvedWalletId = wallet.walletId;
  }

  const assets = await fystackSdk().getWalletAssets(resolvedWalletId);
  const summaries = assets.map(summarizeAsset);

  const stellarEvidence = summaries.filter((asset) => {
    const haystack = [
      asset.symbol,
      asset.name,
      asset.network,
      asset.addressType,
    ]
      .join(" ")
      .toLowerCase();

    return (
      haystack.includes("stellar") ||
      haystack.includes("xlm") ||
      asset.symbol.toUpperCase() === "XLM"
    );
  });

  const supported = stellarEvidence.length > 0;

  return {
    supported,
    walletId: resolvedWalletId,
    assets: summaries,
    evidence: supported
      ? `Found ${stellarEvidence.length} Stellar-like asset(s) on the Fystack wallet.`
      : "No Stellar/XLM asset or Stellar address type was found in the Fystack wallet assets.",
    recommendation: supported
      ? "Confirm the deposit address and network id with Fystack before sending escrow USDC to it."
      : "Confirm Stellar support with Fystack before treating this wallet as a Stellar settlement account.",
  };
}

export type FystackLiquidity = {
  walletId: string;
  address: string | null;
  usdcBalance: number | null;
  stellarSupported: boolean;
  assets: AssetSummary[];
};

type HorizonBalance = {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
};

/**
 * Reads the MPC wallet's Stellar USDC balance from Horizon. This is the
 * liquidity check used when a milestone tranche is released: the escrow can
 * only cash out if the Fystack treasury can cover the tranche.
 */
export async function getTreasuryLiquidity(
  walletId = env.fystack.walletId,
): Promise<FystackLiquidity> {
  if (!walletId) {
    throw new AppError("FYSTACK_WALLET_ID is not configured.", {
      code: "FYSTACK_WALLET_ID_MISSING",
      status: 503,
      hint: "Add the Fystack MPC wallet ID to .env.local. The probe panel shows the current wallet ID.",
    });
  }

  const assets = await fystackSdk().getWalletAssets(walletId);
  const summaries = assets.map(summarizeAsset);

  const stellarSupported = summaries.some((asset) => {
    const haystack = [
      asset.symbol,
      asset.name,
      asset.network,
      asset.addressType,
    ]
      .join(" ")
      .toLowerCase();

    return (
      haystack.includes("stellar") ||
      haystack.includes("xlm") ||
      asset.symbol.toUpperCase() === "XLM"
    );
  });

  const usdcAsset = assets.find((asset) => {
    const network = asset.asset.network;
    return (
      asset.asset.symbol.toUpperCase() === "USDC" &&
      network?.is_evm === false
    );
  });

  const address = usdcAsset?.deposit_address ?? null;
  let usdcBalance: number | null = null;

  if (address) {
    try {
      const server = new Horizon.Server(env.stellar.horizonUrl);
      const account = await server.loadAccount(address);
      const balance = (account.balances as HorizonBalance[]).find(
        (entry) =>
          entry.asset_type !== "native" &&
          entry.asset_code === "USDC" &&
          entry.asset_issuer === env.stellar.usdcIssuer,
      );
      usdcBalance = balance ? Number(balance.balance) : 0;
    } catch {
      usdcBalance = null;
    }
  }

  return {
    walletId,
    address,
    usdcBalance,
    stellarSupported,
    assets: summaries,
  };
}

export type FystackSettlementRecord = {
  fystackSettlementId: string;
  custodyStatus: string;
  treasuryUsdc: number | null;
  walletId: string | null;
  walletAddress: string | null;
  checkedAt: string;
};

/**
 * Idempotent custody record for a released tranche. The ID is deterministic
 * from escrowId + milestoneIndex, so retries never create a second record.
 */
export async function recordFystackSettlement(input: {
  escrowId: string;
  milestoneIndex: number;
  amountUsdc: number;
}): Promise<FystackSettlementRecord> {
  const fystackSettlementId = fystackSettlementIdFor(
    input.escrowId,
    input.milestoneIndex,
  );

  if (!isFystackConfigured()) {
    throw new AppError("Fystack credentials are not configured.", {
      code: "FYSTACK_NOT_CONFIGURED",
      status: 503,
      hint: "Set FYSTACK_API_KEY and FYSTACK_API_SECRET or an Ed25519 private key, then retry.",
    });
  }

  if (!env.fystack.walletId) {
    throw new AppError("FYSTACK_WALLET_ID is not configured.", {
      code: "FYSTACK_WALLET_ID_MISSING",
      status: 503,
      hint: "Add the Fystack MPC wallet ID to the host environment, then retry.",
    });
  }

  const liquidity = await getTreasuryLiquidity(env.fystack.walletId);
  // Trustless Work releases the milestone net of its platform fee.
  const covered =
    liquidity.usdcBalance !== null &&
    liquidity.usdcBalance >= input.amountUsdc * 0.99;

  return {
    fystackSettlementId,
    custodyStatus: !liquidity.stellarSupported
      ? "STELLAR_UNCONFIRMED"
      : covered
        ? "MPC_VERIFIED"
        : "LIQUIDITY_SHORTFALL",
    treasuryUsdc: liquidity.usdcBalance,
    walletId: liquidity.walletId,
    walletAddress: liquidity.address,
    checkedAt: new Date().toISOString(),
  };
}

export async function requestSettlement(input: {
  walletId: string;
  assetId?: string;
  network?: string;
  amountUsdc: number;
  recipientAddress: string;
  idempotencyKey?: string;
}) {
  if (!Number.isFinite(input.amountUsdc) || input.amountUsdc <= 0) {
    throw new AppError("Settlement amount must be positive.", {
      code: "INVALID_AMOUNT",
      status: 400,
    });
  }

  const withdrawal = await fystackSdk().requestWithdrawal(
    input.walletId,
    {
      assetId: input.assetId,
      network: input.network,
      asset: input.assetId ? undefined : "USDC",
      amount: input.amountUsdc.toFixed(2),
      recipientAddress: input.recipientAddress,
      notes: "Tuláy milestone settlement",
    },
    {
      idempotencyKey: input.idempotencyKey ?? crypto.randomUUID(),
    },
  );

  return withdrawal;
}

export async function getSettlementStatus(
  walletId: string,
  withdrawalId: string,
) {
  return fystackSdk().getWithdrawalStatus(walletId, withdrawalId);
}
