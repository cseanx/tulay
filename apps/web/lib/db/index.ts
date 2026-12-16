import "server-only";

import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../env";
import * as schema from "./schema";

const globalForDb = globalThis as typeof globalThis & {
  __tulayPgPool?: Pool;
  __tulayDrizzle?: NodePgDatabase<typeof schema>;
};

function databaseUrl(): string {
  const url = env.database.url;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Add your Neon Postgres connection string to apps/web/.env.local.",
    );
  }
  return url;
}

function pool(): Pool {
  if (!globalForDb.__tulayPgPool) {
    globalForDb.__tulayPgPool = new Pool({
      connectionString: databaseUrl(),
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      allowExitOnIdle: true,
    });
  }
  return globalForDb.__tulayPgPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.__tulayDrizzle) {
    globalForDb.__tulayDrizzle = drizzle(pool(), { schema });
  }
  return globalForDb.__tulayDrizzle;
}

export async function checkDatabase(): Promise<boolean> {
  await getDb().execute(sql`select 1`);
  return true;
}

export async function closeDb(): Promise<void> {
  const current = globalForDb.__tulayPgPool;
  if (!current) return;
  globalForDb.__tulayPgPool = undefined;
  globalForDb.__tulayDrizzle = undefined;
  await current.end();
}
