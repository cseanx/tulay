import { NextRequest, NextResponse } from "next/server";

import { demoEscrow } from "@/lib/demo";
import { env } from "@/lib/env";
import { createEscrow } from "@/lib/escrow";
import { toAppError } from "@/lib/errors";
import { createEscrowSchema } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = createEscrowSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid escrow request.",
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
        escrow: demoEscrow({
          title: parsed.data.title,
          engagementId: parsed.data.engagementId,
          sender: parsed.data.senderContractId,
          recipient: parsed.data.recipientAddress,
          milestones: parsed.data.milestones,
        }),
      });
    }

    const escrow = await createEscrow(parsed.data);

    return NextResponse.json({
      ok: true,
      simulated: false,
      escrow,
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
