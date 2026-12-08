import { NextRequest, NextResponse } from "next/server";

import { demoPayout } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import {
  isGaianFallbackAllowed,
  settleQr,
  toPayoutView,
} from "@/lib/gaian";
import { settleQrSchema } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = settleQrSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid QR cash-out request.",
        code: "VALIDATION_ERROR",
        hint: parsed.error.issues[0]?.message,
      },
      { status: 400 },
    );
  }

  try {
    if (env.demoMode) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        payout: demoPayout(parsed.data.amountPhp),
      });
    }

    const result = await settleQr(
      parsed.data.qrString,
      parsed.data.amountPhp,
    );

    return NextResponse.json({
      ok: true,
      simulated: false,
      payout: toPayoutView(result.quote, result.finalOrder),
    });
  } catch (error) {
    if (env.gaian.sandboxFallback && isGaianFallbackAllowed(error)) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        fallbackReason:
          "Gaian was unreachable, so Tuláy returned a deterministic sandbox result. This is not a real payout.",
        payout: demoPayout(parsed.data.amountPhp),
      });
    }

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
