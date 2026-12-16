import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { env } from "./env";

export const STAGE_ACCESS_COOKIE = "tulay_stage_access";
const TOKEN_CONTEXT = "tulay-stage-access-v1";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function isStageGateActive(): boolean {
  return !env.demoMode;
}

export function isStageAccessConfigured(): boolean {
  return env.stage.accessCode.length > 0;
}

function sameSecret(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function signIssuedAt(issuedAt: string): string {
  return createHmac("sha256", env.stage.accessCode)
    .update(`${TOKEN_CONTEXT}:${issuedAt}`)
    .digest("hex");
}

export function issueStageToken(now = Date.now()): string {
  const issuedAt = String(now);
  return `${issuedAt}.${signIssuedAt(issuedAt)}`;
}

export function verifyStageToken(token: string | undefined | null): boolean {
  if (!token || !isStageAccessConfigured()) return false;

  const [issuedAt, digest] = token.split(".");
  if (!issuedAt || !digest) return false;

  const expected = signIssuedAt(issuedAt);
  if (!sameSecret(digest, expected)) return false;

  const issued = Number(issuedAt);
  if (!Number.isFinite(issued)) return false;

  const age = Date.now() - issued;
  return age >= -60_000 && age <= SESSION_TTL_MS;
}

export function verifyStageAccessCode(input: string): boolean {
  if (!isStageAccessConfigured()) return false;
  return sameSecret(input.trim(), env.stage.accessCode);
}

export function isStageAuthorized(request: NextRequest): boolean {
  if (!isStageGateActive()) return true;
  if (!isStageAccessConfigured()) return false;
  return verifyStageToken(request.cookies.get(STAGE_ACCESS_COOKIE)?.value);
}

export function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  return (
    request.nextUrl.protocol === "https:" || forwardedProto === "https"
  );
}

/**
 * Returns an error response when a live-mode request has not been unlocked
 * with the stage access code. Demo mode is always open.
 */
export function stageAccessBlockResponse(
  request: NextRequest,
): NextResponse | null {
  if (!isStageGateActive()) return null;

  if (!isStageAccessConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Live mode is locked because the stage access code is not configured on this server.",
        code: "STAGE_ACCESS_NOT_CONFIGURED",
        hint: "Set TULAY_STAGE_ACCESS_CODE to a non-empty secret, restart the server, then unlock the live demo.",
      },
      { status: 503 },
    );
  }

  if (!isStageAuthorized(request)) {
    return NextResponse.json(
      {
        ok: false,
        error: "This live testnet action requires the stage access code.",
        code: "STAGE_ACCESS_REQUIRED",
        hint: "Open the lock button in the header and enter the stage access code.",
      },
      { status: 401 },
    );
  }

  return null;
}

export function stageSessionCookieOptions(request: NextRequest) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(request),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}
