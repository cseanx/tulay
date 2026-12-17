import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { storeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { handleRouteError, readJsonObject } from "@/lib/auth/http";
import { buildRegistrationOptions } from "@/lib/auth/webauthn";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  displayName: z.string().trim().min(2).max(80),
});

export async function POST(request: NextRequest) {
  try {
    await enforceAuthRateLimit(request, "register:start", { max: 20 });
    const body = await readJsonObject(request);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Enter a display name between 2 and 80 characters.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 },
      );
    }

    const context = getWebAuthnContext(request);
    const optionsJSON = await buildRegistrationOptions({
      rpId: context.rpId,
      rpName: context.rpName,
      displayName: parsed.data.displayName,
    });

    const challenge = await storeAuthChallenge({
      type: "registration",
      challenge: optionsJSON.challenge,
      payload: { displayName: parsed.data.displayName },
    });

    return NextResponse.json({
      ok: true,
      challengeId: challenge.id,
      optionsJSON,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
