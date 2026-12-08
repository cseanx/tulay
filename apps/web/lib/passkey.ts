import "server-only";

import { PasskeyServer } from "passkey-kit/server";

import { env } from "./env";
import { AppError } from "./errors";

export function isPasskeyServerConfigured(): boolean {
  return Boolean(
    env.passkey.relayerUrl &&
      env.passkey.relayerApiKey &&
      env.passkey.walletWasmHash,
  );
}

let cachedServer: PasskeyServer | null = null;

function server(): PasskeyServer {
  if (!isPasskeyServerConfigured()) {
    throw new AppError("Passkey relayer is not configured.", {
      code: "PASSKEY_RELAYER_NOT_CONFIGURED",
      status: 503,
      hint: "Set OZ_RELAYER_URL, OZ_RELAYER_API_KEY and PASSKEY_WALLET_WASM_HASH, or keep TULAY_DEMO=1.",
    });
  }

  cachedServer ??= new PasskeyServer({
    networkPassphrase: env.stellar.networkPassphrase,
    rpcUrl: env.stellar.rpcUrl,
    relayer: {
      baseUrl: env.passkey.relayerUrl,
      apiKey: env.passkey.relayerApiKey,
    },
  });

  return cachedServer;
}

export async function submitPasskeyDeployment(signedTxXdr: string) {
  const result = await server().send(signedTxXdr);

  if (!result.success) {
    throw new AppError(
      `Passkey wallet deployment failed: ${result.error.message}`,
      {
        code: `PASSKEY_${result.error.code}`,
        status: 502,
        hint: "Check the canonical wallet WASM hash, the relayer key, and that the signed deploy XDR was not modified.",
        cause: result.error,
      },
    );
  }

  return {
    success: true as const,
    hash: result.hash,
    ledger: result.ledger,
    simulated: false as const,
  };
}
