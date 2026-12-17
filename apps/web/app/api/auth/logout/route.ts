import { NextRequest, NextResponse } from "next/server";

import { handleRouteError } from "@/lib/auth/http";
import {
  clearSessionCookie,
  getSessionToken,
  revokeSessionByToken,
} from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const token = await getSessionToken();
    if (token) {
      await revokeSessionByToken(token);
    }
    await clearSessionCookie(request);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
