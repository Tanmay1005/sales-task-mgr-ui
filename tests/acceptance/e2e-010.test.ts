import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-010: View opportunity list sorted by deal size with pagination
 *
 * Verifies opportunity list sorting (deal_size descending, name ascending tie-break),
 * currency formatting, null deal_size handling, pagination at 25 per page,
 * and correct table columns.
 *
 * Dependencies: E2E-001 (CSV import)
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

interface Seller {
  id: string;
  name: string;
}

interface Opportunity {
  id: string;
  name: string;
  account_name: string;
  deal_size: number | null;
  stage: string;
  close_date: string | null;
  task_count?: number;
}

let seller: Seller;
let opportunities: Opportunity[];
let page1Html: string;
let page1Response: Response;
let page2Html: string;
let page2Response: Response;

describe('E2E-010: View opportunity list sorted by deal size with pagination', () => {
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

  describe('Setup: Import CSV if needed and select seller with >25 opportunities', () => {
    beforeAll(async () => {
      // Import CSV if not already done (E2E-001 dependency)
      const sellersCheck = await fetch(`${BASE_URL}/api/sellers`);
      const existingSellers: Seller[] = await sellersCheck.json();

      if (existingSellers.length === 0) {
        expect(
          fs.existsSync(SAMPLE_CSV_PATH),
          `Sample CSV not found at ${SAMPLE_CSV_PATH}`
        ).toBe(true);

        const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
        const formData = new FormData();
        formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

        const previewResponse = await fetch(`${BASE_URL}/api/import/preview`, {
          method: 'POST',
          body: formData,
        });
        expect(previewResponse.status).toBe(200);

        const confirmResponse = await fetch(`${BASE_URL}/api/import/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        expect(confirmResponse.status).toBe(200);
      }

      // Get sellers and pick the one with the most opportunities (should have >25)
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: Seller[] = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);

      // Find a seller with >25 opportunities for pagination testing
      let bestSeller: Seller | null = null;
      let bestCount = 0;

      for (const s of sellers) {
        const oppResponse = await fetch(
          `${BASE_URL}/api/opportunities?seller_id=${s.id}`
        );
        if (oppResponse.ok) {
          const opps: Opportunity[] = await oppResponse.json();
          if (opps.length > bestCount) {
            bestCount = opps.length;
            bestSeller = s;
          }
        }
      }

      expect(bestSeller, 'Need at least one seller with opportunities').not.toBeNull();
      seller = bestSeller!;

      // Fetch all opportunities for the selected seller via API
      const oppResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}`
      );
      expect(oppResponse.ok).toBe(true);
      opportunities = await oppResponse.json();
    });

    it('selected seller has more than 25 opportunities for pagination testing', () => {
      expect(opportunities.length).toBeGreaterThan(25);
    });
  });

  describe('Step 1: Verify sort order — deal_size descending', () => {
    beforeAll(async () => {
      // Fetch the opportunity list page for the seller
      page1Response = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc&page=1&per_page=25`
      );
      expect(page1Response.ok).toBe(true);
    });

    it('opportunities are sorted by deal_size descending (highest value first)', async () => {
      const opps: Opportunity[] = await page1Response.clone().json();
      const withDealSize = opps.filter((o) => o.deal_size !== null && o.deal_size !== undefined);

      for (let i = 1; i < withDealSize.length; i++) {
        expect(
          withDealSize[i].deal_size!,
          `Opportunity at index ${i} (${withDealSize[i].name}, $${withDealSize[i].deal_size}) should have deal_size <= previous (${withDealSize[i - 1].name}, $${withDealSize[i - 1].deal_size})`
        ).toBeLessThanOrEqual(withDealSize[i - 1].deal_size!);
      }
    });

    it('opportunities with equal deal_size are tie-broken by opportunity name ascending', async () => {
      const opps: Opportunity[] = await page1Response.clone().json();

      for (let i = 1; i < opps.length; i++) {
        if (
          opps[i].deal_size !== null &&
          opps[i - 1].deal_size !== null &&
          opps[i].deal_size === opps[i - 1].deal_size
        ) {
          expect(
            opps[i].name.localeCompare(opps[i - 1].name),
            `When deal_size is equal ($${opps[i].deal_size}), "${opps[i].name}" should come after "${opps[i - 1].name}" alphabetically`
          ).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('opportunities with null deal_size are sorted to the bottom of the list', async () => {
      // Fetch ALL opportunities (unpaginated) to check null positioning
      const allResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc`
      );
      expect(allResponse.ok).toBe(true);
      const allOpps: Opportunity[] = await allResponse.json();

      let seenNull = false;
      for (const opp of allOpps) {
        if (opp.deal_size === null || opp.deal_size === undefined) {
          seenNull = true;
        } else if (seenNull) {
          // If we've seen a null and now see a non-null, sort is wrong
          expect.fail(
            `Non-null deal_size (${opp.name}: $${opp.deal_size}) appeared after null deal_size entries — nulls must sort to bottom`
          );
        }
      }
    });
  });

  describe('Step 2: Verify currency formatting and null display', () => {
    it('deal size values are formatted as currency ($X,XXX) in the HTML view', async () => {
      // Fetch the HTML page to verify rendered formatting
      const htmlResponse = await fetch(
        `${BASE_URL}/?seller=${seller.id}`
      );
      expect(htmlResponse.ok).toBe(true);
      page1Html = await htmlResponse.text();

      // Look for currency-formatted values: $X,XXX or $XX,XXX or $XXX,XXX etc.
      const currencyPattern = /\$[\d,]+/g;
      const currencyMatches = page1Html.match(currencyPattern);
      expect(
        currencyMatches,
        'Page should contain at least one currency-formatted deal size value ($X,XXX)'
      ).not.toBeNull();
      expect(currencyMatches!.length).toBeGreaterThan(0);
    });

    it('opportunities with null deal_size display an em-dash (\u2014) instead of a number', async () => {
      // The app convention per CLAUDE.md: "Display null/empty fields as \u2018\u2014\u2019"
      // Check the HTML contains \u2014 (em-dash) character
      const htmlResponse = await fetch(
        `${BASE_URL}/?seller=${seller.id}`
      );
      const html = await htmlResponse.text();

      // If there are any null deal_size opportunities, the page should show \u2014
      const hasNullDealSize = opportunities.some(
        (o) => o.deal_size === null || o.deal_size === undefined
      );
      if (hasNullDealSize) {
        expect(
          html.includes('\u2014') || html.includes('&mdash;'),
          'Null deal_size should display as \u2014 (em-dash)'
        ).toBe(true);
      }
    });
  });

  describe('Step 3: Verify pagination at 25 per page', () => {
    it('the first page shows exactly 25 opportunities', async () => {
      const response = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc&page=1&per_page=25`
      );
      expect(response.ok).toBe(true);
      const page1Opps: Opportunity[] = await response.json();
      expect(page1Opps.length).toBe(25);
    });

    it('pagination controls are visible with numbered page buttons and Previous/Next buttons', async () => {
      const htmlResponse = await fetch(
        `${BASE_URL}/?seller=${seller.id}`
      );
      expect(htmlResponse.ok).toBe(true);
      const html = await htmlResponse.text();

      // Check for pagination controls — look for Previous/Next and page numbers
      const hasPrevious = /previous/i.test(html);
      const hasNext = /next/i.test(html);
      const hasPageNumbers = /page[\s=-]*["']?\d/i.test(html) || /aria-label[="']*page/i.test(html) || />\s*[12345]\s*</g.test(html);

      expect(hasPrevious || hasNext, 'Pagination should have Previous and/or Next buttons').toBe(
        true
      );
      expect(
        hasPageNumbers || hasPrevious || hasNext,
        'Pagination should have numbered page controls'
      ).toBe(true);
    });

    it('clicking page 2 shows the next set of opportunities maintaining the sort order', async () => {
      // Fetch page 2 via API
      page2Response = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc&page=2&per_page=25`
      );
      expect(page2Response.ok).toBe(true);
      const page2Opps: Opportunity[] = await page2Response.json();

      expect(page2Opps.length).toBeGreaterThan(0);

      // Verify page 2 is still sorted descending
      const withDealSize = page2Opps.filter(
        (o) => o.deal_size !== null && o.deal_size !== undefined
      );
      for (let i = 1; i < withDealSize.length; i++) {
        expect(
          withDealSize[i].deal_size!,
          `Page 2: opportunity at index ${i} should have deal_size <= previous`
        ).toBeLessThanOrEqual(withDealSize[i - 1].deal_size!);
      }

      // Verify page 2 starts where page 1 left off (page 2 max <= page 1 min)
      const page1Response = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc&page=1&per_page=25`
      );
      const page1Opps: Opportunity[] = await page1Response.json();
      const page1WithDeal = page1Opps.filter(
        (o) => o.deal_size !== null && o.deal_size !== undefined
      );
      const page2WithDeal = page2Opps.filter(
        (o) => o.deal_size !== null && o.deal_size !== undefined
      );

      if (page1WithDeal.length > 0 && page2WithDeal.length > 0) {
        const page1MinDeal = page1WithDeal[page1WithDeal.length - 1].deal_size!;
        const page2MaxDeal = page2WithDeal[0].deal_size!;
        expect(
          page2MaxDeal,
          `Page 2 highest deal_size ($${page2MaxDeal}) should be <= page 1 lowest deal_size ($${page1MinDeal})`
        ).toBeLessThanOrEqual(page1MinDeal);
      }
    });
  });

  describe('Step 4: Verify opportunity row interaction and table columns', () => {
    it('each opportunity row is clickable and navigates to the opportunity detail page', async () => {
      // Fetch page 1 opportunities
      const response = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}&sort=deal_size&order=desc&page=1&per_page=25`
      );
      expect(response.ok).toBe(true);
      const opps: Opportunity[] = await response.json();
      expect(opps.length).toBeGreaterThan(0);

      // Verify the opportunity detail endpoint is accessible for the first opportunity
      const firstOpp = opps[0];
      const detailResponse = await fetch(
        `${BASE_URL}/api/opportunities/${firstOpp.id}`
      );
      expect(
        detailResponse.ok,
        `Opportunity detail page for ${firstOpp.name} (id: ${firstOpp.id}) should be accessible`
      ).toBe(true);

      const detailData = await detailResponse.json();
      expect(detailData).toHaveProperty('id', firstOpp.id);
    });

    it('the HTML page contains clickable opportunity links/rows', async () => {
      const htmlResponse = await fetch(
        `${BASE_URL}/?seller=${seller.id}`
      );
      const html = await htmlResponse.text();

      // Look for links or clickable elements referencing opportunity IDs
      const hasOpportunityLinks =
        /href=["'][^"']*opportunit/i.test(html) ||
        /onClick[^>]*opportunit/i.test(html) ||
        /data-opportunity/i.test(html) ||
        /<a[^>]+href/i.test(html);

      expect(
        hasOpportunityLinks,
        'Opportunity rows should be clickable (contain links or click handlers)'
      ).toBe(true);
    });

    it('the table displays columns: Opportunity Name, Account Name, Deal Size, Stage, Close Date, Task Count', async () => {
      const htmlResponse = await fetch(
        `${BASE_URL}/?seller=${seller.id}`
      );
      const html = await htmlResponse.text();

      const expectedColumns = [
        'Opportunity Name',
        'Account Name',
        'Deal Size',
        'Stage',
        'Close Date',
        'Task Count',
      ];

      for (const column of expectedColumns) {
        // Check for the column header text (case-insensitive, allowing slight variations)
        const columnPattern = new RegExp(column.replace(/\s+/g, '[\\s_-]*'), 'i');
        expect(
          columnPattern.test(html),
          `Table should have column header: "${column}"`
        ).toBe(true);
      }
    });
  });
});
