import "server-only";

import { existsSync } from "node:fs";

import { Keypair, Networks } from "@stellar/stellar-sdk";

import { corridorFromCountry } from "./format";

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
const smartAccountWasmHash = read(
  "NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH",
  "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
);
const webauthnVerifierAddress = read(
  "NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS",
  "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
);
const smartAccountRelayerUrl = read(
  "NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL",
  "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev",
);

const platformSecret = read("STELLAR_PLATFORM_SECRET");
let platformAddress = read("STELLAR_PLATFORM_ADDRESS");

const sessionTtlDaysRaw = Number(read("AUTH_SESSION_TTL_DAYS", "7"));

if (!platformAddress && platformSecret) {
  try {
    platformAddress = Keypair.fromSecret(platformSecret).publicKey();
  } catch {
    platformAddress = "";
  }
}

export const env = {
  appName: read("NEXT_PUBLIC_APP_NAME", "Tuláy"),
  database: {
    url: read("DATABASE_URL"),
    directUrl: read("DATABASE_URL_UNPOOLED"),
  },
  auth: {
    // Stable public origin for WebAuthn verification. When empty, the request
    // origin is used (fine for localhost; set this in production).
    origin: read("AUTH_ORIGIN"),
    rpId: read("NEXT_PUBLIC_SMART_ACCOUNT_RP_ID"),
    sessionTtlDays:
      Number.isFinite(sessionTtlDaysRaw) && sessionTtlDaysRaw > 0 && sessionTtlDaysRaw <= 90
        ? sessionTtlDaysRaw
        : 7,
  },
  stellar: {
    network: isTestnet ? "testnet" : "public",
    explorerBase: isTestnet
      ? "https://stellar.expert/explorer/testnet"
      : "https://stellar.expert/explorer/public",
    rpcUrl: read("STELLAR_RPC_URL", "https://soroban-testnet.stellar.org"),
    horizonUrl: read(
      "STELLAR_HORIZON_URL",
      isTestnet
        ? "https://horizon-testnet.stellar.org"
        : "https://horizon.stellar.org",
    ),
    networkPassphrase: isTestnet ? Networks.TESTNET : Networks.PUBLIC,
    bridgeContractId: read(
      "TULAY_BRIDGE_CONTRACT_ID",
      "CCFJEXX6EU2ACDCMCFIMEW47B7XZWXG2CE2V6LZ5I2VOAMLSUAETVVTF",
    ),
    reflectorOracleContractId: read(
      "REFLECTOR_ORACLE_CONTRACT_ID",
      "CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63",
    ),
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
    adminAddress: read(
      "TRUSTLESS_WORK_ADMIN_ADDRESS",
      "GBABIEOHAE4HW6444YQHYYSYK3YKOD5GL46P3RR6ZJY6PLQO2BYMNTJG",
    ),
    disputeResolverAddress: read(
      "TRUSTLESS_WORK_DISPUTE_RESOLVER_ADDRESS",
      "GAPFAYIEUB5LZ6ZWHKJ5LOZ2FYMOKOKM2HNDUTEJKLSEGLYLJB4MNT6C",
    ),
  },
  gaian: {
    apiKey: gaianApiKey,
    apiSecret: gaianApiSecret,
    userId: gaianUserId,
    environment: read("GAIAN_ENV", "sandbox") === "production" ? "production" : "sandbox",
    country: read("GAIAN_COUNTRY", "PH"),
    defaultCorridor: corridorFromCountry(
      read("GAIAN_DEFAULT_CORRIDOR", read("GAIAN_COUNTRY", "PH")),
    ),
    settlementMode:
      read("GAIAN_SETTLEMENT_MODE", "onchain") === "prefund"
        ? ("prefund" as const)
        : ("onchain" as const),
    chainId: Number(read("GAIAN_STELLAR_CHAIN_ID", "148")),
    settlementCurrency: read("GAIAN_SETTLEMENT_CURRENCY", "USDC"),
  },
  fystack: {
    apiKey: fystackApiKey,
    apiSecret: fystackApiSecret,
    privateKeyPath: read("FYSTACK_PRIVATE_KEY_PATH"),
    privateKeyPem: read("FYSTACK_PRIVATE_KEY_PEM"),
    workspaceId: read("FYSTACK_WORKSPACE_ID"),
    walletId: read("FYSTACK_WALLET_ID"),
    environment: read("FYSTACK_ENV", "sandbox") === "production" ? "production" : "sandbox",
  },
  smartAccount: {
    accountWasmHash: smartAccountWasmHash,
    webauthnVerifierAddress,
    relayerUrl: smartAccountRelayerUrl,
    rpId: read("NEXT_PUBLIC_SMART_ACCOUNT_RP_ID"),
  },
} as const;

export const integrationState = {
  trustlessWork:
    trustlessWorkApiKey &&
    env.stellar.platformAddress &&
    env.stellar.platformSecret
      ? ("live" as const)
      : ("unconfigured" as const),
  gaian:
    gaianApiKey && gaianApiSecret && gaianUserId
      ? ("live" as const)
      : ("unconfigured" as const),
  fystack:
    fystackApiKey &&
    (fystackApiSecret ||
      env.fystack.privateKeyPem ||
      (env.fystack.privateKeyPath && existsSync(env.fystack.privateKeyPath)))
      ? ("live" as const)
      : ("unconfigured" as const),
  smartAccount:
    env.smartAccount.accountWasmHash &&
    env.smartAccount.webauthnVerifierAddress &&
    env.smartAccount.relayerUrl
      ? ("live" as const)
      : ("unconfigured" as const),
  reflector:
    env.stellar.bridgeContractId && env.stellar.reflectorOracleContractId
      ? ("live" as const)
      : ("unconfigured" as const),
  database: env.database.url ? ("live" as const) : ("unconfigured" as const),
};
