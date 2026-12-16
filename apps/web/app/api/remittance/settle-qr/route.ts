import { NextRequest, NextResponse } from "next/server";

import { demoPayout } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import {
  isGaianFallbackAllowed,
  isGaianRouteReady,
  settleQr,
  toPayoutView,
} from "@/lib/gaian";
import { buildUnifiedReceipt } from "@/lib/receipts";
import { settleQrSchema } from "@/lib/schemas";
import {
  getReleasedTranche,
  markTrancheCashedOut,
} from "@/lib/settlement-store";
import { stageAccessBlockResponse } from "@/lib/stage-access";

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
  const tranche =
    escrowId && milestoneIndex !== undefined
      ? getReleasedTranche(escrowId, milestoneIndex)
      : null;

  if (escrowId && milestoneIndex !== undefined) {
    if (!tranche) {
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

    if (tranche.cashout) {
      return NextResponse.json(
        {
          ok: false,
          error: "That tranche has already been cashed out.",
          code: "TRANCH_ALREADY_CASHED_OUT",
          hint: `Settled ${tranche.cashout.localAmount} ${tranche.cashout.localCurrency} on ${tranche.cashout.settledAt}.`,
        },
        { status: 409 },
      );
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
    const settlementUsdc = Number(result.finalOrder.settlementAmount);

    const payout = toPayoutView(result.quote, result.finalOrder, country);
    const receipt = await buildUnifiedReceipt({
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
    }

    return NextResponse.json({
      ok: true,
      simulated: false,
      payout,
      receipt,
      transactionHash: result.transactionHash,
    });
  } catch (error) {
    if (env.gaian.sandboxFallback && isGaianFallbackAllowed(error)) {
      return NextResponse.json({
        ok: true,
        simulated: true,
        fallbackReason:
          "Gaian was unreachable, so Tuláy returned a deterministic sandbox result. This is not a real payout.",
        payout: demoPayout(amountLocal, country),
      });
    }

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
