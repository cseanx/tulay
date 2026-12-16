import { NextResponse } from "next/server";

import { checkDatabase } from "@/lib/db";
import { env, integrationState } from "@/lib/env";
import type { IntegrationHealth } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  let database: IntegrationHealth["database"] = "unconfigured";

  if (env.database.url) {
    try {
      await checkDatabase();
      database = "live";
    } catch (error) {
      database = "error";
      console.error("Neon Postgres health check failed:", error);
    }
  }

  const health: IntegrationHealth = {
    ok: database === "live",
    database,
    network: env.stellar.network,
    contractId: env.stellar.bridgeContractId || null,
    integrations: integrationState,
  };

  return NextResponse.json(health, { status: health.ok ? 200 : 503 });
}
