import { NextRequest, NextResponse } from "next/server";
import type {
  AuthenticationResponseJSON,
  AuthenticatorTransportFuture,
} from "@simplewebauthn/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { consumeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import { clientDataChallenge } from "@/lib/auth/crypto";
import { handleRouteError, readJsonObject } from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import {
  createSession,
  setSessionCookie,
} from "@/lib/auth/session";
import { verifyPasskeyAuthentication } from "@/lib/auth/webauthn";
import { getDb } from "@/lib/db";
import { users, webauthnCredentials } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  challengeId: z.string().uuid(),
  response: z.record(z.string(), z.unknown()),
});

function rejectedResponse(): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: "Passkey sign-in was not accepted. Try again.",
      code: "PASSKEY_SIGN_IN_REJECTED",
    },
    { status: 401 },
  );
}

export async function POST(request: NextRequest) {
  try {
    await enforceAuthRateLimit(request, "login:finish", { max: 30 });
    const body = await readJsonObject(request);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid passkey sign-in payload.",
          code: "VALIDATION_ERROR",
          hint: parsed.error.issues[0]?.message,
        },
        { status: 400 },
      );
    }

    const response = parsed.data.response as unknown as AuthenticationResponseJSON;
    const challenge = clientDataChallenge(response);
    if (!challenge) return rejectedResponse();

    const consumed = await consumeAuthChallenge({
      id: parsed.data.challengeId,
      type: "authentication",
      challenge,
    });
    if (!consumed.ok) return rejectedResponse();

    if (typeof response.id !== "string" || response.id.length === 0) {
      return rejectedResponse();
    }

    const db = getDb();
    const credentialRows = await db
      .select()
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.credentialId, response.id))
      .limit(1);
    const credential = credentialRows[0];
    if (!credential) return rejectedResponse();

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

    const now = new Date();
    await db
      .update(webauthnCredentials)
      .set({
        counter:
          newCounter > credential.counter
            ? newCounter
            : credential.counter,
        lastUsedAt: now,
      })
      .where(eq(webauthnCredentials.id, credential.id));

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, credential.userId))
      .limit(1);
    const user = userRows[0];
    if (!user) {
      throw new AppError("The account for this passkey no longer exists.", {
        code: "ACCOUNT_NOT_FOUND",
        status: 401,
      });
    }

    const session = await createSession(user.id);
    await setSessionCookie(request, session.token, session.expiresAt);

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        smartAccountId: user.smartAccountId,
        displayName: user.displayName,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
