import { readFileSync } from "node:fs";

import {
  Environment,
  FystackSDK,
  LocalPrivateKeySigner,
  buildCanonicalString,
} from "@fystack/sdk";

const apiKey = process.env.FYSTACK_API_KEY;
const privateKeyPath = process.env.FYSTACK_PRIVATE_KEY_PATH;
const walletId = "9c63178b-aba7-4de1-a560-126c017107b6";
const assetId = "e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b"; // USDC on Stellar Testnet
const baseUrl = "https://api.enterprise-sandbox.fystack.io";

if (!apiKey || !privateKeyPath) {
  console.error("Missing FYSTACK_API_KEY / FYSTACK_PRIVATE_KEY_PATH.");
  process.exit(1);
}

const privateKeyPem = readFileSync(privateKeyPath, "utf8");
const signer = new LocalPrivateKeySigner(privateKeyPem);
const path = `/api/v1/wallets/${walletId}/asset/${assetId}`;
const timestamp = Math.floor(Date.now() / 1000).toString();
const canonical = buildCanonicalString({
  method: "PUT",
  path,
  timestamp,
  body: "",
});
const signature = await signer.sign(canonical);

const response = await fetch(`${baseUrl}${path}`, {
  method: "PUT",
  headers: {
    "ACCESS-API-KEY": apiKey,
    "ACCESS-TIMESTAMP": timestamp,
    "ACCESS-SIGN": signature,
  },
});

const body = await response.json().catch(() => null);
console.log("Add USDC response:", response.status, JSON.stringify(body, null, 2));

if (!response.ok) {
  process.exit(1);
}

const sdk = new FystackSDK({
  credentials: { apiKey, signer },
  environment: Environment.Sandbox,
  debug: false,
});
const assets = await sdk.getWalletAssets(walletId);
console.log(
  "Wallet assets:",
  JSON.stringify(
    assets.map((item) => ({
      symbol: item.asset.symbol,
      network: item.asset.network?.name,
      addressType: item.asset.address_type,
      depositAddress: item.deposit_address,
    })),
    null,
    2,
  ),
);
