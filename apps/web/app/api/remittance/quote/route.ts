import { NextRequest, NextResponse } from "next/server";

import { demoQuote } from "@/lib/demo";
import { env } from "@/lib/env";
import { quoteCashout, toQuoteView } from "@/lib/gaian";
import { toAppError } from "@/lib/errors";
import { quoteSchema } from "@/lib/schemas";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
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

  try {
    if (env.demoMode) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        quote: demoQuote(parsed.data.amountPhp),
      });
    }

    const quote = await quoteCashout(
      parsed.data.qrString,
      parsed.data.amountPhp,
    );

    return NextResponse.json({
      ok: true,
      simulated: false,
      quote: toQuoteView(quote),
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
