import { NextRequest, NextResponse } from "next/server";

import { isGaianRouteReady, quoteCashout, toQuoteView } from "@/lib/gaian";
import { AppError, toAppError } from "@/lib/errors";
import { quoteSchema } from "@/lib/schemas";
import { stageAccessBlockResponse } from "@/lib/stage-access";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => null);
  const parsed = quoteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid quote request.",
        code: "VALIDATION_ERROR",
        hint: parsed.error.issues[0]?.message,
      },
      { status: 400 },
    );
  }

  const { qrString, country } = parsed.data;
  const amountLocal = parsed.data.amountLocal ?? parsed.data.amountPhp ?? 0;

  try {
    if (!isGaianRouteReady()) {
      throw new AppError("Gaian or the funded Stellar payer is not configured.", {
        code: "GAIAN_NOT_CONFIGURED",
        status: 503,
        hint: "Set GAIAN_API_KEY, GAIAN_API_SECRET, GAIAN_USER_ID, STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET on the host.",
      });
    }

    const quote = await quoteCashout(qrString, amountLocal, country);

    return NextResponse.json({
      ok: true,
      quote: toQuoteView(quote, country),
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
