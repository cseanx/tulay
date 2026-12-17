import "server-only";

import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";

import { getDb } from "../db";
import { AppError } from "../errors";
import { clientIpFrom } from "./config";

const DEFAULT_WINDOW_SECONDS = 5 * 60;
const DEFAULT_MAX_ATTEMPTS = 30;

/**
 * Fixed-window, database-backed rate limit for auth endpoints. Shared across
 * serverless instances because the counter lives in Postgres.
 */
export async function enforceAuthRateLimit(
  request: NextRequest,
  action: string,
  options: { windowSeconds?: number; max?: number } = {},
): Promise<void> {
  const windowSeconds = options.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
  const max = options.max ?? DEFAULT_MAX_ATTEMPTS;
  const key = `${action}:${clientIpFrom(request)}`;

  const result = await getDb().execute(sql`
    insert into auth_rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case
        when auth_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
          then 1
        else auth_rate_limits.count + 1
      end,
      window_start = case
        when auth_rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
          then now()
        else auth_rate_limits.window_start
      end
    returning count
  `);

  const row = (result.rows?.[0] ?? null) as { count?: number } | null;
  const count = Number(row?.count ?? 0);
  if (count > max) {
    throw new AppError("Too many attempts. Wait a few minutes and try again.", {
      code: "RATE_LIMITED",
      status: 429,
    });
  }
}
