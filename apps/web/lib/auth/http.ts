import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { toAppError } from "../errors";
import { getCurrentUser, type AuthUser } from "./session";

export function errorResponse(input: {
  status: number;
  error: string;
  code: string;
  hint?: string;
}): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: input.error,
      code: input.code,
      hint: input.hint,
    },
    { status: input.status },
  );
}

export function unauthorizedResponse(): NextResponse {
  return errorResponse({
    status: 401,
    error: "Sign in with your passkey to continue.",
    code: "UNAUTHENTICATED",
  });
}

export async function requireApiUser(): Promise<AuthUser | null> {
  return getCurrentUser();
}

export function handleRouteError(error: unknown): NextResponse {
  const appError = toAppError(error);
  if (appError.status >= 500) {
    console.error("API route error:", error);
  }
  return errorResponse({
    status: appError.status,
    error: appError.message,
    code: appError.code,
    hint: appError.hint,
  });
}

export async function readJsonObject(
  request: NextRequest,
): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}
