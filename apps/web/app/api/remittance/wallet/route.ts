import { NextRequest, NextResponse } from "next/server";

import { demoWalletSubmission } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { submitPasskeyDeployment } from "@/lib/passkey";
import { walletSchema } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = walletSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid passkey deployment request.",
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
        ...demoWalletSubmission(),
      });
    }

    const result = await submitPasskeyDeployment(parsed.data.signedTx);

    return NextResponse.json({
      ok: true,
      ...result,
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
