import { NextRequest, NextResponse } from "next/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { z } from "zod";

import { consumeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import {
  clientDataChallenge,
  decodeBase64Url,
  hashesMatch,
  encodeBase64Url,
} from "@/lib/auth/crypto";
import { handleRouteError, readJsonObject } from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { prepareSession, setSessionCookie } from "@/lib/auth/session";
import { verifySmartAccountDeployment } from "@/lib/auth/smart-account";
import { verifyPasskeyRegistration } from "@/lib/auth/webauthn";
import { getDb } from "@/lib/db";
import { sessions, users, webauthnCredentials } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({
  challengeId: z.string().uuid(),
  contractId: z.string().regex(/^C[A-Z2-7]{55}$/),
  deploymentTxHash: z.string().regex(/^[0-9a-fA-F]{64}$/),
  publicKey: z.string().min(1).optional(),
  response: z.record(z.string(), z.unknown()),
});

function challengeError(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: "That passkey registration challenge is invalid or expired. Try again.",
      code: "REGISTRATION_CHALLENGE_INVALID",
    },
    { status: 400 },
  );
}

export async function POST(request: NextRequest) {
  try {
    await enforceAuthRateLimit(request, "register:finish", { max: 20 });
    const body = await readJsonObject(request);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid passkey registration payload.",
          code: "VALIDATION_ERROR",
          hint: parsed.error.issues[0]?.message,
        },
        { status: 400 },
      );
    }

    const response = parsed.data.response as unknown as RegistrationResponseJSON;
    const challenge = clientDataChallenge(response);
    if (!challenge) return challengeError();

    const consumed = await consumeAuthChallenge({
      id: parsed.data.challengeId,
      type: "registration",
      challenge,
    });
    if (!consumed.ok) return challengeError();

    const displayName = consumed.payload.displayName;
    if (typeof displayName !== "string" || displayName.length < 2) {
      return challengeError();
    }

    const context = getWebAuthnContext(request);
    const verified = await verifyPasskeyRegistration({
      response,
      expectedChallenge: challenge,
      expectedOrigin: context.expectedOrigin,
      expectedRPID: context.rpId,
    });

    if (parsed.data.publicKey) {
      const claimed = encodeBase64Url(
        decodeBase64Url(parsed.data.publicKey),
      );
      if (!hashesMatch(claimed, verified.secp256r1PublicKey)) {
        return NextResponse.json(
          {
            ok: false,
            error: "The smart account public key does not match the registered passkey.",
            code: "PASSKEY_KEY_MISMATCH",
          },
          { status: 400 },
        );
      }
    }

    await verifySmartAccountDeployment({
      contractId: parsed.data.contractId,
      deploymentTxHash: parsed.data.deploymentTxHash,
      credentialId: verified.credentialId,
      secp256r1PublicKey: verified.secp256r1PublicKey,
    });

    const prepared = prepareSession();
    const db = getDb();

    let createdUser;
    try {
      createdUser = await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({
            smartAccountId: parsed.data.contractId,
            displayName,
          })
          .returning();

        await tx.insert(webauthnCredentials).values({
          userId: user.id,
          credentialId: verified.credentialId,
          publicKey: verified.credentialPublicKey,
          secp256r1PublicKey: verified.secp256r1PublicKey,
          counter: verified.counter,
          transports: verified.transports,
          deviceType: verified.deviceType,
          backedUp: verified.backedUp,
        });

        await tx.insert(sessions).values({
          userId: user.id,
          tokenHash: prepared.tokenHash,
          expiresAt: prepared.expiresAt,
        });

        return user;
      });
    } catch (error) {
      const pgCode =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code)
          : "";
      const cause =
        typeof error === "object" && error !== null && "cause" in error
          ? (error as { cause?: { code?: string } }).cause
          : undefined;
      if (pgCode === "23505" || cause?.code === "23505") {
        throw new AppError(
          "That smart account or passkey is already registered. Sign in instead.",
          { code: "ACCOUNT_ALREADY_REGISTERED", status: 409 },
        );
      }
      throw error;
    }

    await setSessionCookie(request, prepared.token, prepared.expiresAt);

    return NextResponse.json({
      ok: true,
      user: {
        id: createdUser.id,
        smartAccountId: createdUser.smartAccountId,
        displayName: createdUser.displayName,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
