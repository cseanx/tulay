import {
  Environment,
  FystackSDK,
  WalletPurpose,
  WalletType,
} from "@fystack/sdk";

const apiKey = process.env.FYSTACK_API_KEY;
const apiSecret = process.env.FYSTACK_API_SECRET;

if (!apiKey || !apiSecret) {
  console.error(
    "Missing FYSTACK_API_KEY / FYSTACK_API_SECRET. Add them to apps/web/.env.local first.",
  );
  process.exit(1);
}

const environment =
  process.env.FYSTACK_ENV === "production"
    ? Environment.Production
    : Environment.Sandbox;

const sdk = new FystackSDK({
  credentials: { apiKey, apiSecret },
  workspaceId: process.env.FYSTACK_WORKSPACE_ID || undefined,
  environment,
  debug: true,
});

console.log(`Fystack environment: ${environment}`);
console.log("Creating a test MPC wallet (this can take 7–15 seconds)…");

const wallet = await sdk.createWallet(
  {
    name: "Tulay Stellar probe",
    walletType: WalletType.MPC,
    walletPurpose: WalletPurpose.Payment,
  },
  true,
);

console.log(`Wallet: ${wallet.wallet_id} (${wallet.status})`);

const assets = await sdk.getWalletAssets(wallet.wallet_id);

const summaries = assets.map((item) => ({
  symbol: item.asset.symbol,
  name: item.asset.name,
  network: item.asset.network?.name ?? item.asset.network_id,
  chainId: item.asset.network?.chain_id ?? null,
  isEvm: item.asset.network?.is_evm ?? false,
  addressType: item.asset.address_type,
  depositAddress: item.deposit_address,
}));

console.log("Wallet assets:");
console.log(JSON.stringify(summaries, null, 2));

const stellar = summaries.filter((item) => {
  const haystack = `${item.symbol} ${item.name} ${item.network} ${item.addressType}`.toLowerCase();
  return (
    haystack.includes("stellar") ||
    haystack.includes("xlm") ||
    item.symbol.toUpperCase() === "XLM"
  );
});

console.log("");
if (stellar.length > 0) {
  console.log("STELLAR-LIKE ASSET FOUND:");
  console.log(JSON.stringify(stellar, null, 2));
  console.log(
    "Send this exact output to Fystack support and ask them to confirm the Stellar network id and deposit flow.",
  );
} else {
  console.log("NO STELLAR ASSET FOUND.");
  console.log(
    "Do not treat this wallet as a Stellar settlement account yet. Send this output to Fystack support and ask: does the hosted platform support Stellar MPC wallets and USDC on Stellar?",
  );
}
