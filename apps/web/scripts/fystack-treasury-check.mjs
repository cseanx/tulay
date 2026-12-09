import { readFileSync } from "node:fs";

import {
  Environment,
  FystackSDK,
  LocalPrivateKeySigner,
} from "@fystack/sdk";
import { Horizon } from "@stellar/stellar-sdk";

const apiKey = process.env.FYSTACK_API_KEY;
const apiSecret = process.env.FYSTACK_API_SECRET;
const privateKeyPath = process.env.FYSTACK_PRIVATE_KEY_PATH;
const privateKeyPem = process.env.FYSTACK_PRIVATE_KEY_PEM?.replace(/\\n/g, "\n");
const walletId = process.env.FYSTACK_WALLET_ID;

if (!apiKey || (!apiSecret && !privateKeyPath && !privateKeyPem)) {
  console.error("Missing Fystack credentials in .env.local.");
  process.exit(1);
}

if (!walletId) {
  console.error("Missing FYSTACK_WALLET_ID in .env.local.");
  process.exit(1);
}

const credentials =
  privateKeyPem || privateKeyPath
    ? {
        apiKey,
        signer: new LocalPrivateKeySigner(
          privateKeyPem ?? readFileSync(privateKeyPath, "utf8"),
        ),
      }
    : { apiKey, apiSecret };

const sdk = new FystackSDK({
  credentials,
  workspaceId: process.env.FYSTACK_WORKSPACE_ID || undefined,
  environment:
    process.env.FYSTACK_ENV === "production"
      ? Environment.Production
      : Environment.Sandbox,
  debug: false,
});

const assets = await sdk.getWalletAssets(walletId);

const usdc = assets.find((item) => {
  const haystack = `${item.asset.symbol} ${item.asset.name} ${item.asset.network?.name ?? ""} ${item.asset.address_type}`.toLowerCase();
  return (
    item.asset.symbol.toUpperCase() === "USDC" &&
    (haystack.includes("stellar") || haystack.includes("xlm"))
  );
});

if (!usdc) {
  console.error("No Stellar USDC asset found on the Fystack wallet.");
  process.exit(1);
}

const horizon = new Horizon.Server(
  process.env.STELLAR_HORIZON_URL ?? "https://horizon-testnet.stellar.org",
);
const account = await horizon.loadAccount(usdc.deposit_address);
const issuer = process.env.USDC_ISSUER_TESTNET;
const balance = account.balances.find(
  (entry) =>
    entry.asset_type !== "native" &&
    entry.asset_code === "USDC" &&
    (!issuer || entry.asset_issuer === issuer),
);

const usdcBalance = balance ? Number(balance.balance) : 0;

console.log(
  JSON.stringify(
    {
      walletId,
      address: usdc.deposit_address,
      network: usdc.asset.network?.name ?? usdc.asset.network_id,
      assetId: usdc.asset.id,
      usdcBalance,
      custodyStatus: usdcBalance > 0 ? "MPC_VERIFIED" : "LIQUIDITY_SHORTFALL",
      checkedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);
