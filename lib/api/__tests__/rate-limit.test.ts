import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRateLimit,
  getClientIp,
  rateLimitedResponse,
  _resetStore,
  API_RATE_LIMIT,
  IMPORT_RATE_LIMIT,
  type RateLimitConfig,
} from '../rate-limit';

beforeEach(() => {
  _resetStore();
});

// --- checkRateLimit ---

describe('checkRateLimit', () => {
  const config: RateLimitConfig = { maxRequests: 3, windowMs: 1000 };

  it('allows requests under the limit', () => {
    const r1 = checkRateLimit('test:a', config);
    const r2 = checkRateLimit('test:a', config);
    const r3 = checkRateLimit('test:a', config);
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, true);
  });

  it('blocks when limit is exceeded', () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit('test:b', config);
    }
    const result = checkRateLimit('test:b', config);
    assert.equal(result.allowed, false);
    assert.ok(result.retryAfterMs >= 0);
  });

  it('returns retryAfterMs >= 0 when blocked', () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit('test:c', config);
    }
    const result = checkRateLimit('test:c', config);
    assert.equal(result.allowed, false);
    assert.equal(typeof result.retryAfterMs, 'number');
    assert.ok(result.retryAfterMs >= 0);
  });

  it('resets after the window expires', async () => {
    const shortConfig: RateLimitConfig = { maxRequests: 1, windowMs: 50 };
    const r1 = checkRateLimit('test:d', shortConfig);
    assert.equal(r1.allowed, true);

    const r2 = checkRateLimit('test:d', shortConfig);
    assert.equal(r2.allowed, false);

    // Wait for window to expire
    await new Promise((resolve) => setTimeout(resolve, 60));

    const r3 = checkRateLimit('test:d', shortConfig);
    assert.equal(r3.allowed, true);
  });

  it('isolates keys from each other', () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit('test:x', config);
    }
    // x is exhausted
    assert.equal(checkRateLimit('test:x', config).allowed, false);
    // y is unaffected
    assert.equal(checkRateLimit('test:y', config).allowed, true);
  });

  it('prunes stale entries on each call', async () => {
    const shortConfig: RateLimitConfig = { maxRequests: 1, windowMs: 50 };
    checkRateLimit('stale:1', shortConfig);
    checkRateLimit('stale:2', shortConfig);

    await new Promise((resolve) => setTimeout(resolve, 60));

    // This call should prune both stale entries
    checkRateLimit('stale:3', shortConfig);
    // Verify stale keys are gone by checking they allow requests again
    assert.equal(checkRateLimit('stale:1', shortConfig).allowed, true);
    assert.equal(checkRateLimit('stale:2', shortConfig).allowed, true);
  });
});

// --- Per-IP API rate limit acceptance test ---

describe('per-IP API rate limit (60 req / 60s)', () => {
  it('blocks the 61st request within the window', () => {
    const config: RateLimitConfig = { maxRequests: 60, windowMs: 60_000 };
    for (let i = 0; i < 60; i++) {
      const r = checkRateLimit('ip:192.168.1.1', config);
      assert.equal(r.allowed, true, `request ${i + 1} should be allowed`);
    }
    const blocked = checkRateLimit('ip:192.168.1.1', config);
    assert.equal(blocked.allowed, false);
  });
});

// --- Per-seller import rate limit acceptance test ---

describe('per-seller import rate limit (5 / hour)', () => {
  it('blocks the 6th import within the window', () => {
    const config: RateLimitConfig = { maxRequests: 5, windowMs: 60 * 60 * 1000 };
    for (let i = 0; i < 5; i++) {
      const r = checkRateLimit('import:seller-abc', config);
      assert.equal(r.allowed, true, `import ${i + 1} should be allowed`);
    }
    const blocked = checkRateLimit('import:seller-abc', config);
    assert.equal(blocked.allowed, false);
  });
});

// --- getClientIp ---

describe('getClientIp', () => {
  it('returns IP from x-forwarded-for header', () => {
    const req = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '10.0.0.1' },
    });
    assert.equal(getClientIp(req), '10.0.0.1');
  });

  it('returns first IP from comma-separated x-forwarded-for', () => {
    const req = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '10.0.0.1, 172.16.0.1, 192.168.1.1' },
    });
    assert.equal(getClientIp(req), '10.0.0.1');
  });

  it('returns "unknown" when x-forwarded-for is missing', () => {
    const req = new Request('http://localhost');
    assert.equal(getClientIp(req), 'unknown');
  });

  it('trims whitespace from extracted IP', () => {
    const req = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '  10.0.0.1 , 172.16.0.1' },
    });
    assert.equal(getClientIp(req), '10.0.0.1');
  });
});

// --- rateLimitedResponse ---

describe('rateLimitedResponse', () => {
  it('returns 429 status with canonical error shape', async () => {
    const res = rateLimitedResponse(5000);
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('Content-Type'), 'application/json');
    assert.equal(res.headers.get('Retry-After'), '5');

    const body = await res.json();
    assert.equal(body.error, 'RATE_LIMITED');
    assert.equal(body.message, 'Too many requests. Please wait and try again.');
  });

  it('rounds Retry-After header up to nearest second', async () => {
    const res = rateLimitedResponse(1500);
    assert.equal(res.headers.get('Retry-After'), '2');
  });
});

// --- Default configs ---

describe('default configs', () => {
  it('API_RATE_LIMIT is 60 requests per 60 seconds', () => {
    assert.equal(API_RATE_LIMIT.maxRequests, 60);
    assert.equal(API_RATE_LIMIT.windowMs, 60_000);
  });

  it('IMPORT_RATE_LIMIT is 5 requests per hour', () => {
    assert.equal(IMPORT_RATE_LIMIT.maxRequests, 5);
    assert.equal(IMPORT_RATE_LIMIT.windowMs, 3_600_000);
  });
});
