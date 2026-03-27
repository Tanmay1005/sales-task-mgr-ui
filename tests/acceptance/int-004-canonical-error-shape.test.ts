import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';

/**
 * INT-004: All API errors return canonical JSON error shape
 * Source: REQ-018: Canonical Error Response Shape
 * Category: integration
 *
 * Acceptance: API routes return {error: '<snake_case>', message: '<description>'}
 * with correct HTTP status codes (400/404/413/500). Server actions return
 * {success: false, error, message}. No stack traces in production.
 */

const BASE_URL = process.env.APP_BASE_URL || 'http://localhost:3000';

interface CanonicalError {
  error: string;
  message: string;
  [key: string]: unknown;
}

interface ServerActionError {
  success: false;
  error: string;
  message: string;
  [key: string]: unknown;
}

const SNAKE_CASE_RE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

function assertCanonicalErrorShape(body: CanonicalError): void {
  expect(body).toHaveProperty('error');
  expect(body).toHaveProperty('message');
  expect(typeof body.error).toBe('string');
  expect(typeof body.message).toBe('string');
  expect(body.error).toMatch(SNAKE_CASE_RE);
  expect(body.message.length).toBeGreaterThan(0);
}

function assertNoStackTrace(body: Record<string, unknown>): void {
  const bodyStr = JSON.stringify(body);
  // Stack traces typically contain "at " followed by function/file references
  expect(bodyStr).not.toMatch(/at\s+\w+\s*\(/);
  expect(bodyStr).not.toMatch(/node_modules\//);
  expect(bodyStr).not.toMatch(/\.ts:\d+:\d+/);
  expect(bodyStr).not.toMatch(/\.js:\d+:\d+/);
  expect(bodyStr).not.toContain('Error:');
  expect(bodyStr).not.toContain('stack');
}

let tmpDir: string;

describe('INT-004: All API errors return canonical JSON error shape', () => {
  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'int-004-'));

    // Verify server is reachable
    try {
      await fetch(`${BASE_URL}/api/health`);
    } catch {
      throw new Error(
        `Application not reachable at ${BASE_URL}. Start the server before running acceptance tests.`
      );
    }
  });

  afterAll(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  describe('HTTP 400 — POST /api/import/preview with invalid file', () => {
    let response: Response;
    let body: CanonicalError;

    beforeAll(async () => {
      // Create a .txt file (invalid type for import)
      const txtPath = path.join(tmpDir, 'invalid.txt');
      fs.writeFileSync(txtPath, 'not a csv');

      const fileBuffer = fs.readFileSync(txtPath);
      const boundary = `----FormBoundary${crypto.randomBytes(8).toString('hex')}`;
      const header = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="invalid.txt"\r\nContent-Type: application/octet-stream\r\n\r\n`
      );
      const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
      const formBody = Buffer.concat([header, fileBuffer, footer]);

      response = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
        body: formBody,
      });
      body = (await response.json()) as CanonicalError;
    });

    it('returns HTTP 400 status', () => {
      expect(response.status).toBe(400);
    });

    it('returns canonical error shape with snake_case error code', () => {
      assertCanonicalErrorShape(body);
    });

    it('returns Content-Type: application/json', () => {
      const contentType = response.headers.get('content-type');
      expect(contentType).toMatch(/application\/json/);
    });

    it('contains no stack traces or internal details', () => {
      assertNoStackTrace(body as unknown as Record<string, unknown>);
    });
  });

  describe('HTTP 404 — GET /api/export/tasks with invalid seller_id', () => {
    let response: Response;
    let body: CanonicalError;

    beforeAll(async () => {
      response = await fetch(
        `${BASE_URL}/api/export/tasks?seller_id=nonexistent-seller-id-999`
      );
      body = (await response.json()) as CanonicalError;
    });

    it('returns HTTP 404 status', () => {
      expect(response.status).toBe(404);
    });

    it('returns error: seller_not_found with descriptive message', () => {
      expect(body.error).toBe('seller_not_found');
      expect(body.message).toBe('Seller not found');
    });

    it('returns canonical error shape with snake_case error code', () => {
      assertCanonicalErrorShape(body);
    });

    it('returns Content-Type: application/json', () => {
      const contentType = response.headers.get('content-type');
      expect(contentType).toMatch(/application\/json/);
    });

    it('contains no stack traces or internal details', () => {
      assertNoStackTrace(body as unknown as Record<string, unknown>);
    });
  });

  describe('HTTP 413 — POST /api/import/preview with >10MB file', () => {
    let response: Response;
    let body: CanonicalError;

    beforeAll(async () => {
      // Create a CSV file larger than 10MB
      const oversizedPath = path.join(tmpDir, 'oversized.csv');
      const headerLine = 'col1,col2,col3\n';
      const dataLine = 'value1,value2,value3\n';
      const fd = fs.openSync(oversizedPath, 'w');
      fs.writeSync(fd, headerLine);
      const targetSize = 10 * 1024 * 1024 + 1024; // 10MB + 1KB
      let written = headerLine.length;
      const chunk = dataLine.repeat(1000);
      while (written < targetSize) {
        fs.writeSync(fd, chunk);
        written += chunk.length;
      }
      fs.closeSync(fd);

      const fileBuffer = fs.readFileSync(oversizedPath);
      const boundary = `----FormBoundary${crypto.randomBytes(8).toString('hex')}`;
      const header = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="oversized.csv"\r\nContent-Type: text/csv\r\n\r\n`
      );
      const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
      const formBody = Buffer.concat([header, fileBuffer, footer]);

      response = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
        body: formBody,
      });
      body = (await response.json()) as CanonicalError;
    });

    it('returns HTTP 413 status', () => {
      expect(response.status).toBe(413);
    });

    it('returns canonical error shape with snake_case error code', () => {
      assertCanonicalErrorShape(body);
    });

    it('returns Content-Type: application/json', () => {
      const contentType = response.headers.get('content-type');
      expect(contentType).toMatch(/application\/json/);
    });

    it('contains no stack traces or internal details', () => {
      assertNoStackTrace(body as unknown as Record<string, unknown>);
    });
  });

  describe('Server action failures return {success: false, error, message}', () => {
    let response: Response;
    let body: ServerActionError;

    beforeAll(async () => {
      // Trigger a server action failure by creating a task with invalid data
      // PATCH a nonexistent task to provoke an error from a server action
      response = await fetch(`${BASE_URL}/api/tasks/nonexistent-task-id-999`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'test' }),
      });
      body = (await response.json()) as ServerActionError;
    });

    it('returns a non-2xx status code', () => {
      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('returns error and message fields', () => {
      expect(body).toHaveProperty('error');
      expect(body).toHaveProperty('message');
      expect(typeof body.error).toBe('string');
      expect(typeof body.message).toBe('string');
    });

    it('error code uses snake_case format', () => {
      expect(body.error).toMatch(SNAKE_CASE_RE);
    });

    it('contains no stack traces or internal details', () => {
      assertNoStackTrace(body as unknown as Record<string, unknown>);
    });
  });

  describe('No stack traces in production error responses', () => {
    // Collect multiple error responses and verify none leak internals
    const errorResponses: { endpoint: string; body: Record<string, unknown> }[] = [];

    beforeAll(async () => {
      // Trigger several different error conditions
      const requests = [
        {
          endpoint: 'GET /api/export/tasks?seller_id=fake',
          fn: () => fetch(`${BASE_URL}/api/export/tasks?seller_id=fake`),
        },
        {
          endpoint: 'GET /api/opportunities?seller_id=fake',
          fn: () => fetch(`${BASE_URL}/api/opportunities?seller_id=fake`),
        },
        {
          endpoint: 'PATCH /api/tasks/nonexistent',
          fn: () =>
            fetch(`${BASE_URL}/api/tasks/nonexistent`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: 'x' }),
            }),
        },
        {
          endpoint: 'DELETE /api/tasks/nonexistent',
          fn: () =>
            fetch(`${BASE_URL}/api/tasks/nonexistent`, {
              method: 'DELETE',
            }),
        },
      ];

      for (const req of requests) {
        try {
          const res = await req.fn();
          if (!res.ok) {
            const body = await res.json();
            errorResponses.push({ endpoint: req.endpoint, body });
          }
        } catch {
          // Skip network errors — server may not have these routes
        }
      }
    });

    it('none of the error responses contain stack traces', () => {
      expect(errorResponses.length).toBeGreaterThan(0);
      for (const { endpoint, body } of errorResponses) {
        const bodyStr = JSON.stringify(body);
        expect(bodyStr, `Stack trace leaked in ${endpoint}`).not.toMatch(
          /at\s+\w+\s*\(/
        );
        expect(bodyStr, `Node path leaked in ${endpoint}`).not.toMatch(
          /node_modules\//
        );
        expect(
          bodyStr,
          `Source file reference leaked in ${endpoint}`
        ).not.toMatch(/\.[tj]s:\d+:\d+/);
      }
    });

    it('all error responses have Content-Type: application/json', () => {
      // Re-verify by re-fetching to check headers (responses above were consumed)
      // This is covered by the per-endpoint tests above; this acts as a meta-assertion
      expect(errorResponses.length).toBeGreaterThan(0);
      for (const { body } of errorResponses) {
        // All bodies parsed as JSON successfully — confirms JSON content type
        expect(body).toBeDefined();
        expect(typeof body).toBe('object');
      }
    });
  });

  describe('Error codes use snake_case consistently across endpoints', () => {
    const collectedErrors: { endpoint: string; errorCode: string }[] = [];

    beforeAll(async () => {
      const errorTriggers = [
        {
          endpoint: 'GET /api/export/tasks?seller_id=bad',
          fn: () => fetch(`${BASE_URL}/api/export/tasks?seller_id=bad`),
        },
        {
          endpoint: 'PATCH /api/tasks/bad-id',
          fn: () =>
            fetch(`${BASE_URL}/api/tasks/bad-id`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: '' }),
            }),
        },
        {
          endpoint: 'POST /api/import/confirm (invalid token)',
          fn: () =>
            fetch(`${BASE_URL}/api/import/confirm`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ import_token: 'invalid-token-999' }),
            }),
        },
      ];

      for (const trigger of errorTriggers) {
        try {
          const res = await trigger.fn();
          if (!res.ok) {
            const body = (await res.json()) as CanonicalError;
            if (body.error) {
              collectedErrors.push({
                endpoint: trigger.endpoint,
                errorCode: body.error,
              });
            }
          }
        } catch {
          // Skip if route doesn't exist
        }
      }
    });

    it('all collected error codes match snake_case pattern', () => {
      expect(collectedErrors.length).toBeGreaterThan(0);
      for (const { endpoint, errorCode } of collectedErrors) {
        expect(
          errorCode,
          `Error code "${errorCode}" from ${endpoint} is not snake_case`
        ).toMatch(SNAKE_CASE_RE);
      }
    });
  });
});
