import { NextRequest, NextResponse } from "next/server";

import { handleRouteError, requireApiUser, unauthorizedResponse } from "@/lib/auth/http";
import { assertLiveEscrowFunding } from "@/lib/balances";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createEscrow, isTrustlessWorkConfigured } from "@/lib/escrow";
import { createEscrowRecord } from "@/lib/escrow-store";
import { corridorConfig } from "@/lib/format";
import { createEscrowSchema } from "@/lib/schemas";
import { recordEscrowReceipt } from "@/lib/stellar";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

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
  const sender = user.smartAccountId;

  try {
    if (!isTrustlessWorkConfigured() || !env.stellar.platformSecret) {
      throw new AppError(
        "Trustless Work or the platform signer is not configured.",
        {
          code: "TRUSTLESS_WORK_NOT_CONFIGURED",
          status: 503,
          hint: "Set TRUSTLESS_WORK_API_KEY, STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET on the host.",
        },
      );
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
      senderContractId: sender,
      corridor,
    });

    await createEscrowRecord({
      userId: user.id,
      engagementId: escrow.engagementId,
      contractId: escrow.contractId,
      title: escrow.title,
      description: escrow.description,
      corridor,
      sender,
      recipient: escrow.recipient,
      approver: escrow.approver,
      totalUsdc: escrow.totalUsdc,
      status: escrow.status,
      deployTxHash: escrow.deployTxHash,
      fundTxHash: escrow.fundTxHash,
      createdAt: escrow.createdAt,
      milestones: escrow.milestones.map((milestone) => ({
        index: milestone.index,
        description: milestone.description,
        amountUsdc: milestone.amountUsdc,
        receiver: milestone.receiver,
      })),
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
        escrow: { ...escrow, corridor, bridgeReceipt },
      });
    } catch (receiptError) {
      return NextResponse.json({
        ok: true,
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
    return handleRouteError(error);
  }
}
