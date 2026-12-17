import { NextRequest, NextResponse } from "next/server";

import {
  handleRouteError,
  requireApiUser,
  unauthorizedResponse,
} from "@/lib/auth/http";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  getEscrow,
  isTrustlessWorkConfigured,
  readEscrowMilestones,
  releaseMilestone,
} from "@/lib/escrow";
import {
  getOwnedEscrow,
  markMilestoneReleased,
} from "@/lib/escrow-store";
import {
  recordFystackSettlement,
  type FystackSettlementRecord,
} from "@/lib/fystack";
import { acquireOperationLock, releaseOperationLock } from "@/lib/operation-lock";
import { releaseSchema } from "@/lib/schemas";
import {
  consumeStepUpGrant,
  stepUpParamsHash,
  stepUpReleaseParams,
} from "@/lib/auth/step-up";
import {
  fystackSettlementIdFor,
  getReleasedTranche,
  listReleasedTranches,
  recordReleasedTranche,
} from "@/lib/settlement-store";
import { stellarExpertTxUrl } from "@/lib/stellar";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

async function resolveMilestoneAmount(
  contractId: string,
  milestoneIndex: number,
  fallback: number,
): Promise<number> {
  try {
    const milestones = readEscrowMilestones(await getEscrow(contractId));
    const amount = Number(milestones[milestoneIndex]?.amount);
    return Number.isFinite(amount) && amount > 0 ? amount : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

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

    return NextResponse.json({
      ok: true,
      escrowId: owned.engagementId,
      tranches: await listReleasedTranches(owned.engagementId),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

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

  const milestoneIndex = parsed.data.milestoneIndex;

  try {
    const owned = await getOwnedEscrow(user.id, {
      engagementId: parsed.data.escrowId ?? null,
      contractId: parsed.data.contractId,
    });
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

    const milestone = owned.milestones.find(
      (item) => item.index === milestoneIndex,
    );
    if (!milestone) {
      return NextResponse.json(
        {
          ok: false,
          error: `Milestone ${milestoneIndex} does not exist on this escrow.`,
          code: "MILESTONE_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    const escrowId = owned.engagementId;
    const contractId = owned.contractId;
    const fallbackAmount = milestone.amountUsdc;

    // Idempotent retry: never submit a second Trustless Work release for a
    // milestone that is already recorded in the durable tranche store.
    const existing = await getReleasedTranche(escrowId, milestoneIndex);
    if (existing) {
      return NextResponse.json({
        ok: true,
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

    const stepUpParams = stepUpReleaseParams({
      engagementId: escrowId,
      contractId,
      milestoneIndex,
      amountUsdc: milestone.amountUsdc,
    });
    await consumeStepUpGrant({
      userId: user.id,
      action: "release",
      paramsHash: stepUpParamsHash(stepUpParams),
      token: parsed.data.stepUpToken,
    });

    const lockKey = `release:${escrowId}:${milestoneIndex}`;
    const lockToken = await acquireOperationLock(lockKey);
    if (!lockToken) {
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
      if (!isTrustlessWorkConfigured() || !env.stellar.platformSecret) {
        return NextResponse.json(
          {
            ok: false,
            error: "Trustless Work or the platform signer is not configured.",
            code: "TRUSTLESS_WORK_NOT_CONFIGURED",
            hint: "Set TRUSTLESS_WORK_API_KEY, STELLAR_PLATFORM_ADDRESS and STELLAR_PLATFORM_SECRET on the host.",
          },
          { status: 503 },
        );
      }

      const release = await releaseMilestone({
        contractId,
        // Trustless Work V2 only accepts G... release signers. The platform G...
        // relayer submits the release on behalf of the signed-in account owner.
        releaseSigner: env.stellar.platformAddress,
        milestoneIndexes: [milestoneIndex],
      });

      if (!release.txHash) {
        return NextResponse.json({
          ok: true,
          requiresSignature: true,
          unsignedXdr: release.unsignedXdr,
          escrowId,
          milestoneIndex,
          amountUsdc: fallbackAmount,
          fystackSettlementId: null,
          custodyStatus: "AWAITING_SIGNATURE",
        });
      }

      // Trust the escrow read-model over the caller's amount when available.
      const releasedAmountUsdc = await resolveMilestoneAmount(
        contractId,
        milestoneIndex,
        fallbackAmount,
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
          checkedAt: new Date().toISOString(),
        };
        console.error("Fystack custody check failed:", custodyError);
      }

      const explorerUrl = stellarExpertTxUrl(release.txHash);
      const tranche = await recordReleasedTranche({
        escrowId,
        contractId,
        milestoneIndex,
        amountUsdc: releasedAmountUsdc,
        releasedAt: new Date().toISOString(),
        txHash: release.txHash,
        explorerUrl,
        fystackSettlementId: custody.fystackSettlementId,
        custodyStatus: custody.custodyStatus,
        treasuryUsdc: custody.treasuryUsdc,
      });

      await markMilestoneReleased(owned.id, milestoneIndex);

      return NextResponse.json({
        ok: true,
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
    } finally {
      await releaseOperationLock(lockKey, lockToken);
    }
  } catch (error) {
    if (error instanceof AppError) return handleRouteError(error);
    return handleRouteError(error);
  }
}
