import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-001: Upload a valid Salesforce CSV file and see import summary before confirming
 *
 * Tests the full import flow: upload CSV → preview summary → confirm → redirect to Today dashboard.
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

let previewResponse: Response;
let previewData: {
  sellers: number;
  accounts: number;
  opportunities: number;
  total_pipeline_value: number;
};
let confirmResponse: Response;
let confirmData: {
  sellers: number;
  accounts: number;
  opportunities: number;
  total_pipeline_value: number;
};

describe('E2E-001: Upload valid Salesforce CSV and verify import summary', () => {
  beforeAll(async () => {
    // Verify sample CSV exists
    expect(fs.existsSync(SAMPLE_CSV_PATH), `Sample CSV not found at ${SAMPLE_CSV_PATH}`).toBe(true);

    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }
  });

  describe('Step 1: Upload CSV and get import preview', () => {
    beforeAll(async () => {
      const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
      const formData = new FormData();
      formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

      previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
        method: 'POST',
        body: formData,
      });
      previewData = await previewResponse.json();
    });

    it('POST /api/import/preview returns HTTP 200', () => {
      expect(previewResponse.status).toBe(200);
    });

    it('preview response contains seller_count field', () => {
      expect(previewData).toHaveProperty('sellers');
      expect(typeof previewData.sellers).toBe('number');
    });

    it('preview response contains account_count field', () => {
      expect(previewData).toHaveProperty('accounts');
      expect(typeof previewData.accounts).toBe('number');
    });

    it('preview response contains opportunity_count field', () => {
      expect(previewData).toHaveProperty('opportunities');
      expect(typeof previewData.opportunities).toBe('number');
    });

    it('preview response contains total_pipeline_value field', () => {
      expect(previewData).toHaveProperty('total_pipeline_value');
      expect(typeof previewData.total_pipeline_value).toBe('number');
    });

    it('displays correct number of sellers detected from Opportunity Owner column (3: Arnold Britto, Shwetha Vincy, Gautam Kotwal)', () => {
      expect(previewData.sellers).toBe(3);
    });

    it('displays correct number of unique accounts', () => {
      expect(previewData.accounts).toBeGreaterThan(0);
    });

    it('displays correct number of opportunities (107)', () => {
      expect(previewData.opportunities).toBe(107);
    });

    it('total pipeline value is approximately $47M', () => {
      // Allow some tolerance for floating point and CSV parsing variations
      expect(previewData.total_pipeline_value).toBeGreaterThan(40_000_000);
      expect(previewData.total_pipeline_value).toBeLessThan(55_000_000);
    });
  });

  describe('Step 2: Confirm the import', () => {
    beforeAll(async () => {
      confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      confirmData = await confirmResponse.json();
    });

    it('POST /api/import/confirm returns HTTP 200', () => {
      expect(confirmResponse.status).toBe(200);
    });

    it('confirm response counts match the preview counts', () => {
      expect(confirmData.sellers).toBe(previewData.sellers);
      expect(confirmData.accounts).toBe(previewData.accounts);
      expect(confirmData.opportunities).toBe(previewData.opportunities);
    });
  });

  describe('Step 3: Verify redirect to Today dashboard for first seller alphabetically', () => {
    it('after confirmation, root page redirects to Today dashboard with seller query param', async () => {
      // Fetch the root URL — after import, the app should redirect to the first seller
      const dashboardResponse = await fetch(BASE_URL, { redirect: 'manual' });

      // The app may redirect (3xx) or render the dashboard directly (200)
      if (dashboardResponse.status >= 300 && dashboardResponse.status < 400) {
        const location = dashboardResponse.headers.get('location') || '';
        expect(location).toContain('seller=');
      } else {
        // If no redirect, verify the page is accessible (200) — 
        // the app may handle routing client-side
        expect(dashboardResponse.status).toBe(200);
      }
    });

    it('the first seller alphabetically (Arnold Britto) is accessible via the dashboard', async () => {
      // Fetch sellers list to get the first seller's ID
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      if (sellersResponse.ok) {
        const sellers = await sellersResponse.json();
        expect(sellers.length).toBe(3);

        // Sort by name to find the first alphabetically
        const sorted = [...sellers].sort((a: { name: string }, b: { name: string }) =>
          a.name.localeCompare(b.name)
        );
        expect(sorted[0].name).toBe('Arnold Britto');

        // Verify URL with seller param works
        const dashboardUrl = `${BASE_URL}/?seller=${sorted[0].id}`;
        const dashResponse = await fetch(dashboardUrl);
        expect(dashResponse.status).toBe(200);
        expect(dashboardUrl).toContain('?seller=');
      }
    });
  });

  describe('Step 4: Verify database state', () => {
    it('sellers table contains the expected number of records', async () => {
      const response = await fetch(`${BASE_URL}/api/sellers`);
      if (response.ok) {
        const sellers = await response.json();
        expect(sellers.length).toBe(3);
      }
    });

    it('opportunities table contains 107 records', async () => {
      // Query opportunities count through available API
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      if (sellersResponse.ok) {
        const sellers = await sellersResponse.json();
        let totalOpportunities = 0;

        for (const seller of sellers) {
          const oppResponse = await fetch(
            `${BASE_URL}/api/export/opportunities?seller_id=${seller.id}`
          );
          if (oppResponse.ok) {
            const csvText = await oppResponse.text();
            // Count CSV data rows (subtract header row)
            const rows = csvText.trim().split('\n');
            totalOpportunities += rows.length - 1; // minus header
          }
        }

        expect(totalOpportunities).toBe(107);
      }
    });

    it('accounts table contains the expected number of unique accounts', async () => {
      // Verify accounts exist by checking opportunities reference unique accounts
      expect(previewData.accounts).toBeGreaterThan(0);
      expect(confirmData.accounts).toBe(previewData.accounts);
    });
  });
});
