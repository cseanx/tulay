import { NextRequest, NextResponse } from "next/server";

import { assertLiveEscrowFunding } from "@/lib/balances";
import { demoEscrow } from "@/lib/demo";
import { env } from "@/lib/env";
import { createEscrow, isTrustlessWorkConfigured } from "@/lib/escrow";
import { toAppError } from "@/lib/errors";
import { corridorConfig } from "@/lib/format";
import { createEscrowSchema } from "@/lib/schemas";
import { stageAccessBlockResponse } from "@/lib/stage-access";
import { recordEscrowReceipt } from "@/lib/stellar";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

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

  const corridor = parsed.data.corridor;

  try {
    if (env.demoMode || !isTrustlessWorkConfigured()) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        fallbackReason:
          "SIMULATED SANDBOX: Trustless Work or the platform signer is not configured.",
        escrow: demoEscrow({
          title: parsed.data.title,
          engagementId: parsed.data.engagementId,
          sender: parsed.data.senderContractId,
          recipient: parsed.data.recipientAddress,
          corridor,
          milestones: parsed.data.milestones,
        }),
      });
    }

    const totalUsdc = parsed.data.milestones.reduce(
      (sum, milestone) => sum + milestone.amountUsdc,
      0,
    );
    await assertLiveEscrowFunding({
      totalUsdc,
      recipientAddress: parsed.data.recipientAddress,
    });

    const escrow = await createEscrow({
      ...parsed.data,
      corridor,
    });

    // Edge 1: every escrow gets a TulayBridge.lock_and_record receipt.
    // The Trustless Work escrow is already funded, so a receipt failure is
    // surfaced as metadata rather than unwinding custody.
    try {
      const bridgeReceipt = await recordEscrowReceipt({
        escrowId: escrow.engagementId,
        sender: env.stellar.platformAddress,
        recipient: escrow.recipient,
        amountUsdc: escrow.totalUsdc,
        payoutRail: corridorConfig(corridor).payoutRail,
      });

      return NextResponse.json({
        ok: true,
        simulated: false,
        escrow: { ...escrow, corridor, bridgeReceipt },
      });
    } catch (receiptError) {
      return NextResponse.json({
        ok: true,
        simulated: false,
        escrow: {
          ...escrow,
          corridor,
          bridgeReceiptError:
            receiptError instanceof Error
              ? receiptError.message
              : "The escrow funded, but the TulayBridge receipt could not be recorded.",
        },
      });
    }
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
