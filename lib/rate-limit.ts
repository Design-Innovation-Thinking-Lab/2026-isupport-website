import { db } from "@/lib/db";

export type RateLimitResult = {
  ok: boolean;
  retryAfterSeconds: number;
};

// Tracks a counter for `key` within a sliding window of `windowSeconds`.
// The window resets once it expires, so a caller that waits it out gets a
// fresh allowance rather than being permanently blocked.
//
// Incrementing and reading the new count is one statement: Postgres applies
// concurrent upserts on the same key one after another, so a burst of
// simultaneous requests cannot all read the same old count and slip through.
// Blocked calls still increment the count but never move window_end, so they
// do not extend the block.
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + windowSeconds * 1000);

  // Times are passed in and cast to `timestamp` to match the UTC values Prisma
  // writes into the time-zone-less window_end column.
  const rows = await db.$queryRaw<{ count: number; window_end: Date }[]>`
    INSERT INTO rate_limits (key, count, window_end)
    VALUES (${key}, 1, ${windowEnd}::timestamp)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_end <= ${now}::timestamp
        THEN 1 ELSE rate_limits.count + 1 END,
      window_end = CASE WHEN rate_limits.window_end <= ${now}::timestamp
        THEN EXCLUDED.window_end ELSE rate_limits.window_end END
    RETURNING count, window_end
  `;

  const { count, window_end } = rows[0];
  if (count <= limit) return { ok: true, retryAfterSeconds: 0 };

  return {
    ok: false,
    retryAfterSeconds: Math.max(1, Math.ceil((window_end.getTime() - now.getTime()) / 1000)),
  };
}
