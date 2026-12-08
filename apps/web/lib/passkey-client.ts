"use client";

import type { SmartAccountKit } from "smart-account-kit";

export type SmartAccountSession = {
  contractId: string;
  credentialId: string;
};

let cachedKit: SmartAccountKit | null = null;

async function kit(): Promise<SmartAccountKit> {
  if (cachedKit) return cachedKit;

  const { SmartAccountKit, IndexedDBStorage } = await import(
    "smart-account-kit"
  );

  const rpcUrl =
    process.env.NEXT_PUBLIC_STELLAR_RPC_URL ??
    "https://soroban-testnet.stellar.org";
  const networkPassphrase =
    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ??
    "Test SDF Network ; September 2015";
  const accountWasmHash =
    process.env.NEXT_PUBLIC_SMART_ACCOUNT_WASM_HASH ??
    "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
  const webauthnVerifierAddress =
    process.env.NEXT_PUBLIC_WEBAUTHN_VERIFIER_ADDRESS ??
    "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F";
  const relayerUrl =
    process.env.NEXT_PUBLIC_SMART_ACCOUNT_RELAYER_URL ??
    "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev";

  cachedKit = new SmartAccountKit({
    rpcUrl,
    networkPassphrase,
    accountWasmHash,
    webauthnVerifierAddress,
    relayerUrl,
    rpName: "Tuláy",
    rpId: process.env.NEXT_PUBLIC_SMART_ACCOUNT_RP_ID || undefined,
    storage: new IndexedDBStorage(),
  });

  return cachedKit;
}

export async function createSmartAccountWallet(
  userName = "Tuláy sender",
): Promise<SmartAccountSession> {
  const smartAccountKit = await kit();
  const created = await smartAccountKit.createWallet("Tuláy", userName, {
    autoSubmit: true,
  });

  return {
    contractId: created.contractId,
    credentialId: created.credentialId,
  };
}

export async function connectSmartAccountWallet(): Promise<SmartAccountSession> {
  const smartAccountKit = await kit();
  const connected = await smartAccountKit.connectWallet({ prompt: true });

  if (!connected) {
    throw new Error(
      "No smart account session was found. Create a smart account first.",
    );
  }

  return {
    contractId: connected.contractId,
    credentialId: connected.credentialId,
  };
}
