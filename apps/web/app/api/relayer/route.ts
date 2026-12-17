import { NextRequest, NextResponse } from "next/server";

import { handleRouteError } from "@/lib/auth/http";
import { enforceAuthRateLimit } from "@/lib/auth/rate-limit";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY_BYTES = 200_000;

/**
 * Same-origin proxy for the Smart Account Kit relayer. The public SDF relayer
 * proxy rejects arbitrary browser Origins (including localhost and preview
 * deployments), so the browser talks to this route and the server forwards the
 * already-signed `{ func, auth }` or `{ xdr }` payload without an Origin header.
 */
export async function POST(request: NextRequest) {
  try {
    await enforceAuthRateLimit(request, "smart-account-relayer", {
      windowSeconds: 300,
      max: 20,
    });

    const raw = await request.text();
    if (!raw || raw.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { success: false, error: "Relayer request body is empty or too large." },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json(
        { success: false, error: "Relayer request body must be JSON." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Relayer request body must be a JSON object." },
        { status: 400 },
      );
    }

    const record = body as Record<string, unknown>;
    const isFuncAuth =
      typeof record.func === "string" &&
      Array.isArray(record.auth) &&
      record.auth.every((entry) => typeof entry === "string");
    const isSignedXdr = typeof record.xdr === "string";
    if (!isFuncAuth && !isSignedXdr) {
      return NextResponse.json(
        {
          success: false,
          error: "Relayer request must contain { func, auth } or { xdr }.",
        },
        { status: 400 },
      );
    }

    if (!env.smartAccount.relayerUrl) {
      return NextResponse.json(
        { success: false, error: "Relayer URL is not configured." },
        { status: 503 },
      );
    }

    const upstream = await fetch(env.smartAccount.relayerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw,
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });

    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
