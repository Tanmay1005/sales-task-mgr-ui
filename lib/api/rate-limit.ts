import { createErrorResponse, getHttpStatus } from './errors';

export type RateLimitConfig = {
  maxRequests: number;
  windowMs: number;
};

type RateLimitEntry = {
  timestamps: number[];
};

/**
 * In-memory sliding-window rate limiter.
 * Counters reset on server restart (intentional per NFR-011).
 */
const store = new Map<string, RateLimitEntry>();

/**
 * Check whether a request identified by `key` is allowed under the given config.
 * Prunes stale timestamps on every call to prevent unbounded memory growth.
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const windowStart = now - config.windowMs;

  // Prune all entries with expired windows (full-store sweep)
  for (const [k, entry] of store) {
    if (entry.timestamps.length === 0 || entry.timestamps[entry.timestamps.length - 1] < windowStart) {
      store.delete(k);
    }
  }

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Remove timestamps outside the current window
  entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

  if (entry.timestamps.length >= config.maxRequests) {
    const oldestInWindow = entry.timestamps[0];
    const retryAfterMs = oldestInWindow + config.windowMs - now;
    console.warn(`Rate limit hit for key prefix: ${key.split(':')[0]}:`);
    return { allowed: false, retryAfterMs: Math.max(retryAfterMs, 0) };
  }

  entry.timestamps.push(now);
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * Extract client IP from a Request object.
 * Uses x-forwarded-for (first IP if comma-separated), falls back to "unknown".
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (!forwarded) {
    return 'unknown';
  }
  // Take the first IP in a comma-separated list (leftmost = original client)
  return forwarded.split(',')[0].trim();
}

/** Default rate limit for general API routes: 60 requests per 60 seconds per IP. */
export const API_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 60,
  windowMs: 60_000,
};

/** Rate limit for CSV imports: 5 imports per hour per seller. */
export const IMPORT_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 60 * 60 * 1000,
};

/**
 * Build a 429 JSON Response using the canonical error shape.
 */
export function rateLimitedResponse(retryAfterMs: number): Response {
  const body = createErrorResponse('RATE_LIMITED', 'Too many requests. Please wait and try again.');
  const status = getHttpStatus('RATE_LIMITED');
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Retry-After': String(Math.ceil(retryAfterMs / 1000)),
    },
  });
}

/** Clear all entries — exposed for testing only. */
export function _resetStore(): void {
  store.clear();
}
