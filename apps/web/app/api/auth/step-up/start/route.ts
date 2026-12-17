import { NextRequest, NextResponse } from "next/server";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/server";
import { eq } from "drizzle-orm";

import { storeAuthChallenge } from "@/lib/auth/challenges";
import { getWebAuthnContext } from "@/lib/auth/config";
import {
  errorResponse,
  handleRouteError,
  readJsonObject,
  requireApiUser,
  unauthorizedResponse,
} from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import {
  stepUpCashoutParams,
  stepUpParamsHash,
  stepUpReleaseParams,
  type StepUpAction,
} from "@/lib/auth/step-up";
import { buildAuthenticationOptions } from "@/lib/auth/webauthn";
import { getDb } from "@/lib/db";
import { webauthnCredentials } from "@/lib/db/schema";
import { getOwnedEscrow } from "@/lib/escrow-store";
import { releaseStepUpStartSchema, settleQrSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (!user) return unauthorizedResponse();

  try {
    await enforceAuthRateLimit(request, "step_up:start", { max: 60 });
    const body = await readJsonObject(request);
    if (!body) {
      return errorResponse({
        status: 400,
        error: "Invalid passkey confirmation request.",
        code: "VALIDATION_ERROR",
      });
    }

    const rawAction = body.action;
    if (rawAction !== "release" && rawAction !== "cashout") {
      return errorResponse({
        status: 400,
        error: "step-up action must be release or cashout.",
        code: "VALIDATION_ERROR",
      });
    }
    const action: StepUpAction = rawAction;

    let params: Record<string, unknown>;

    if (action === "release") {
      const parsed = releaseStepUpStartSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse({
          status: 400,
          error: "Invalid release confirmation request.",
          code: "VALIDATION_ERROR",
          hint: parsed.error.issues[0]?.message,
        });
      }

      const owned = await getOwnedEscrow(user.id, {
        engagementId: parsed.data.escrowId ?? null,
        contractId: parsed.data.contractId,
      });
      if (!owned) {
        return errorResponse({
          status: 404,
          error: "That escrow was not found for your account.",
          code: "ESCROW_NOT_FOUND",
        });
      }

      const milestone = owned.milestones.find(
        (item) => item.index === parsed.data.milestoneIndex,
      );
      if (!milestone) {
        return errorResponse({
          status: 404,
          error: `Milestone ${parsed.data.milestoneIndex} does not exist on this escrow.`,
          code: "MILESTONE_NOT_FOUND",
        });
      }

      params = stepUpReleaseParams({
        engagementId: owned.engagementId,
        contractId: owned.contractId,
        milestoneIndex: milestone.index,
        amountUsdc: milestone.amountUsdc,
      });
    } else {
      const parsed = settleQrSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse({
          status: 400,
          error: "Invalid QR cash-out confirmation request.",
          code: "VALIDATION_ERROR",
          hint: parsed.error.issues[0]?.message,
        });
      }

      const { qrString, country, escrowId, milestoneIndex } = parsed.data;
      const hasTrancheLink = Boolean(escrowId) && milestoneIndex !== undefined;
      if (hasTrancheLink) {
        const owned = await getOwnedEscrow(user.id, {
          engagementId: escrowId!,
        });
        if (!owned) {
          return errorResponse({
            status: 404,
            error: "That released tranche was not found.",
            code: "TRANCH_NOT_FOUND",
          });
        }
      }

      const amountLocal =
        parsed.data.amountLocal ?? parsed.data.amountPhp ?? 0;
      params = stepUpCashoutParams({
        qrString,
        amountLocal,
        country,
        escrowId: hasTrancheLink ? escrowId! : null,
        milestoneIndex: hasTrancheLink ? milestoneIndex! : null,
      });
    }

    const paramsHash = stepUpParamsHash(params);
    const credentials = await getDb()
      .select({
        credentialId: webauthnCredentials.credentialId,
        transports: webauthnCredentials.transports,
      })
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.userId, user.id));

    if (credentials.length === 0) {
      return errorResponse({
        status: 403,
        error: "No passkey is registered for this account.",
        code: "NO_PASSKEY_REGISTERED",
      });
    }

    const context = getWebAuthnContext(request);
    const optionsJSON = await buildAuthenticationOptions({
      rpId: context.rpId,
      allowCredentials: credentials.map((credential) => ({
        id: credential.credentialId,
        transports:
          (credential.transports as AuthenticatorTransportFuture[] | null) ??
          undefined,
      })),
    });

    const stored = await storeAuthChallenge({
      type: "step_up",
      challenge: optionsJSON.challenge,
      userId: user.id,
      payload: { action, paramsHash },
    });

    return NextResponse.json({
      ok: true,
      challengeId: stored.id,
      optionsJSON,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
