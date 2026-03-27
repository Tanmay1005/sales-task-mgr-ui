import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * NEG-007: Navigate to opportunity detail page with invalid ID
 *
 * Verifies that navigating to an opportunity detail page with a nonexistent
 * opportunity ID shows a 404 error page without exposing database internals
 * or stack traces, and that the nav-bar with seller dropdown remains visible.
 *
 * Source: REQ-010: Opportunity Detail Page
 * Category: negative (critical)
 * Dependencies: none (uses CSV import internally to ensure DB is populated)
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

const NONEXISTENT_UUID = '00000000-0000-0000-0000-000000000000';

interface Seller {
  id: string;
  name: string;
}

let sellers: Seller[] = [];
let detailResponse: Response;
let detailHtml: string;
let detailStatus: number;

/**
 * Try multiple known URL patterns for the opportunity detail page.
 * Returns the first response (even non-200) so we can assert on status.
 */
async function fetchDetailPage(oppId: string, sellerId?: string): Promise<{ status: number; html: string }> {
  const patterns = [
    ...(sellerId ? [`${BASE_URL}/sellers/${sellerId}/opportunities/${oppId}`] : []),
    `${BASE_URL}/opportunity/${oppId}`,
    `${BASE_URL}/opportunities/${oppId}`,
  ];

  for (const url of patterns) {
    try {
      const res = await fetch(url);
      const html = await res.text();
      // Return the first pattern that doesn't give a connection error
      return { status: res.status, html };
    } catch {
      // Connection error — try next pattern
      continue;
    }
  }
  throw new Error('Could not reach opportunity detail page at any known URL pattern');
}

async function ensureDataImported(): Promise<void> {
  // Check if data already exists
  const sellersRes = await fetch(`${BASE_URL}/api/sellers`);
  if (sellersRes.ok) {
    const data = await sellersRes.json();
    const sellerList = Array.isArray(data) ? data : data.sellers || data.data || [];
    if (sellerList.length > 0) {
      sellers = sellerList;
      return;
    }
  }

  // Import CSV to populate the database
  if (!fs.existsSync(SAMPLE_CSV_PATH)) {
    throw new Error(`Sample CSV not found at ${SAMPLE_CSV_PATH}`);
  }

  const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
  const formData = new FormData();
  formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

  // Preview
  const previewRes = await fetch(`${BASE_URL}/api/import/preview`, {
    method: 'POST',
    body: formData,
  });

  if (previewRes.ok) {
    const preview = await previewRes.json() as any;
    const token = preview.token || preview.importToken;

    if (token) {
      // Confirm import
      await fetch(`${BASE_URL}/api/import/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
    }
  }

  // Refresh sellers list
  const refreshRes = await fetch(`${BASE_URL}/api/sellers`);
  if (refreshRes.ok) {
    const data = await refreshRes.json();
    sellers = Array.isArray(data) ? data : data.sellers || data.data || [];
  }
}

describe('NEG-007: Navigate to opportunity detail page with invalid ID', () => {
  beforeAll(async () => {
    // Step 1: Import CSV to ensure database is populated
    await ensureDataImported();

    // Step 2: Navigate to opportunity detail page with nonexistent UUID
    const sellerId = sellers.length > 0 ? sellers[0].id : undefined;
    const result = await fetchDetailPage(NONEXISTENT_UUID, sellerId);
    detailStatus = result.status;
    detailHtml = result.html;
  }, 30_000);

  it('should return a 404 status code for a nonexistent opportunity ID', () => {
    expect(detailStatus).toBe(404);
  });

  it('should display a 404 error page (not a blank page or crash)', () => {
    // Page should have meaningful content — not blank
    const strippedContent = detailHtml.replace(/<[^>]*>/g, '').trim();
    expect(strippedContent.length).toBeGreaterThan(0);

    // Should contain a 404-related message
    const lowerHtml = detailHtml.toLowerCase();
    const has404Indicator =
      lowerHtml.includes('404') ||
      lowerHtml.includes('not found') ||
      lowerHtml.includes('does not exist') ||
      lowerHtml.includes('no opportunity') ||
      lowerHtml.includes('page not found');
    expect(has404Indicator).toBe(true);

    // Should not be an unhandled error / crash page
    const hasCrashIndicator =
      lowerHtml.includes('unhandled') ||
      lowerHtml.includes('internal server error') ||
      lowerHtml.includes('application error');
    expect(hasCrashIndicator).toBe(false);
  });

  it('should not expose database internals or stack traces on the 404 page', () => {
    const lowerHtml = detailHtml.toLowerCase();

    // No SQL or database references
    expect(lowerHtml).not.toContain('sqlite');
    expect(lowerHtml).not.toContain('sqlstate');
    expect(lowerHtml).not.toContain('better-sqlite3');
    expect(lowerHtml).not.toContain('select ');
    expect(lowerHtml).not.toContain('insert ');
    expect(lowerHtml).not.toContain('table ');

    // No stack traces
    expect(lowerHtml).not.toMatch(/at\s+\w+\s+\(/);
    expect(lowerHtml).not.toContain('.js:');
    expect(lowerHtml).not.toContain('.ts:');
    expect(lowerHtml).not.toContain('node_modules');
    expect(lowerHtml).not.toContain('traceback');
    expect(lowerHtml).not.toContain('error stack');

    // No file system paths
    expect(lowerHtml).not.toMatch(/\/users\//i);
    expect(lowerHtml).not.toMatch(/\/home\//i);
    expect(lowerHtml).not.toMatch(/\/var\//i);
    expect(lowerHtml).not.toContain('sales-tasks.db');
  });

  it('should show the nav-bar with seller dropdown on the 404 page', () => {
    const lowerHtml = detailHtml.toLowerCase();

    // Nav bar should be present (look for nav element or common nav indicators)
    const hasNav =
      lowerHtml.includes('<nav') ||
      lowerHtml.includes('navbar') ||
      lowerHtml.includes('nav-bar') ||
      lowerHtml.includes('navigation') ||
      lowerHtml.includes('header');
    expect(hasNav).toBe(true);

    // Seller dropdown should be present (select element or dropdown component)
    const hasSellerDropdown =
      lowerHtml.includes('<select') ||
      lowerHtml.includes('seller') ||
      lowerHtml.includes('dropdown') ||
      lowerHtml.includes('combobox');
    expect(hasSellerDropdown).toBe(true);
  });
});
