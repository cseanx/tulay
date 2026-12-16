import "server-only";

import { Horizon } from "@stellar/stellar-sdk";

import { env } from "./env";
import { AppError } from "./errors";

type HorizonBalance = {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
};

export type AccountBalances = {
  xlm: number;
  usdc: number;
};

function summarizeBalances(account: { balances: unknown }): AccountBalances {
  const balances = account.balances as HorizonBalance[];
  const xlm = Number(
    balances.find((entry) => entry.asset_type === "native")?.balance ?? "0",
  );
  const usdc = Number(
    balances.find(
      (entry) =>
        entry.asset_type !== "native" &&
        entry.asset_code === "USDC" &&
        entry.asset_issuer === env.stellar.usdcIssuer,
    )?.balance ?? "0",
  );

  return {
    xlm: Number.isFinite(xlm) ? xlm : 0,
    usdc: Number.isFinite(usdc) ? usdc : 0,
  };
}

function hasUsdcTrustline(account: { balances: unknown }): boolean {
  const balances = account.balances as HorizonBalance[];
  return balances.some(
    (entry) =>
      entry.asset_type !== "native" &&
      entry.asset_code === "USDC" &&
      entry.asset_issuer === env.stellar.usdcIssuer,
  );
}

export async function loadAccountBalances(
  address: string,
): Promise<AccountBalances> {
  const server = new Horizon.Server(env.stellar.horizonUrl);
  const account = await server.loadAccount(address);
  return summarizeBalances(account);
}

/**
 * Live-mode preflight for Trustless Work escrow creation. It fails with an
 * actionable error before any Trustless Work call when the platform treasury
 * cannot fund the escrow or the recipient cannot receive USDC.
 */
export async function assertLiveEscrowFunding(input: {
  totalUsdc: number;
  recipientAddress: string;
}): Promise<void> {
  if (!env.stellar.platformAddress) {
    throw new AppError("The platform signer address is not configured.", {
      code: "PLATFORM_SIGNER_MISSING",
      status: 503,
      hint: "Set STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET.",
    });
  }

  const server = new Horizon.Server(env.stellar.horizonUrl);

  let platformAccount;
  try {
    platformAccount = await server.loadAccount(env.stellar.platformAddress);
  } catch (error) {
    throw new AppError(
      "Could not load the platform signer account from Stellar testnet.",
      {
        code: "PLATFORM_ACCOUNT_UNAVAILABLE",
        status: 503,
        hint: "Check STELLAR_PLATFORM_ADDRESS and STELLAR_HORIZON_URL.",
        cause: error,
      },
    );
  }

  const platformBalances = summarizeBalances(platformAccount);
  if (platformBalances.usdc + 0.0000001 < input.totalUsdc) {
    throw new AppError(
      `The platform testnet wallet holds ${platformBalances.usdc.toFixed(2)} USDC, but funding this escrow needs ${input.totalUsdc.toFixed(2)} USDC.`,
      {
        code: "PLATFORM_INSUFFICIENT_USDC",
        status: 503,
        hint: "Use one of the small live presets, lower the milestone amounts, or top up the platform testnet account with USDC. Gaian cash-out is also paid from this platform wallet.",
      },
    );
  }

  let recipientAccount;
  try {
    recipientAccount = await server.loadAccount(input.recipientAddress);
  } catch (error) {
    throw new AppError(
      `Recipient ${input.recipientAddress.slice(0, 6)}…${input.recipientAddress.slice(-4)} is not a funded Stellar testnet account.`,
      {
        code: "RECIPIENT_NOT_FUNDED",
        status: 400,
        hint: "Use a funded G... testnet account with a USDC trustline, such as the pre-filled demo recipient.",
        cause: error,
      },
    );
  }

  if (!hasUsdcTrustline(recipientAccount)) {
    throw new AppError("The recipient has no testnet USDC trustline.", {
      code: "RECIPIENT_NO_USDC_TRUSTLINE",
      status: 400,
      hint: "Add a USDC trustline to the recipient G... account before creating a live escrow.",
    });
  }
}
