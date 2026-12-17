import "server-only";

import type { NextRequest } from "next/server";

import { env } from "../env";

export type WebAuthnRequestContext = {
  rpId: string;
  rpName: string;
  expectedOrigin: string;
  requestOrigin: string;
};

function requestOriginFrom(request: NextRequest): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const host =
    forwardedHost ||
    request.headers.get("host") ||
    request.nextUrl.host;
  const proto =
    forwardedProto || request.nextUrl.protocol.replace(/:$/, "") || "https";
  return `${proto}://${host}`;
}

export function getWebAuthnContext(
  request: NextRequest,
): WebAuthnRequestContext {
  const requestOrigin = requestOriginFrom(request);
  const expectedOrigin = env.auth.origin || requestOrigin;
  const rpId =
    env.auth.rpId || new URL(expectedOrigin).hostname;

  return {
    rpId,
    rpName: env.appName,
    expectedOrigin,
    requestOrigin,
  };
}

export function isHttpsRequest(request: NextRequest): boolean {
  const origin = env.auth.origin || requestOriginFrom(request);
  return origin.startsWith("https://");
}

export function clientIpFrom(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}
