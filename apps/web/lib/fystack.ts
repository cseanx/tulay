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

import { env } from "./env";
import { AppError } from "./errors";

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
      hint: "Set FYSTACK_API_KEY plus either FYSTACK_API_SECRET (HMAC) or FYSTACK_PRIVATE_KEY_PATH/_PEM (Ed25519), and FYSTACK_WORKSPACE_ID. Or keep TULAY_DEMO=1.",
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
    simulated: false,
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
  let resolvedWalletId = walletId;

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
    simulated: false,
    walletId: resolvedWalletId,
    assets: summaries,
    evidence: supported
      ? `Found ${stellarEvidence.length} Stellar-like asset(s) on the Fystack wallet.`
      : "No Stellar/XLM asset or Stellar address type was found in the Fystack wallet assets.",
    recommendation: supported
      ? "Confirm the deposit address and network id with Fystack before sending escrow USDC to it."
      : "Confirm Stellar support with Fystack. Until then, keep the Gaian prefund reconciliation path and label the settlement leg as simulated or off-chain.",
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
