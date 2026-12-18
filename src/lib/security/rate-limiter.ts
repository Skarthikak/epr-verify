import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb, hasDatabaseConnectionConfigured } from "@/lib/db";
import { apiRateLimits } from "@/lib/schema";

const WINDOW_MS = 60_000;
const developmentBuckets = new Map<string, { count: number; resetAt: number }>();

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

function requestIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    "unknown"
  );
}

function developmentRateLimit(
  key: string,
  limit: number,
  now: number,
): RateLimitResult {
  if (developmentBuckets.size > 10_000) {
    for (const [bucketKey, bucket] of developmentBuckets) {
      if (bucket.resetAt <= now) developmentBuckets.delete(bucketKey);
    }
  }

  const current = developmentBuckets.get(key);
  const bucket =
    current && current.resetAt > now
      ? current
      : { count: 0, resetAt: now + WINDOW_MS };
  bucket.count += 1;
  developmentBuckets.set(key, bucket);

  return {
    allowed: bucket.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export async function rateLimitRequest(
  request: Request,
  scope: string,
  limit: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const key = createHash("sha256")
    .update(`${scope}\u0000${requestIp(request)}`)
    .digest("hex");

  if (!(await hasDatabaseConnectionConfigured())) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_URL is required for production rate limiting.");
    }
    return developmentRateLimit(key, limit, now);
  }

  const windowStartedAt = new Date(now);
  const expiredBefore = new Date(now - WINDOW_MS);
  const expiredBeforeIso = expiredBefore.toISOString();
  const windowStartedAtIso = windowStartedAt.toISOString();
  const [bucket] = await (await getDb())
    .insert(apiRateLimits)
    .values({ key, windowStartedAt, count: 1 })
    .onConflictDoUpdate({
      target: apiRateLimits.key,
      set: {
        windowStartedAt: sql`
          case
            when ${apiRateLimits.windowStartedAt} <= ${expiredBeforeIso}
              then ${windowStartedAtIso}
            else ${apiRateLimits.windowStartedAt}
          end`,
        count: sql`
          case
            when ${apiRateLimits.windowStartedAt} <= ${expiredBeforeIso}
              then 1
            else ${apiRateLimits.count} + 1
          end`,
      },
    })
    .returning({
      count: apiRateLimits.count,
      windowStartedAt: apiRateLimits.windowStartedAt,
    });

  if (!bucket) {
    throw new Error("Rate limit state could not be persisted.");
  }

  return {
    allowed: bucket.count <= limit,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((bucket.windowStartedAt.getTime() + WINDOW_MS - now) / 1000),
    ),
  };
}
