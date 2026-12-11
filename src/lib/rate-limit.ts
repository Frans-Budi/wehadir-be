import { ApiError } from "./http";

/**
 * Minimal fixed-window in-memory rate limiter.
 */

const buckets = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitRule {
  /** Window length in seconds. */
  window: number;
  /** Maximum requests per window, per IP. */
  max: number;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");

  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();

    if (first) return first;
  }

  return "local";
}

export function rateLimitOrThrow(key: string, ip: string, rule: RateLimitRule): void {
  const now = Date.now();
  const bucketKey = `${key}:${ip}`;
  const bucket = buckets.get(bucketKey);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + rule.window * 1000 });
    return;
  }

  if (bucket.count >= rule.max) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.",
    );
  }

  bucket.count += 1;
}
