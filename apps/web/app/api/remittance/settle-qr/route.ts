import { NextRequest, NextResponse } from "next/server";

import {
  handleRouteError,
  requireApiUser,
  unauthorizedResponse,
} from "@/lib/auth/http";
import { getOwnedEscrow } from "@/lib/escrow-store";
import { settleQr, toPayoutView } from "@/lib/gaian";
import { buildUnifiedReceipt } from "@/lib/receipts";
import { settleQrRequestSchema } from "@/lib/schemas";
import {
  consumeStepUpGrant,
  stepUpCashoutParams,
  stepUpParamsHash,
} from "@/lib/auth/step-up";
import {
  clearTrancheCashoutPending,
  getReleasedTranche,
  markTrancheCashedOut,
  recordCashout,
  reserveTrancheCashout,
} from "@/lib/settlement-store";
import type { ReleasedTranche, UnifiedReceipt } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = settleQrRequestSchema.safeParse(body);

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

  const { qrString, country, escrowId, milestoneIndex } = parsed.data;
  const amountLocal = parsed.data.amountLocal ?? parsed.data.amountPhp ?? 0;
  const stepUpToken = parsed.data.stepUpToken;
  const userId = user.id;
  const hasTrancheLink = Boolean(escrowId) && milestoneIndex !== undefined;
  let tranche: ReleasedTranche | null = null;
  let reservationHeld = false;

  async function consumeCashoutStepUp(): Promise<void> {
    const params = stepUpCashoutParams({
      qrString,
      amountLocal,
      country,
      escrowId: hasTrancheLink ? escrowId! : null,
      milestoneIndex: hasTrancheLink ? milestoneIndex! : null,
    });
    await consumeStepUpGrant({
      userId,
      action: "cashout",
      paramsHash: stepUpParamsHash(params),
      token: stepUpToken,
    });
  }

  if (hasTrancheLink) {
    const owned = await getOwnedEscrow(user.id, { engagementId: escrowId! });
    if (!owned) {
      return NextResponse.json(
        {
          ok: false,
          error: "That released tranche was not found.",
          code: "TRANCH_NOT_FOUND",
          hint: "Release the milestone first, then open the cash-out link from the sender console.",
        },
        { status: 404 },
      );
    }

    const existing = await getReleasedTranche(escrowId!, milestoneIndex!);

    if (!existing) {
      return NextResponse.json(
        {
          ok: false,
          error: "That released tranche was not found.",
          code: "TRANCH_NOT_FOUND",
          hint: "Release the milestone first, then open the cash-out link from the sender console.",
        },
        { status: 404 },
      );
    }

    if (existing.cashout) {
      return NextResponse.json(
        {
          ok: false,
          error: "That tranche has already been cashed out.",
          code: "TRANCH_ALREADY_CASHED_OUT",
          hint: `Settled ${existing.cashout.localAmount} ${existing.cashout.localCurrency} on ${existing.cashout.settledAt}.`,
        },
        { status: 409 },
      );
    }

    try {
      await consumeCashoutStepUp();
    } catch (error) {
      return handleRouteError(error);
    }

    const reservation = await reserveTrancheCashout(escrowId!, milestoneIndex!);

    if (!reservation.ok) {
      if (reservation.reason === "already_cashed_out") {
        return NextResponse.json(
          {
            ok: false,
            error: "That tranche has already been cashed out.",
            code: "TRANCH_ALREADY_CASHED_OUT",
          },
          { status: 409 },
        );
      }

      if (reservation.reason === "pending") {
        return NextResponse.json(
          {
            ok: false,
            error: "That tranche is already being cashed out.",
            code: "TRANCH_CASHOUT_IN_PROGRESS",
            hint: "Wait for the in-flight payout to finish. It will be marked settled or released automatically.",
          },
          { status: 409 },
        );
      }

      return NextResponse.json(
        {
          ok: false,
          error: "That released tranche was not found.",
          code: "TRANCH_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    tranche = reservation.tranche;
    reservationHeld = true;
  }

  async function releaseReservation(): Promise<void> {
    if (reservationHeld && escrowId && milestoneIndex !== undefined) {
      await clearTrancheCashoutPending(escrowId, milestoneIndex);
      reservationHeld = false;
    }
  }

  try {
    if (!hasTrancheLink) {
      await consumeCashoutStepUp();
    }

    const maxSettlementUsdc =
      tranche && tranche.amountUsdc > 0
        ? tranche.amountUsdc * 1.02 + 0.25
        : undefined;

    // The tranche cap is enforced inside settleQr immediately after the quote,
    // before an order is placed or a Stellar payment is signed.
    const result = await settleQr(qrString, amountLocal, country, {
      maxSettlementUsdc,
    });
    const payout = toPayoutView(result.quote, result.finalOrder, country);

    if (!payout.completed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Gaian did not complete the payout order.",
          code: "GAIAN_ORDER_NOT_COMPLETED",
          hint: `Order ${payout.orderId} ended with status ${payout.statusLabel}. The tranche was not marked settled; check the Gaian dashboard before retrying.`,
        },
        { status: 502 },
      );
    }

    const settlementUsdc = Number(result.finalOrder.settlementAmount);

    // The payout has already settled on-chain. A receipt-assembly failure must
    // never leave the tranche open for a second payout.
    let receipt: UnifiedReceipt | null = null;
    let receiptWarning: string | null = null;
    try {
      receipt = await buildUnifiedReceipt({
        escrowId,
        milestoneIndex,
        corridor: country,
        orderId: result.finalOrder.orderId,
        localAmount: payout.localAmount,
        localCurrency: payout.localCurrency,
        fxRate: payout.fxRate,
        settlementUsdc,
        gaianTxHash: result.transactionHash,
      });
    } catch (receiptError) {
      receiptWarning =
        receiptError instanceof Error
          ? receiptError.message
          : "Settlement succeeded, but the unified proof could not be assembled.";
      console.error(
        "Unified receipt build failed after Gaian settlement:",
        receiptError,
      );
    }

    if (tranche) {
      await markTrancheCashedOut(escrowId!, milestoneIndex!, {
        orderId: result.finalOrder.orderId,
        txHash: result.transactionHash ?? null,
        localAmount: payout.localAmount,
        localCurrency: payout.localCurrency,
        corridor: country,
        settledAt: new Date().toISOString(),
      });
      reservationHeld = false;
      try {
        await recordCashout({
          escrowId: escrowId!,
          milestoneIndex: milestoneIndex!,
          orderId: result.finalOrder.orderId,
          quoteId: result.quote.quoteId,
          localAmount: payout.localAmount,
          localCurrency: payout.localCurrency,
          fxRate: payout.fxRate,
          settlementUsdc,
          gaianTxHash: result.transactionHash ?? null,
          status: payout.completed ? "completed" : payout.statusLabel,
        });
      } catch (cashoutError) {
        console.error("Cash-out record insert failed after settlement:", cashoutError);
      }
    }

    return NextResponse.json({
      ok: true,
      payout,
      receipt,
      receiptWarning: receiptWarning ?? undefined,
      transactionHash: result.transactionHash,
    });
  } catch (error) {
    return handleRouteError(error);
  } finally {
    await releaseReservation();
  }
}
