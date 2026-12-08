import "server-only";

import { Keypair, Networks } from "@stellar/stellar-sdk";

function read(name: string, fallback = ""): string {
  return process.env[name]?.trim() || fallback;
}

const network = read("STELLAR_NETWORK", "testnet").toLowerCase();
const isTestnet = network !== "public" && network !== "mainnet";

const trustlessWorkApiKey = read("TRUSTLESS_WORK_API_KEY");
const gaianApiKey = read("GAIAN_API_KEY");
const gaianApiSecret = read("GAIAN_API_SECRET");
const gaianUserId = read("GAIAN_USER_ID");
const fystackApiKey = read("FYSTACK_API_KEY");
const fystackApiSecret = read("FYSTACK_API_SECRET");
const relayerUrl = read("OZ_RELAYER_URL");
const relayerApiKey = read("OZ_RELAYER_API_KEY");
const walletWasmHash = read(
  "PASSKEY_WALLET_WASM_HASH",
  read("NEXT_PUBLIC_PASSKEY_WALLET_WASM_HASH"),
);

const platformSecret = read("STELLAR_PLATFORM_SECRET");
let platformAddress = read("STELLAR_PLATFORM_ADDRESS");

if (!platformAddress && platformSecret) {
  try {
    platformAddress = Keypair.fromSecret(platformSecret).publicKey();
  } catch {
    platformAddress = "";
  }
}

const liveRequested = read("TULAY_DEMO", "1") === "0";
const hasAnyLiveCredential = Boolean(
  trustlessWorkApiKey || gaianApiKey || fystackApiKey,
);

export const isDemoMode = !liveRequested || !hasAnyLiveCredential;

export const env = {
  demoMode: isDemoMode,
  appName: read("NEXT_PUBLIC_APP_NAME", "Tuláy"),
  stellar: {
    network: isTestnet ? "testnet" : "public",
    rpcUrl: read("STELLAR_RPC_URL", "https://soroban-testnet.stellar.org"),
    networkPassphrase: isTestnet ? Networks.TESTNET : Networks.PUBLIC,
    bridgeContractId: read("TULAY_BRIDGE_CONTRACT_ID"),
    reflectorOracleContractId: read("REFLECTOR_ORACLE_CONTRACT_ID"),
    usdcSac: read(
      "USDC_SAC_TESTNET",
      "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    ),
    usdcIssuer: read(
      "USDC_ISSUER_TESTNET",
      "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
    ),
    platformAddress,
    platformSecret,
  },
  trustlessWork: {
    apiUrl: read("TRUSTLESS_WORK_API_URL", "https://beta.api.trustlesswork.com"),
    apiKey: trustlessWorkApiKey,
    platformFee: Number(read("TRUSTLESS_WORK_PLATFORM_FEE", "0")),
  },
  gaian: {
    apiKey: gaianApiKey,
    apiSecret: gaianApiSecret,
    userId: gaianUserId,
    environment: read("GAIAN_ENV", "sandbox") === "production" ? "production" : "sandbox",
    country: read("GAIAN_COUNTRY", "PH"),
    settlementMode: read("GAIAN_SETTLEMENT_MODE", "prefund"),
    settlementCurrency: read("GAIAN_SETTLEMENT_CURRENCY", "USDC"),
    sandboxFallback: read("GAIAN_SANDBOX_FALLBACK", "1") === "1",
  },
  fystack: {
    apiKey: fystackApiKey,
    apiSecret: fystackApiSecret,
    workspaceId: read("FYSTACK_WORKSPACE_ID"),
    environment: read("FYSTACK_ENV", "sandbox") === "production" ? "production" : "sandbox",
    sandboxFallback: read("FYSTACK_SANDBOX_FALLBACK", "1") === "1",
  },
  passkey: {
    relayerUrl,
    relayerApiKey,
    walletWasmHash,
    rpId: read("NEXT_PUBLIC_PASSKEY_RP_ID"),
  },
} as const;

export const integrationState = {
  trustlessWork:
    trustlessWorkApiKey && env.stellar.platformAddress
      ? ("live" as const)
      : isDemoMode
        ? ("demo" as const)
        : ("unconfigured" as const),
  gaian:
    gaianApiKey && gaianApiSecret && gaianUserId
      ? ("live" as const)
      : isDemoMode
        ? ("demo" as const)
        : ("unconfigured" as const),
  fystack:
    fystackApiKey && fystackApiSecret
      ? ("live" as const)
      : isDemoMode
        ? ("demo" as const)
        : ("unconfigured" as const),
  passkey:
    relayerUrl && relayerApiKey && walletWasmHash
      ? ("live" as const)
      : isDemoMode
        ? ("demo" as const)
        : ("unconfigured" as const),
  reflector:
    env.stellar.bridgeContractId && env.stellar.reflectorOracleContractId
      ? ("live" as const)
      : isDemoMode
        ? ("demo" as const)
        : ("unconfigured" as const),
};
