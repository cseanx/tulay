"use client";

import type { PasskeyKit } from "passkey-kit";

export type PasskeySession = {
  contractId: string;
  keyId: string;
};

export function isPasskeyLiveConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PASSKEY_WALLET_WASM_HASH);
}

let cachedKit: PasskeyKit | null = null;

async function kit(): Promise<PasskeyKit> {
  if (cachedKit) return cachedKit;

  const { PasskeyKit } = await import("passkey-kit");
  const { IndexedDBStorage } = await import("passkey-kit/storage");

  const walletWasmHash =
    process.env.NEXT_PUBLIC_PASSKEY_WALLET_WASM_HASH ?? "";
  const rpcUrl =
    process.env.NEXT_PUBLIC_STELLAR_RPC_URL ??
    "https://soroban-testnet.stellar.org";
  const networkPassphrase =
    process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ??
    "Test SDF Network ; September 2015";

  if (!walletWasmHash) {
    throw new Error(
      "NEXT_PUBLIC_PASSKEY_WALLET_WASM_HASH is not set. Use the canonical testnet smart-wallet WASM hash from Passkey Kit.",
    );
  }

  cachedKit = new PasskeyKit({
    rpcUrl,
    networkPassphrase,
    walletWasmHash,
    rpId: process.env.NEXT_PUBLIC_PASSKEY_RP_ID || undefined,
    storage: new IndexedDBStorage(),
  });

  return cachedKit;
}

export async function createPasskeyWallet(
  userName = "Tuláy sender",
): Promise<PasskeySession> {
  const passkeyKit = await kit();
  const created = await passkeyKit.createWallet("Tuláy", userName);

  const response = await fetch("/api/remittance/wallet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ signedTx: created.signedTx }),
  });

  const payload = (await response.json()) as {
    ok?: boolean;
    hash?: string;
    error?: string;
    hint?: string;
  };

  if (!response.ok || !payload.hash) {
    throw new Error(
      payload.error ??
        payload.hint ??
        "The relayer did not return a deployment transaction hash.",
    );
  }

  await passkeyKit.confirmWalletCreation(created, payload.hash);
  const connected = await passkeyKit.connectWallet({
    keyId: created.keyIdBase64,
  });

  return {
    contractId: connected.contractId,
    keyId: connected.keyIdBase64,
  };
}

export async function connectPasskeyWallet(): Promise<PasskeySession> {
  const passkeyKit = await kit();
  const connected = await passkeyKit.connectWallet();

  return {
    contractId: connected.contractId,
    keyId: connected.keyIdBase64,
  };
}
