import "server-only";

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
  RegistrationResponseJSON,
  WebAuthnCredential,
} from "@simplewebauthn/server";
import {
  cose,
  decodeCredentialPublicKey,
} from "@simplewebauthn/server/helpers";

import { AppError } from "../errors";
import { encodeBase64Url } from "./crypto";

const WEBAUTHN_TIMEOUT_MS = 5 * 60 * 1000;

export async function buildRegistrationOptions(input: {
  rpId: string;
  rpName: string;
  displayName: string;
}): Promise<Awaited<ReturnType<typeof generateRegistrationOptions>>> {
  return generateRegistrationOptions({
    rpName: input.rpName,
    rpID: input.rpId,
    userName: input.displayName,
    userDisplayName: input.displayName,
    timeout: WEBAUTHN_TIMEOUT_MS,
    attestationType: "none",
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    supportedAlgorithmIDs: [-7],
  });
}

export async function buildAuthenticationOptions(input: {
  rpId: string;
  allowCredentials?: Array<{
    id: string;
    transports?: AuthenticatorTransportFuture[];
  }>;
}): Promise<Awaited<ReturnType<typeof generateAuthenticationOptions>>> {
  return generateAuthenticationOptions({
    rpID: input.rpId,
    // Empty allowCredentials lets the browser offer discoverable passkeys.
    // Step-up passes the signed-in user's credentials explicitly.
    allowCredentials: input.allowCredentials ?? [],
    userVerification: "required",
    timeout: WEBAUTHN_TIMEOUT_MS,
  });
}

export function coseToUncompressedP256(publicKey: Uint8Array): Uint8Array {
  const key = decodeCredentialPublicKey(
    Uint8Array.from(publicKey) as Uint8Array<ArrayBuffer>,
  );
  if (!cose.isCOSEPublicKeyEC2(key)) {
    throw new Error("Credential public key is not an EC2 COSE key");
  }
  if (key.get(cose.COSEKEYS.kty) !== cose.COSEKTY.EC2) {
    throw new Error("Credential public key is not an EC2 key");
  }
  if (key.get(cose.COSEKEYS.crv) !== cose.COSECRV.P256) {
    throw new Error("Credential public key is not on the P-256 curve");
  }
  if (key.get(cose.COSEKEYS.alg) !== cose.COSEALG.ES256) {
    throw new Error("Credential public key algorithm is not ES256");
  }

  const x = key.get(cose.COSEKEYS.x);
  const y = key.get(cose.COSEKEYS.y);
  if (!x || !y || x.length !== 32 || y.length !== 32) {
    throw new Error("Credential public key coordinates are malformed");
  }

  return Uint8Array.from([0x04, ...x, ...y]);
}

export type VerifiedPasskeyRegistration = {
  credentialId: string;
  /** Base64url COSE public key for WebAuthn assertion verification. */
  credentialPublicKey: string;
  /** Base64url 65-byte uncompressed P-256 key for the smart account signer. */
  secp256r1PublicKey: string;
  counter: number;
  transports: AuthenticatorTransportFuture[] | null;
  deviceType: string;
  backedUp: boolean;
};

export async function verifyPasskeyRegistration(input: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRPID: string;
}): Promise<VerifiedPasskeyRegistration> {
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: input.response,
      expectedChallenge: input.expectedChallenge,
      expectedOrigin: input.expectedOrigin,
      expectedRPID: input.expectedRPID,
      requireUserPresence: true,
      requireUserVerification: true,
      supportedAlgorithmIDs: [-7],
    });
  } catch (error) {
    throw new AppError(
      error instanceof Error
        ? `Passkey registration could not be verified: ${error.message}`
        : "Passkey registration could not be verified.",
      {
        code: "PASSKEY_REGISTRATION_INVALID",
        status: 400,
        cause: error,
      },
    );
  }

  if (!verification.verified || !verification.registrationInfo) {
    throw new AppError("Passkey registration could not be verified.", {
      code: "PASSKEY_REGISTRATION_INVALID",
      status: 400,
    });
  }

  const info = verification.registrationInfo;
  let secp256r1PublicKey: Uint8Array;
  try {
    secp256r1PublicKey = coseToUncompressedP256(info.credential.publicKey);
  } catch (error) {
    throw new AppError(
      error instanceof Error
        ? `Passkey public key is unsupported: ${error.message}`
        : "Passkey public key is unsupported.",
      {
        code: "PASSKEY_PUBLIC_KEY_UNSUPPORTED",
        status: 400,
        cause: error,
      },
    );
  }

  return {
    credentialId: info.credential.id,
    credentialPublicKey: encodeBase64Url(info.credential.publicKey),
    secp256r1PublicKey: encodeBase64Url(secp256r1PublicKey),
    counter: info.credential.counter,
    transports:
      (input.response.response.transports as
        | AuthenticatorTransportFuture[]
        | undefined) ?? null,
    deviceType: info.credentialDeviceType,
    backedUp: info.credentialBackedUp,
  };
}

export async function verifyPasskeyAuthentication(input: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRPID: string;
  credentialId: string;
  credentialPublicKey: string;
  counter: number;
  transports?: AuthenticatorTransportFuture[] | null;
}): Promise<{ newCounter: number }> {
  const credential: WebAuthnCredential = {
    id: input.credentialId,
    publicKey: new Uint8Array(
      Buffer.from(input.credentialPublicKey, "base64url"),
    ),
    counter: input.counter,
    transports: input.transports ?? undefined,
  };

  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: input.response,
      expectedChallenge: input.expectedChallenge,
      expectedOrigin: input.expectedOrigin,
      expectedRPID: input.expectedRPID,
      credential,
      requireUserVerification: true,
    });
  } catch (error) {
    throw new AppError(
      error instanceof Error
        ? `Passkey sign-in could not be verified: ${error.message}`
        : "Passkey sign-in could not be verified.",
      {
        code: "PASSKEY_AUTHENTICATION_INVALID",
        status: 401,
        cause: error,
      },
    );
  }

  if (!verification.verified) {
    throw new AppError("Passkey sign-in could not be verified.", {
      code: "PASSKEY_AUTHENTICATION_INVALID",
      status: 401,
    });
  }

  const newCounter = verification.authenticationInfo.newCounter;
  // Platform/synced passkeys commonly report a zero counter. Follow the
  // WebAuthn guidance: only treat a non-zero regression as a clone signal.
  if (input.counter > 0 && newCounter > 0 && newCounter <= input.counter) {
    throw new AppError(
      "The passkey signature counter regressed; sign-in was rejected.",
      {
        code: "PASSKEY_COUNTER_REGRESSION",
        status: 401,
      },
    );
  }

  return { newCounter };
}
