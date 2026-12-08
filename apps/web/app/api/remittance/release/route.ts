import { NextRequest, NextResponse } from "next/server";

import { demoRelease } from "@/lib/demo";
import { env } from "@/lib/env";
import { buildReleaseTransaction } from "@/lib/escrow";
import { toAppError } from "@/lib/errors";
import { releaseSchema } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = releaseSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid milestone release request.",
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
        ...demoRelease(),
      });
    }

    const release = await buildReleaseTransaction({
      contractId: parsed.data.contractId,
      // Trustless Work V2 only accepts G... release signers.
      // The sender's Face ID gates the platform signer; the C... smart account
      // cannot fill this role in V2 beta.
      releaseSigner: env.stellar.platformAddress,
      milestoneIndexes: [parsed.data.milestoneIndex],
    });

    return NextResponse.json({
      ok: true,
      simulated: false,
      requiresSignature: true,
      unsignedXdr: release.unsignedXdr,
      txHash: release.txHash,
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
