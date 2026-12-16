import { NextRequest, NextResponse } from "next/server";

import { demoFystackProbe } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { isFystackConfigured, probeStellarSupport } from "@/lib/fystack";
import { probeFystackSchema } from "@/lib/schemas";
import { stageAccessBlockResponse } from "@/lib/stage-access";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => ({}));
  const parsed = probeFystackSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid Fystack probe request.",
        code: "VALIDATION_ERROR",
        hint: parsed.error.issues[0]?.message,
      },
      { status: 400 },
    );
  }

  try {
    if (env.demoMode || !isFystackConfigured()) {
      return NextResponse.json({
        ok: true,
        fallbackReason:
          "SIMULATED SANDBOX: Fystack credentials are not configured.",
        ...demoFystackProbe(),
      });
    }

    const probe = await probeStellarSupport(
      parsed.data.walletId || env.fystack.walletId || undefined,
    );

    return NextResponse.json({
      ok: true,
      ...probe,
    });
  } catch (error) {
    const appError = toAppError(error);
    return NextResponse.json(
      {
        ok: false,
        error: appError.message,
        code: appError.code,
        hint: appError.hint,
      },
      { status: appError.status },
    );
  }
}
