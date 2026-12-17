import { NextRequest, NextResponse } from "next/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
} from "@simplewebauthn/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { consumeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import { clientDataChallenge } from "@/lib/auth/crypto";
import {
  handleRouteError,
  readJsonObject,
  requireApiUser,
  unauthorizedResponse,
} from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { createStepUpGrant } from "@/lib/auth/step-up";
import { verifyPasskeyAuthentication } from "@/lib/auth/webauthn";
import { getDb } from "@/lib/db";
import { webauthnCredentials } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  challengeId: z.string().uuid(),
  response: z.record(z.string(), z.unknown()),
});

function invalidStepUp(): AppError {
  return new AppError(
    "Passkey confirmation could not be verified. Confirm the action again.",
    {
      code: "STEP_UP_INVALID",
      status: 403,
    },
  );
}

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

  try {
    await enforceAuthRateLimit(request, "step_up:finish", { max: 60 });
    const body = await readJsonObject(request);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid passkey confirmation payload.",
          code: "VALIDATION_ERROR",
          hint: parsed.error.issues[0]?.message,
        },
        { status: 400 },
      );
    }

    const response = parsed.data.response as unknown as AuthenticationResponseJSON;
    const challenge = clientDataChallenge(response);
    if (!challenge) throw invalidStepUp();

    const consumed = await consumeAuthChallenge({
      id: parsed.data.challengeId,
      type: "step_up",
      challenge,
    });
    if (!consumed.ok || consumed.userId !== user.id) {
      throw invalidStepUp();
    }

    const action = consumed.payload.action;
    const paramsHash = consumed.payload.paramsHash;
    if (
      (action !== "release" && action !== "cashout") ||
      typeof paramsHash !== "string"
    ) {
      throw invalidStepUp();
    }

    if (typeof response.id !== "string" || response.id.length === 0) {
      throw invalidStepUp();
    }

    const db = getDb();
    const credentialRows = await db
      .select()
      .from(webauthnCredentials)
      .where(
        and(
          eq(webauthnCredentials.credentialId, response.id),
          eq(webauthnCredentials.userId, user.id),
        ),
      )
      .limit(1);
    const credential = credentialRows[0];
    if (!credential) throw invalidStepUp();

    const context = getWebAuthnContext(request);
    const { newCounter } = await verifyPasskeyAuthentication({
      response,
      expectedChallenge: challenge,
      expectedOrigin: context.expectedOrigin,
      expectedRPID: context.rpId,
      credentialId: credential.credentialId,
      credentialPublicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports as AuthenticatorTransportFuture[] | null,
    });

    await db
      .update(webauthnCredentials)
      .set({
        counter:
          newCounter > credential.counter
            ? newCounter
            : credential.counter,
        lastUsedAt: new Date(),
      })
      .where(eq(webauthnCredentials.id, credential.id));

    const grant = await createStepUpGrant({
      userId: user.id,
      action,
      paramsHash,
    });

    return NextResponse.json({
      ok: true,
      stepUpToken: grant.token,
      expiresAt: grant.expiresAt.toISOString(),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
