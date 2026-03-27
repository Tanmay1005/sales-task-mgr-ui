import { describe, it, expect, beforeAll } from 'vitest';
import crypto from 'node:crypto';

/**
 * NEG-008: Attempt CSV export with invalid seller ID
 * Source: REQ-015: CSV Export — Tasks
 * Category: negative (critical)
 *
 * Verifies that both /api/export/tasks and /api/export/opportunities
 * return HTTP 404 with {error: 'seller_not_found', message: 'Seller not found'}
 * when given a nonexistent seller ID.
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// A UUID that should never exist in the database
const NONEXISTENT_SELLER_ID = crypto.randomUUID();

describe('NEG-008: Attempt CSV export with invalid seller ID', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }
  });

  describe('GET /api/export/tasks with nonexistent seller_id', () => {
    let response: Response;
    let body: { error?: string; message?: string };

    beforeAll(async () => {
      response = await fetch(
        `${BASE_URL}/api/export/tasks?seller_id=${NONEXISTENT_SELLER_ID}`
      );
      body = await response.json();
    });

    it('returns HTTP 404', () => {
      expect(response.status).toBe(404);
    });

    it('returns error code seller_not_found', () => {
      expect(body.error).toBe('seller_not_found');
    });

    it('returns message Seller not found', () => {
      expect(body.message).toBe('Seller not found');
    });

    it('responds with application/json content type, not text/csv', () => {
      const contentType = response.headers.get('content-type') || '';
      expect(contentType).toContain('application/json');
      expect(contentType).not.toContain('text/csv');
    });

    it('does not include a content-disposition attachment header', () => {
      const disposition = response.headers.get('content-disposition');
      expect(disposition).toBeNull();
    });
  });

  describe('GET /api/export/opportunities with nonexistent seller_id', () => {
    let response: Response;
    let body: { error?: string; message?: string };

    beforeAll(async () => {
      response = await fetch(
        `${BASE_URL}/api/export/opportunities?seller_id=${NONEXISTENT_SELLER_ID}`
      );
      body = await response.json();
    });

    it('returns HTTP 404', () => {
      expect(response.status).toBe(404);
    });

    it('returns error code seller_not_found', () => {
      expect(body.error).toBe('seller_not_found');
    });

    it('returns message Seller not found', () => {
      expect(body.message).toBe('Seller not found');
    });

    it('responds with application/json content type, not text/csv', () => {
      const contentType = response.headers.get('content-type') || '';
      expect(contentType).toContain('application/json');
      expect(contentType).not.toContain('text/csv');
    });

    it('does not include a content-disposition attachment header', () => {
      const disposition = response.headers.get('content-disposition');
      expect(disposition).toBeNull();
    });
  });
});
