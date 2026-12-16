import { NextRequest, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import { corridorFromCountry } from "@/lib/format";
import {
  latestTrancheForEscrow,
  loadReceiptForEscrow,
} from "@/lib/receipts";
import { getReleasedTranche } from "@/lib/settlement-store";
import { stageAccessBlockResponse } from "@/lib/stage-access";
import { stellarExpertTxUrl } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

  const escrowId = request.nextUrl.searchParams.get("escrowId");
  const amountParam = request.nextUrl.searchParams.get("amountUsdc");
  const country = corridorFromCountry(
    request.nextUrl.searchParams.get("country"),
  );
  const milestoneParam = request.nextUrl.searchParams.get("milestoneIndex");
  const milestoneIndex =
    milestoneParam !== null ? Number(milestoneParam) : undefined;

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

  if (
    milestoneIndex !== undefined &&
    (!Number.isInteger(milestoneIndex) || milestoneIndex < 0)
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "milestoneIndex must be a non-negative integer.",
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
    const receipt = await loadReceiptForEscrow({
      escrowId,
      amountUsdc,
      corridor: country,
    });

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

    const tranche =
      milestoneIndex !== undefined
        ? getReleasedTranche(escrowId, milestoneIndex)
        : latestTrancheForEscrow(escrowId);

    const explorerUrl =
      receipt.explorerUrl ??
      (receipt.txHash ? stellarExpertTxUrl(receipt.txHash) : null);

    const enriched = {
      ...receipt,
      corridor: receipt.corridor ?? country,
      fystackSettlementId:
        tranche?.fystackSettlementId ??
        receipt.fystackSettlementId ??
        null,
      explorerUrl,
      oracleSource: "Reflector SEP-40",
    };

    return NextResponse.json({
      ok: true,
      simulated: receipt.simulated || env.demoMode,
      receipt: enriched,
      fystackSettlementId: enriched.fystackSettlementId,
      custodyStatus: tranche?.custodyStatus ?? null,
      explorerUrl,
      oracleSource: "Reflector SEP-40",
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
