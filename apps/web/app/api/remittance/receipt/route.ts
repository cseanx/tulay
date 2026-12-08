import { NextRequest, NextResponse } from "next/server";

import { demoReceipt } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { readReceipt } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const escrowId = request.nextUrl.searchParams.get("escrowId");
  const amountParam = request.nextUrl.searchParams.get("amountUsdc");

  if (!escrowId || escrowId.length > 200) {
    return NextResponse.json(
      {
        ok: false,
        error: "A valid escrowId query parameter is required.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  const amountUsdc = amountParam ? Number(amountParam) : 300;

  if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "amountUsdc must be a positive number when provided.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  try {
    if (env.demoMode) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        receipt: demoReceipt(escrowId, amountUsdc),
      });
    }

    const receipt = await readReceipt(escrowId);

    if (!receipt) {
      return NextResponse.json(
        {
          ok: false,
          error: "No on-chain receipt was found for this escrow.",
          code: "RECEIPT_NOT_FOUND",
          hint: "Record the receipt with TulayBridge.lock_and_record first, then query again.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      simulated: false,
      receipt,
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
