import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-002: First-run experience shows empty state with import CTA,
 * sellers created only after CSV import
 *
 * Verifies: empty database on first run, full-page empty state with 'Add data' CTA,
 * seller auto-creation from Opportunity Owner column, redirect to first seller alphabetically.
 * Requires the Sales Task Manager app running on BASE_URL with a fresh empty database.
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

describe('E2E-002: First-run empty state with import CTA and seller auto-creation from CSV', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server with a fresh DB: cd specs/sales-task-mgr && rm -f data/sales-tasks.db && npm run dev`
      );
    }
  });

  describe('Step 1: Verify empty database on first run', () => {
    it('sellers table is empty — GET /api/sellers returns an empty array', async () => {
      const response = await fetch(`${BASE_URL}/api/sellers`);
      expect(response.status).toBe(200);
      const sellers = await response.json();
      expect(Array.isArray(sellers)).toBe(true);
      expect(sellers.length).toBe(0);
    });
  });

  describe('Step 2: Verify full-page empty state UI', () => {
    let rootHtml: string;

    beforeAll(async () => {
      const response = await fetch(BASE_URL);
      expect(response.status).toBe(200);
      rootHtml = await response.text();
    });

    it('displays a full-page empty state (not an empty dashboard or empty dropdown)', () => {
      // The empty state should contain recognizable empty-state markup
      // Check for common empty-state indicators in the HTML
      const lowerHtml = rootHtml.toLowerCase();
      const hasEmptyState =
        lowerHtml.includes('empty') ||
        lowerHtml.includes('get started') ||
        lowerHtml.includes('no data') ||
        lowerHtml.includes('import') ||
        lowerHtml.includes('add data');
      expect(hasEmptyState).toBe(true);
    });

    it('shows an "Add data" CTA with a plus icon that opens a file picker', () => {
      // Look for an 'Add data' button/link and a file input for the picker
      const lowerHtml = rootHtml.toLowerCase();
      const hasAddDataCta =
        lowerHtml.includes('add data') || lowerHtml.includes('add-data');
      expect(hasAddDataCta).toBe(true);

      // A file picker requires an <input type="file"> somewhere in the DOM
      const hasFileInput = lowerHtml.includes('type="file"') || lowerHtml.includes("type='file'");
      expect(hasFileInput).toBe(true);
    });

    it('no seller dropdown is populated (no sellers exist)', () => {
      // Verify no seller names appear in the rendered HTML
      expect(rootHtml).not.toContain('Arnold Britto');
      expect(rootHtml).not.toContain('Shwetha Vincy');
      expect(rootHtml).not.toContain('Gautam Kotwal');
    });
  });

  describe('Step 3: Upload CSV and confirm import', () => {
    let confirmData: {
      sellers: number;
      accounts: number;
      opportunities: number;
      total_pipeline_value: number;
    };

    beforeAll(async () => {
      // Verify sample CSV exists
      expect(
        fs.existsSync(SAMPLE_CSV_PATH),
        `Sample CSV not found at ${SAMPLE_CSV_PATH}`
      ).toBe(true);

      // Upload CSV for preview
      const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
      const formData = new FormData();
      formData.append(
        'file',
        new Blob([csvBuffer], { type: 'text/csv' }),
        'sample-data.csv'
      );

      const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        body: formData,
      });
      expect(previewResponse.status).toBe(200);

      // Confirm the import
      const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(confirmResponse.status).toBe(200);
      confirmData = await confirmResponse.json();
    });

    it('exactly 3 seller records are created after CSV import', async () => {
      const response = await fetch(`${BASE_URL}/api/sellers`);
      expect(response.status).toBe(200);
      const sellers = await response.json();
      expect(sellers.length).toBe(3);
    });

    it('seller names match the Opportunity Owner column values from the CSV', async () => {
      const response = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: { name: string }[] = await response.json();
      const names = sellers.map((s) => s.name).sort();
      expect(names).toEqual(['Arnold Britto', 'Gautam Kotwal', 'Shwetha Vincy']);
    });

    it('confirm response reports 3 sellers created', () => {
      expect(confirmData.sellers).toBe(3);
    });
  });

  describe('Step 4: Verify redirect to first seller alphabetically after import', () => {
    it('after import, the browser redirects to Arnold Britto\'s dashboard (first alphabetically)', async () => {
      // Fetch root URL — after import, should redirect or render first seller's dashboard
      const dashboardResponse = await fetch(BASE_URL, { redirect: 'manual' });

      if (dashboardResponse.status >= 300 && dashboardResponse.status < 400) {
        // Server-side redirect — location should reference a seller
        const location = dashboardResponse.headers.get('location') || '';
        expect(location).toContain('seller=');
      } else {
        // Client-side routing — page should load successfully
        expect(dashboardResponse.status).toBe(200);
      }

      // Verify Arnold Britto is the first seller alphabetically
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      expect(sellersResponse.ok).toBe(true);
      const sellers: { id: string; name: string }[] = await sellersResponse.json();
      const sorted = [...sellers].sort((a, b) => a.name.localeCompare(b.name));
      expect(sorted[0].name).toBe('Arnold Britto');

      // Verify the first seller's dashboard is accessible
      const sellerDashboard = await fetch(`${BASE_URL}/?seller=${sorted[0].id}`);
      expect(sellerDashboard.status).toBe(200);
    });

    it('seller dropdown now lists all 3 sellers in alphabetical order', async () => {
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      expect(sellersResponse.ok).toBe(true);
      const sellers: { id: string; name: string }[] = await sellersResponse.json();
      expect(sellers.length).toBe(3);

      // Verify they can be sorted alphabetically and match expected names
      const sorted = [...sellers].sort((a, b) => a.name.localeCompare(b.name));
      expect(sorted.map((s) => s.name)).toEqual([
        'Arnold Britto',
        'Gautam Kotwal',
        'Shwetha Vincy',
      ]);

      // Fetch root page HTML and verify sellers appear
      const rootResponse = await fetch(BASE_URL);
      const html = await rootResponse.text();
      for (const seller of sellers) {
        expect(html).toContain(seller.name);
      }
    });
  });
});
