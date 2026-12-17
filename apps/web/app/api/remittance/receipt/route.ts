import { NextRequest, NextResponse } from "next/server";

import {
  handleRouteError,
  requireApiUser,
  unauthorizedResponse,
} from "@/lib/auth/http";
import { getOwnedEscrow } from "@/lib/escrow-store";
import { corridorFromCountry } from "@/lib/format";
import {
  latestTrancheForEscrow,
  loadReceiptForEscrow,
} from "@/lib/receipts";
import { getReleasedTranche } from "@/lib/settlement-store";
import { stellarExpertTxUrl } from "@/lib/stellar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

  const escrowId = request.nextUrl.searchParams.get("escrowId");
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

  try {
    const owned = await getOwnedEscrow(user.id, { engagementId: escrowId });
    if (!owned) {
      return NextResponse.json(
        {
          ok: false,
          error: "That escrow was not found for your account.",
          code: "ESCROW_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    const receipt = await loadReceiptForEscrow({
      escrowId: owned.engagementId,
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
        ? await getReleasedTranche(owned.engagementId, milestoneIndex)
        : await latestTrancheForEscrow(owned.engagementId);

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
      receipt: enriched,
      fystackSettlementId: enriched.fystackSettlementId,
      custodyStatus: tranche?.custodyStatus ?? null,
      explorerUrl,
      oracleSource: "Reflector SEP-40",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
