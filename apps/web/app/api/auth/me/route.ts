import { NextResponse } from "next/server";

import { handleRouteError, unauthorizedResponse } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorizedResponse();
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        smartAccountId: user.smartAccountId,
        displayName: user.displayName,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
