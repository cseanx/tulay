import { NextResponse } from "next/server";

import { env, integrationState } from "@/lib/env";
import type { IntegrationHealth } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const health: IntegrationHealth = {
    ok: true,
    demoMode: env.demoMode,
    network: env.stellar.network,
    contractId: env.stellar.bridgeContractId || null,
    integrations: integrationState,
  };

  return NextResponse.json(health);
}
