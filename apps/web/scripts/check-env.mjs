/**
 * Validates the host environment for the live Stellar testnet app.
 * Usage: npm run check:env
 * Values are never printed, only presence/shape checks.
 */
import { existsSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";

const read = (name) => (process.env[name] ?? "").trim();

const results = [];
const pass = (label) => results.push({ ok: true, label });
const fail = (label, hint) => results.push({ ok: false, label, hint });

function requireAll(label, keys) {
  const missing = keys.filter((key) => !read(key));
  if (missing.length === 0) {
    pass(label);
  } else {
    fail(label, `Missing: ${missing.join(", ")}`);
  }
}

// Network / contracts
const network = (read("STELLAR_NETWORK") || "testnet").toLowerCase();
if (network === "public" || network === "mainnet") {
  fail("Stellar network", "This app is configured for Stellar testnet; set STELLAR_NETWORK=testnet.");
} else {
  pass("Stellar network (testnet)");
}
requireAll("Stellar RPC / Horizon", ["STELLAR_RPC_URL", "STELLAR_HORIZON_URL"]);
requireAll("TulayBridge + Reflector + USDC contracts", [
  "TULAY_BRIDGE_CONTRACT_ID",
  "REFLECTOR_ORACLE_CONTRACT_ID",
  "USDC_SAC_TESTNET",
  "USDC_ISSUER_TESTNET",
]);

// Platform signer
const platformAddress = read("STELLAR_PLATFORM_ADDRESS");
const platformSecret = read("STELLAR_PLATFORM_SECRET");
if (!platformAddress || !platformSecret) {
  fail("Stellar platform signer", "Set STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET.");
} else {
  try {
    const derived = Keypair.fromSecret(platformSecret).publicKey();
    if (derived !== platformAddress) {
      fail("Stellar platform signer", "STELLAR_PLATFORM_SECRET does not match STELLAR_PLATFORM_ADDRESS.");
    } else {
      pass("Stellar platform signer");
    }
  } catch {
    fail("Stellar platform signer", "STELLAR_PLATFORM_SECRET is not a valid Stellar secret key.");
  }
}

// Trustless Work
requireAll("Trustless Work V2", [
  "TRUSTLESS_WORK_API_KEY",
  "TRUSTLESS_WORK_ADMIN_ADDRESS",
  "TRUSTLESS_WORK_DISPUTE_RESOLVER_ADDRESS",
]);

// Gaian
requireAll("Gaian QR settlement", ["GAIAN_API_KEY", "GAIAN_API_SECRET", "GAIAN_USER_ID"]);

// Fystack
requireAll("Fystack API + wallet", ["FYSTACK_API_KEY", "FYSTACK_WALLET_ID"]);
const fystackSignerReady = Boolean(
  read("FYSTACK_API_SECRET") ||
    read("FYSTACK_PRIVATE_KEY_PEM") ||
    (read("FYSTACK_PRIVATE_KEY_PATH") && existsSync(read("FYSTACK_PRIVATE_KEY_PATH"))),
);
if (fystackSignerReady) {
  pass("Fystack request signer");
} else {
  fail(
    "Fystack request signer",
    "Set FYSTACK_API_SECRET, FYSTACK_PRIVATE_KEY_PEM, or a readable FYSTACK_PRIVATE_KEY_PATH.",
  );
}

// Stage access
if (read("TULAY_STAGE_ACCESS_CODE").length >= 8) {
  pass("Stage access code");
} else {
  fail("Stage access code", "Set TULAY_STAGE_ACCESS_CODE to at least 8 characters.");
}

// Smart account public config
requireAll("Smart Account Kit public config", [
  "NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH",
  "NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS",
  "NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL",
]);

// Removed demo flags should not linger
if (read("TULAY_DEMO") || read("NEXT_PUBLIC_TULAY_DEMO")) {
  fail(
    "Legacy demo flags",
    "Remove TULAY_DEMO and NEXT_PUBLIC_TULAY_DEMO; the app is live-testnet only.",
  );
} else {
  pass("No legacy demo flags");
}

let failed = 0;
for (const result of results) {
  if (result.ok) {
    console.log(`  ok  ${result.label}`);
  } else {
    failed += 1;
    console.log(` FAIL ${result.label} — ${result.hint}`);
  }
}

if (failed > 0) {
  console.error(`\nHost environment check failed (${failed} issue${failed === 1 ? "" : "s"}).`);
  process.exit(1);
}

console.log("\nHost environment is ready for live Stellar testnet.");
