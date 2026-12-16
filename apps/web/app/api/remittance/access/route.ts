import { NextRequest, NextResponse } from "next/server";

import {
  STAGE_ACCESS_COOKIE,
  isStageAccessConfigured,
  isStageAuthorized,
  isStageGateActive,
  issueStageToken,
  stageSessionCookieOptions,
  verifyStageAccessCode,
} from "@/lib/stage-access";

export const dynamic = "force-dynamic";

function accessState(request: NextRequest) {
  return {
    required: isStageGateActive(),
    configured: isStageAccessConfigured(),
    authorized: isStageAuthorized(request),
  };
}

export async function GET(request: NextRequest) {
  return NextResponse.json({ ok: true, ...accessState(request) });
}

export async function POST(request: NextRequest) {
  if (!isStageGateActive()) {
    return NextResponse.json({
      ok: true,
      ...accessState(request),
    });
  }

  if (!isStageAccessConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "Stage access is not configured on this server.",
        code: "STAGE_ACCESS_NOT_CONFIGURED",
        hint: "Set TULAY_STAGE_ACCESS_CODE and restart the server.",
      },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  const code = typeof body?.code === "string" ? body.code : "";

  if (!verifyStageAccessCode(code)) {
    return NextResponse.json(
      {
        ok: false,
        error: "That stage access code is not correct.",
        code: "STAGE_ACCESS_INVALID",
      },
      { status: 401 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    ...accessState(request),
    authorized: true,
  });
  response.cookies.set(
    STAGE_ACCESS_COOKIE,
    issueStageToken(),
    stageSessionCookieOptions(request),
  );
  return response;
}

export async function DELETE(request: NextRequest) {
  const response = NextResponse.json({
    ok: true,
    ...accessState(request),
    authorized: false,
  });
  response.cookies.set(STAGE_ACCESS_COOKIE, "", {
    ...stageSessionCookieOptions(request),
    maxAge: 0,
  });
  return response;
}
