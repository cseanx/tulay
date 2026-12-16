import { NextRequest, NextResponse } from "next/server";

import { demoRelease } from "@/lib/demo";
import { env } from "@/lib/env";
import { toAppError } from "@/lib/errors";
import {
  getEscrow,
  isTrustlessWorkConfigured,
  releaseMilestone,
} from "@/lib/escrow";
import {
  recordFystackSettlement,
  type FystackSettlementRecord,
} from "@/lib/fystack";
import { acquireOperationLock, releaseOperationLock } from "@/lib/operation-lock";
import { releaseSchema } from "@/lib/schemas";
import {
  fystackSettlementIdFor,
  getReleasedTranche,
  listReleasedTranches,
  recordReleasedTranche,
} from "@/lib/settlement-store";
import { stageAccessBlockResponse } from "@/lib/stage-access";
import { stellarExpertTxUrl } from "@/lib/stellar";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

async function resolveMilestoneAmount(
  contractId: string,
  milestoneIndex: number,
  fallback: number,
): Promise<number> {
  try {
    const response = (await getEscrow(contractId)) as {
      escrow?: {
        milestones?: Array<{ amount?: number | string }>;
      };
    };
    const amount = Number(
      response.escrow?.milestones?.[milestoneIndex]?.amount,
    );
    return Number.isFinite(amount) && amount > 0 ? amount : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

  const escrowId = request.nextUrl.searchParams.get("escrowId");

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

  return NextResponse.json({
    ok: true,
    escrowId,
    tranches: listReleasedTranches(escrowId),
  });
}

export async function POST(request: NextRequest) {
  const blocked = stageAccessBlockResponse(request);
  if (blocked) return blocked;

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

  const escrowId = parsed.data.escrowId ?? parsed.data.contractId;
  const milestoneIndex = parsed.data.milestoneIndex;
  const amountUsdc = parsed.data.amountUsdc ?? 0;

  // Idempotent retry: never submit a second Trustless Work release for a
  // milestone that is already recorded in the durable tranche store.
  const existing = getReleasedTranche(escrowId, milestoneIndex);
  if (existing) {
    return NextResponse.json({
      ok: true,
      simulated: existing.simulated,
      released: true,
      alreadyReleased: true,
      txHash: existing.txHash ?? undefined,
      explorerUrl: existing.explorerUrl,
      escrowId,
      milestoneIndex,
      amountUsdc: existing.amountUsdc,
      fystackSettlementId: existing.fystackSettlementId,
      custodyStatus: existing.custodyStatus,
      treasuryUsdc: existing.treasuryUsdc,
      tranche: existing,
    });
  }

  const lockKey = `release:${escrowId}:${milestoneIndex}`;
  if (!acquireOperationLock(lockKey)) {
    return NextResponse.json(
      {
        ok: false,
        error: "A release for this milestone is already in progress.",
        code: "RELEASE_IN_PROGRESS",
        hint: "Wait for the current release request to finish, then refresh the tranche list.",
      },
      { status: 409 },
    );
  }

  try {
    if (env.demoMode || !isTrustlessWorkConfigured()) {
      const release = demoRelease({ escrowId, milestoneIndex, amountUsdc });
      const tranche = recordReleasedTranche({
        escrowId,
        contractId: parsed.data.contractId,
        milestoneIndex,
        amountUsdc,
        releasedAt: release.releasedAt,
        txHash: release.txHash,
        explorerUrl: null,
        simulated: true,
        fystackSettlementId: release.fystackSettlementId,
        custodyStatus: release.custodyStatus,
        treasuryUsdc: release.treasuryUsdc,
      });

      return NextResponse.json({
        ok: true,
        ...release,
        escrowId,
        milestoneIndex,
        amountUsdc,
        tranche,
        fallbackReason:
          "SIMULATED SANDBOX: Trustless Work or the platform signer is not configured; release and custody are demo records.",
      });
    }

    const release = await releaseMilestone({
      contractId: parsed.data.contractId,
      // Trustless Work V2 only accepts G... release signers. The platform G...
      // relayer submits the release; the live route is protected by the stage
      // access gate.
      releaseSigner: env.stellar.platformAddress,
      milestoneIndexes: [milestoneIndex],
    });

    if (!release.txHash) {
      return NextResponse.json({
        ok: true,
        simulated: false,
        requiresSignature: true,
        unsignedXdr: release.unsignedXdr,
        escrowId,
        milestoneIndex,
        amountUsdc,
        fystackSettlementId: null,
        custodyStatus: "AWAITING_SIGNATURE",
      });
    }

    // Trust the escrow read-model over the caller's amount when available.
    const releasedAmountUsdc = await resolveMilestoneAmount(
      parsed.data.contractId,
      milestoneIndex,
      amountUsdc,
    );

    // Edge 2: check Fystack MPC liquidity and persist an idempotent custody
    // record for the released tranche. A custody check failure never unwinds
    // an already-submitted Trustless Work release.
    let custody: FystackSettlementRecord;
    try {
      custody = await recordFystackSettlement({
        escrowId,
        milestoneIndex,
        amountUsdc: releasedAmountUsdc,
      });
    } catch (custodyError) {
      custody = {
        fystackSettlementId: fystackSettlementIdFor(escrowId, milestoneIndex),
        custodyStatus: "FYSTACK_CHECK_FAILED",
        treasuryUsdc: null,
        walletId: env.fystack.walletId || null,
        walletAddress: null,
        simulated: false,
        checkedAt: new Date().toISOString(),
      };
      console.error("Fystack custody check failed:", custodyError);
    }

    const explorerUrl = stellarExpertTxUrl(release.txHash);
    const tranche = recordReleasedTranche({
      escrowId,
      contractId: parsed.data.contractId,
      milestoneIndex,
      amountUsdc: releasedAmountUsdc,
      releasedAt: new Date().toISOString(),
      txHash: release.txHash,
      explorerUrl,
      simulated: false,
      fystackSettlementId: custody.fystackSettlementId,
      custodyStatus: custody.custodyStatus,
      treasuryUsdc: custody.treasuryUsdc,
    });

    return NextResponse.json({
      ok: true,
      simulated: false,
      released: true,
      txHash: release.txHash,
      explorerUrl,
      escrowId,
      milestoneIndex,
      amountUsdc: releasedAmountUsdc,
      fystackSettlementId: custody.fystackSettlementId,
      custodyStatus: custody.custodyStatus,
      treasuryUsdc: custody.treasuryUsdc,
      tranche,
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
    releaseOperationLock(lockKey);
  }
}
