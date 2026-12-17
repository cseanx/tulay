"use client";

import type { SmartAccountKit } from "smart-account-kit";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/browser";

export type AuthClientUser = {
  id: string;
  smartAccountId: string;
  displayName: string;
};

export type StepUpActionRequest =
  | {
      action: "release";
      contractId: string;
      escrowId?: string;
      milestoneIndex: number;
    }
  | {
      action: "cashout";
      qrString: string;
      amountLocal: number;
      country: string;
      escrowId?: string;
      milestoneIndex?: number;
    };

let cachedKit: SmartAccountKit | null = null;
let pendingRegistrationOptions: PublicKeyCredentialCreationOptionsJSON | null =
  null;

function hasPasskeySupport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.credentials)
  );
}

export function browserSupportsPasskeys(): boolean {
  return hasPasskeySupport();
}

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
  const relayerUrl = "/api/relayer";

  cachedKit = new SmartAccountKit({
    rpcUrl,
    networkPassphrase,
    accountWasmHash,
    webauthnVerifierAddress,
    relayerUrl,
    rpName: "Tuláy",
    rpId: process.env.NEXT_PUBLIC_SMART_ACCOUNT_RP_ID || undefined,
    storage: new IndexedDBStorage(),
    webAuthn: {
      startRegistration: async ({ optionsJSON }) => {
        const { startRegistration } = await import(
          "@simplewebauthn/browser"
        );
        const options = pendingRegistrationOptions ?? optionsJSON;
        const response = await startRegistration({ optionsJSON: options });
        return response as unknown as RegistrationResponseJSON;
      },
      startAuthentication: async ({ optionsJSON }) => {
        const { startAuthentication } = await import(
          "@simplewebauthn/browser"
        );
        const response = await startAuthentication({ optionsJSON });
        return response as unknown as AuthenticationResponseJSON;
      },
    },
  });

  return cachedKit;
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => null)) as
    | { error?: string; hint?: string }
    | null;
  return (
    [payload?.error, payload?.hint].filter(Boolean).join(" — ") || fallback
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function registerPasskeyAccount(
  displayName: string,
): Promise<AuthClientUser> {
  if (!hasPasskeySupport()) {
    throw new Error(
      "This browser does not support passkeys. Use a recent Chrome, Safari, Edge or Firefox with a platform authenticator.",
    );
  }

  const startResponse = await fetch("/api/auth/register/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ displayName }),
  });
  if (!startResponse.ok) {
    throw new Error(
      await readApiError(startResponse, "Could not start passkey registration."),
    );
  }

  const startPayload = (await startResponse.json()) as {
    challengeId?: string;
    optionsJSON?: PublicKeyCredentialCreationOptionsJSON;
  };
  if (!startPayload.challengeId || !startPayload.optionsJSON) {
    throw new Error("The server returned an incomplete registration challenge.");
  }

  const smartAccountKit = await kit();
  pendingRegistrationOptions = startPayload.optionsJSON;

  let created;
  try {
    created = await smartAccountKit.createWallet("Tuláy", displayName, {
      autoSubmit: true,
    });
  } finally {
    pendingRegistrationOptions = null;
  }

  if (!created.submitResult) {
    throw new Error(
      "The smart account deployment did not return a transaction result.",
    );
  }
  if (!created.submitResult.success) {
    throw new Error(
      created.submitResult.error?.message ??
        "The smart account deployment failed on testnet.",
    );
  }

  const publicKey = toBase64Url(created.publicKey);
  const finishResponse = await fetch("/api/auth/register/finish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      challengeId: startPayload.challengeId,
      response: created.rawResponse,
      contractId: created.contractId,
      deploymentTxHash: created.submitResult.hash,
      publicKey,
    }),
  });

  const finishPayload = (await finishResponse.json().catch(() => null)) as {
    ok?: boolean;
    user?: AuthClientUser;
    error?: string;
    hint?: string;
  } | null;

  if (!finishResponse.ok || !finishPayload?.ok || !finishPayload.user) {
    throw new Error(
      [finishPayload?.error, finishPayload?.hint].filter(Boolean).join(" — ") ||
        "Passkey account registration could not be verified.",
    );
  }

  return finishPayload.user;
}

export async function signInWithPasskey(): Promise<AuthClientUser> {
  if (!hasPasskeySupport()) {
    throw new Error(
      "This browser does not support passkeys. Use a recent Chrome, Safari, Edge or Firefox with a platform authenticator.",
    );
  }

  const startResponse = await fetch("/api/auth/login/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!startResponse.ok) {
    throw new Error(
      await readApiError(startResponse, "Could not start passkey sign-in."),
    );
  }

  const startPayload = (await startResponse.json()) as {
    challengeId?: string;
    optionsJSON?: PublicKeyCredentialRequestOptionsJSON;
  };
  if (!startPayload.challengeId || !startPayload.optionsJSON) {
    throw new Error("The server returned an incomplete sign-in challenge.");
  }

  const { startAuthentication } = await import("@simplewebauthn/browser");
  const assertion = await startAuthentication({
    optionsJSON: startPayload.optionsJSON,
  });

  const finishResponse = await fetch("/api/auth/login/finish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      challengeId: startPayload.challengeId,
      response: assertion,
    }),
  });

  const finishPayload = (await finishResponse.json().catch(() => null)) as {
    ok?: boolean;
    user?: AuthClientUser;
    error?: string;
    hint?: string;
  } | null;

  if (!finishResponse.ok || !finishPayload?.ok || !finishPayload.user) {
    throw new Error(
      [finishPayload?.error, finishPayload?.hint].filter(Boolean).join(" — ") ||
        "Passkey sign-in was not accepted.",
    );
  }

  return finishPayload.user;
}

/**
 * Prompts the signed-in user's passkey for a fresh assertion bound to one
 * concrete release or cash-out action, and returns the single-use grant token
 * that the action endpoint must verify.
 */
export async function confirmActionWithPasskey(
  request: StepUpActionRequest,
): Promise<string> {
  if (!hasPasskeySupport()) {
    throw new Error(
      "This browser does not support passkeys. Use a recent Chrome, Safari, Edge or Firefox with a platform authenticator.",
    );
  }

  const startResponse = await fetch("/api/auth/step-up/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!startResponse.ok) {
    throw new Error(
      await readApiError(startResponse, "Could not start passkey confirmation."),
    );
  }

  const startPayload = (await startResponse.json()) as {
    challengeId?: string;
    optionsJSON?: PublicKeyCredentialRequestOptionsJSON;
  };
  if (!startPayload.challengeId || !startPayload.optionsJSON) {
    throw new Error("The server returned an incomplete confirmation challenge.");
  }

  const { startAuthentication } = await import("@simplewebauthn/browser");
  let assertion: AuthenticationResponseJSON;
  try {
    assertion = await startAuthentication({
      optionsJSON: startPayload.optionsJSON,
    });
  } catch (error) {
    throw new Error(
      error instanceof Error && error.message
        ? error.message
        : "Passkey confirmation was cancelled.",
    );
  }

  const finishResponse = await fetch("/api/auth/step-up/finish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      challengeId: startPayload.challengeId,
      response: assertion,
    }),
  });

  const finishPayload = (await finishResponse.json().catch(() => null)) as {
    ok?: boolean;
    stepUpToken?: string;
    error?: string;
    hint?: string;
  } | null;

  if (!finishResponse.ok || !finishPayload?.ok || !finishPayload.stepUpToken) {
    throw new Error(
      [finishPayload?.error, finishPayload?.hint].filter(Boolean).join(" — ") ||
        "Passkey confirmation was not accepted.",
    );
  }

  return finishPayload.stepUpToken;
}

export async function signOut(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
}

export async function fetchSessionUser(): Promise<AuthClientUser | null> {
  const response = await fetch("/api/auth/me", { cache: "no-store" });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    user?: AuthClientUser;
  } | null;
  return payload?.ok && payload.user ? payload.user : null;
}
