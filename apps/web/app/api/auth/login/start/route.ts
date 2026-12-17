import { NextRequest, NextResponse } from "next/server";

import { storeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import { handleRouteError } from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { buildAuthenticationOptions } from "@/lib/auth/webauthn";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await enforceAuthRateLimit(request, "login:start", { max: 30 });
    const context = getWebAuthnContext(request);
    const optionsJSON = await buildAuthenticationOptions({
      rpId: context.rpId,
    });

    const challenge = await storeAuthChallenge({
      type: "authentication",
      challenge: optionsJSON.challenge,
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
