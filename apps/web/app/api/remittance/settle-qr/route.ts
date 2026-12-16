import { NextRequest, NextResponse } from "next/server";

import { demoPayout } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { isGaianRouteReady, settleQr, toPayoutView } from "@/lib/gaian";
import { buildUnifiedReceipt } from "@/lib/receipts";
import { settleQrSchema } from "@/lib/schemas";
import {
  clearTrancheCashoutPending,
  getReleasedTranche,
  markTrancheCashedOut,
  reserveTrancheCashout,
} from "@/lib/settlement-store";
import { stageAccessBlockResponse } from "@/lib/stage-access";
import type { ReleasedTranche, UnifiedReceipt } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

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

  const { qrString, country, escrowId, milestoneIndex } = parsed.data;
  const amountLocal = parsed.data.amountLocal ?? parsed.data.amountPhp ?? 0;
  const hasTrancheLink = Boolean(escrowId) && milestoneIndex !== undefined;
  let tranche: ReleasedTranche | null = null;
  let reservationHeld = false;

  if (hasTrancheLink) {
    const existing = getReleasedTranche(escrowId!, milestoneIndex!);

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

    const reservation = reserveTrancheCashout(escrowId!, milestoneIndex!);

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

  function releaseReservation(): void {
    if (reservationHeld && escrowId && milestoneIndex !== undefined) {
      clearTrancheCashoutPending(escrowId, milestoneIndex);
      reservationHeld = false;
    }
  }

  function trancheCovered(settlementUsdc: number): boolean {
    if (!tranche || tranche.amountUsdc <= 0) return true;
    // Gaian adds a protocol + minimum fee on top of the delivered value.
    // Allow a small absolute and relative buffer so the tranche pays for the
    // cash-out it unlocked without opening an unbounded spend.
    const maxSettlement = tranche.amountUsdc * 1.02 + 0.25;
    return settlementUsdc <= maxSettlement;
  }

  function trancheExceeded() {
    return NextResponse.json(
      {
        ok: false,
        error: "The cash-out exceeds the released tranche.",
        code: "TRANCH_EXCEEDED",
        hint: `This tranche unlocked ${tranche?.amountUsdc.toFixed(2)} USDC (plus Gaian fees). Lower the local amount or release another milestone.`,
      },
      { status: 409 },
    );
  }

  try {
    if (env.demoMode || !isGaianRouteReady()) {
      const payout = demoPayout(amountLocal, country);
      const settlementUsdc = Number(payout.settlementAmount);

      if (!trancheCovered(settlementUsdc)) return trancheExceeded();

      const receipt = await buildUnifiedReceipt({
        escrowId,
        milestoneIndex,
        corridor: country,
        orderId: payout.orderId,
        localAmount: payout.localAmount,
        localCurrency: payout.localCurrency,
        fxRate: payout.fxRate,
        settlementUsdc,
        gaianTxHash: null,
        simulated: true,
      });

      if (tranche) {
        markTrancheCashedOut(escrowId!, milestoneIndex!, {
          orderId: payout.orderId,
          txHash: null,
          localAmount: payout.localAmount,
          localCurrency: payout.localCurrency,
          corridor: country,
          settledAt: new Date().toISOString(),
          simulated: true,
        });
        reservationHeld = false;
      }

      return NextResponse.json({
        ok: true,
        simulated: true,
        fallbackReason:
          "SIMULATED SANDBOX: Gaian keys or the funded Stellar payer are not configured. No local currency or USDC moved.",
        payout,
        receipt,
      });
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
        simulated: false,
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
      markTrancheCashedOut(escrowId!, milestoneIndex!, {
        orderId: result.finalOrder.orderId,
        txHash: result.transactionHash ?? null,
        localAmount: payout.localAmount,
        localCurrency: payout.localCurrency,
        corridor: country,
        settledAt: new Date().toISOString(),
        simulated: false,
      });
      reservationHeld = false;
    }

    return NextResponse.json({
      ok: true,
      simulated: false,
      payout,
      receipt,
      receiptWarning: receiptWarning ?? undefined,
      transactionHash: result.transactionHash,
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
  } finally {
    releaseReservation();
  }
}
