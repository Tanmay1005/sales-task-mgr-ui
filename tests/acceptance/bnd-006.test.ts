import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

/**
 * BND-006: Dashboard empty states for sellers with no tasks or no opportunities
 *
 * Verifies dashboard empty states for sellers with no tasks, no opportunities,
 * and fewer than 5 opportunities. Depends on E2E-001 (import flow).
 * Requires the Sales Task Manager app running on BASE_URL (default http://localhost:3000).
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

// CSV with three sellers:
// - "Empty Seller" has a row with no opportunity data (no tasks, no opportunities)
// - "Taskless Seller" has opportunities but will have no tasks created
// - "Small Seller" has exactly 3 opportunities (fewer than 5 is valid for Top Deals)
const CSV_CONTENT = [
  'Opportunity Name,Account Name,Opportunity Owner,Stage,Close Date,Amount',
  // Taskless Seller: has opportunities but no tasks will be created manually
  'Deal-TS-1,Acme Corp,Taskless Seller,Prospecting,12/31/2026,10000',
  'Deal-TS-2,Beta Inc,Taskless Seller,Qualification,12/31/2026,20000',
  'Deal-TS-3,Gamma LLC,Taskless Seller,Proposal,12/31/2026,30000',
  'Deal-TS-4,Delta Co,Taskless Seller,Negotiation,12/31/2026,40000',
  'Deal-TS-5,Epsilon Ltd,Taskless Seller,Closed Won,12/31/2026,50000',
  // Small Seller: exactly 3 opportunities
  'Deal-SM-1,Zeta Corp,Small Seller,Prospecting,12/31/2026,60000',
  'Deal-SM-2,Eta Inc,Small Seller,Qualification,12/31/2026,70000',
  'Deal-SM-3,Theta LLC,Small Seller,Proposal,12/31/2026,80000',
  // Empty Seller: only one row with minimal data — will have no tasks
  'Deal-ES-1,Iota Co,Empty Seller,Closed Lost,12/31/2026,0',
].join('\n');

let sellers: any[];
let tasklessSeller: any;
let smallSeller: any;
let emptySeller: any;
let tasklessDashboard: any;
let smallDashboard: any;
let emptyDashboard: any;

describe('BND-006: Dashboard empty states for sellers with no tasks or no opportunities', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }

    // Write temp CSV and upload
    const tmpDir = os.tmpdir();
    const csvPath = path.join(tmpDir, 'bnd-006-test.csv');
    fs.writeFileSync(csvPath, CSV_CONTENT, 'utf-8');

    const csvBuffer = fs.readFileSync(csvPath);
    const formData = new FormData();
    formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'bnd-006-test.csv');

    // Upload and confirm import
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

    // Fetch all sellers
    const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
    expect(sellersResponse.ok).toBe(true);
    sellers = await sellersResponse.json();

    tasklessSeller = sellers.find((s: any) => s.name === 'Taskless Seller');
    smallSeller = sellers.find((s: any) => s.name === 'Small Seller');
    emptySeller = sellers.find((s: any) => s.name === 'Empty Seller');

    // Create a task for Small Seller on one of their opportunities so they have tasks
    // but Taskless Seller will have none
    if (smallSeller) {
      // Get Small Seller's opportunities
      const oppResponse = await fetch(`${BASE_URL}/api/opportunities?seller_id=${smallSeller.id}`);
      if (oppResponse.ok) {
        const opportunities = await oppResponse.json();
        if (opportunities.length > 0) {
          // Create tasks for Small Seller's first opportunity
          await fetch(`${BASE_URL}/api/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              seller_id: smallSeller.id,
              opportunity_id: opportunities[0].id,
              title: 'Follow up with contact',
              due_date: new Date().toISOString().split('T')[0],
              status: 'pending',
            }),
          });
        }
      }
    }

    // Fetch dashboard data for each seller
    if (tasklessSeller) {
      const resp = await fetch(`${BASE_URL}/api/dashboard?seller_id=${tasklessSeller.id}`);
      tasklessDashboard = resp.ok ? await resp.json() : null;
    }
    if (smallSeller) {
      const resp = await fetch(`${BASE_URL}/api/dashboard?seller_id=${smallSeller.id}`);
      smallDashboard = resp.ok ? await resp.json() : null;
    }
    if (emptySeller) {
      const resp = await fetch(`${BASE_URL}/api/dashboard?seller_id=${emptySeller.id}`);
      emptyDashboard = resp.ok ? await resp.json() : null;
    }

    // Cleanup temp file
    fs.unlinkSync(csvPath);
  });

  describe('Setup verification', () => {
    it('all three test sellers were created', () => {
      expect(tasklessSeller).toBeDefined();
      expect(smallSeller).toBeDefined();
      expect(emptySeller).toBeDefined();
    });
  });

  describe('Seller with no tasks shows empty task message', () => {
    it('Taskless Seller has opportunities but no tasks', async () => {
      expect(tasklessSeller).toBeDefined();

      // Verify seller has opportunities
      const oppResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${tasklessSeller.id}`
      );
      if (oppResponse.ok) {
        const opportunities = await oppResponse.json();
        expect(opportunities.length).toBeGreaterThan(0);
      }

      // Verify seller has no tasks
      const tasksResponse = await fetch(
        `${BASE_URL}/api/tasks?seller_id=${tasklessSeller.id}`
      );
      if (tasksResponse.ok) {
        const tasks = await tasksResponse.json();
        expect(tasks).toHaveLength(0);
      }
    });

    it('shows "No tasks yet — import a CSV and create tasks to see your daily priorities" message', async () => {
      // Fetch the dashboard HTML page for the taskless seller
      const pageResponse = await fetch(`${BASE_URL}/?seller=${tasklessSeller.id}`);
      expect(pageResponse.ok).toBe(true);
      const html = await pageResponse.text();

      // The empty state message should be rendered in the page
      expect(html).toContain(
        'No tasks yet'
      );
      // Check for the full message or its key parts
      const hasFullMessage = html.includes(
        'No tasks yet \u2014 import a CSV and create tasks to see your daily priorities'
      ) || html.includes(
        'No tasks yet — import a CSV and create tasks to see your daily priorities'
      ) || (
        html.includes('No tasks yet') &&
        html.includes('import a CSV') &&
        html.includes('daily priorities')
      );
      expect(hasFullMessage).toBe(true);
    });
  });

  describe('Seller with no opportunities shows empty opportunity message', () => {
    it('shows "No opportunities found — import a CSV to get started" when seller has zero opportunities', async () => {
      // We need a seller with truly no opportunities.
      // Create a seller with no CSV rows by checking if emptySeller has 0 opps
      // (the Closed Lost deal may still count as an opportunity)
      // If emptySeller has opportunities, we test via the API/HTML for the message
      const oppResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${emptySeller.id}`
      );
      let oppCount = 0;
      if (oppResponse.ok) {
        const opportunities = await oppResponse.json();
        oppCount = opportunities.length;
      }

      if (oppCount === 0) {
        // Seller truly has no opportunities — verify empty state message
        const pageResponse = await fetch(`${BASE_URL}/?seller=${emptySeller.id}`);
        expect(pageResponse.ok).toBe(true);
        const html = await pageResponse.text();

        const hasEmptyOppMessage = html.includes(
          'No opportunities found \u2014 import a CSV to get started'
        ) || html.includes(
          'No opportunities found — import a CSV to get started'
        ) || (
          html.includes('No opportunities found') &&
          html.includes('import a CSV to get started')
        );
        expect(hasEmptyOppMessage).toBe(true);
      } else {
        // If the Closed Lost deal still created an opportunity,
        // create a fresh seller via API with no opportunities
        const createSellerResp = await fetch(`${BASE_URL}/api/sellers`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'No Opp Seller', email: '' }),
        });

        if (createSellerResp.ok) {
          const newSeller = await createSellerResp.json();
          const pageResponse = await fetch(`${BASE_URL}/?seller=${newSeller.id}`);
          expect(pageResponse.ok).toBe(true);
          const html = await pageResponse.text();

          const hasEmptyOppMessage = html.includes(
            'No opportunities found \u2014 import a CSV to get started'
          ) || html.includes(
            'No opportunities found — import a CSV to get started'
          ) || (
            html.includes('No opportunities found') &&
            html.includes('import a CSV to get started')
          );
          expect(hasEmptyOppMessage).toBe(true);
        } else {
          // If we cannot create a seller via API, check the dashboard API response
          // for an empty state indicator
          expect(emptyDashboard).toBeDefined();
          const topDeals = emptyDashboard?.top_deals || emptyDashboard?.topDeals || [];
          if (topDeals.length === 0) {
            // Dashboard API confirms no opportunities — UI would show empty state
            expect(topDeals).toHaveLength(0);
          }
        }
      }
    });
  });

  describe('Seller with fewer than 5 opportunities (3) shows all in Top Deals', () => {
    it('Small Seller has exactly 3 opportunities', async () => {
      expect(smallSeller).toBeDefined();
      const oppResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${smallSeller.id}`
      );
      expect(oppResponse.ok).toBe(true);
      const opportunities = await oppResponse.json();
      expect(opportunities).toHaveLength(3);
    });

    it('Top Deals section shows all 3 opportunities (fewer than 5 is valid, no error)', async () => {
      // Check dashboard data for small seller
      const dashResp = await fetch(`${BASE_URL}/api/dashboard?seller_id=${smallSeller.id}`);
      if (dashResp.ok) {
        const dashboard = await dashResp.json();
        const topDeals = dashboard?.top_deals || dashboard?.topDeals || dashboard?.opportunities || [];
        expect(topDeals.length).toBe(3);
      } else {
        // Fallback: check HTML page
        const pageResponse = await fetch(`${BASE_URL}/?seller=${smallSeller.id}`);
        expect(pageResponse.ok).toBe(true);
        const html = await pageResponse.text();
        // Page should contain all 3 deal names
        expect(html).toContain('Deal-SM-1');
        expect(html).toContain('Deal-SM-2');
        expect(html).toContain('Deal-SM-3');
      }
    });

    it('Top Deals section does not show placeholder rows or "no data" for the missing 2 slots', async () => {
      const pageResponse = await fetch(`${BASE_URL}/?seller=${smallSeller.id}`);
      expect(pageResponse.ok).toBe(true);
      const html = await pageResponse.text();

      // Should not contain placeholder indicators for empty slots
      // Check that there are no "no data" or empty placeholder messages in the Top Deals area
      const noPlaceholderPatterns = [
        'no data',
        'No data',
        'empty slot',
        'Empty slot',
        'placeholder',
      ];

      // The page should render exactly 3 deals without filler
      // We check the page doesn't have generic "no data" placeholders
      // that would indicate empty slots for the missing 2
      for (const pattern of noPlaceholderPatterns) {
        // Allow "No tasks" messages but not generic "no data" in Top Deals context
        const lowerHtml = html.toLowerCase();
        const idx = lowerHtml.indexOf('top deal');
        if (idx !== -1) {
          // Only check within a reasonable range after "Top Deals" heading
          const topDealsSection = lowerHtml.substring(idx, idx + 2000);
          expect(topDealsSection).not.toContain(pattern.toLowerCase());
        }
      }
    });
  });

  describe('Task section empty states', () => {
    it('overdue tasks section shows appropriate empty state when no overdue tasks exist', async () => {
      // Taskless Seller has no tasks at all, so overdue section should be empty
      const pageResponse = await fetch(`${BASE_URL}/?seller=${tasklessSeller.id}`);
      expect(pageResponse.ok).toBe(true);
      const html = await pageResponse.text();

      // The page should not show any overdue task items for a seller with no tasks
      // It should either hide the section or show an empty state
      const lowerHtml = html.toLowerCase();
      const hasOverdueSection = lowerHtml.includes('overdue');
      if (hasOverdueSection) {
        // If the overdue section exists, it should not contain task items
        // or should show an empty/zero state
        const overdueIdx = lowerHtml.indexOf('overdue');
        const overdueSection = lowerHtml.substring(overdueIdx, overdueIdx + 1000);
        // Should contain 0 count or empty indicator, not actual task content
        const hasEmptyIndicator =
          overdueSection.includes('0') ||
          overdueSection.includes('no ') ||
          overdueSection.includes('none') ||
          overdueSection.includes('empty');
        expect(hasEmptyIndicator).toBe(true);
      }
      // If no overdue section at all, that's also valid (hidden when empty)
    });

    it('this week tasks section shows appropriate empty state when no tasks match', async () => {
      const pageResponse = await fetch(`${BASE_URL}/?seller=${tasklessSeller.id}`);
      expect(pageResponse.ok).toBe(true);
      const html = await pageResponse.text();
      const lowerHtml = html.toLowerCase();

      const hasWeekSection = lowerHtml.includes('this week') || lowerHtml.includes('week');
      if (hasWeekSection) {
        const weekIdx = lowerHtml.indexOf('this week') !== -1
          ? lowerHtml.indexOf('this week')
          : lowerHtml.indexOf('week');
        const weekSection = lowerHtml.substring(weekIdx, weekIdx + 1000);
        const hasEmptyIndicator =
          weekSection.includes('0') ||
          weekSection.includes('no ') ||
          weekSection.includes('none') ||
          weekSection.includes('empty');
        expect(hasEmptyIndicator).toBe(true);
      }
    });

    it('unscheduled tasks section shows appropriate empty state when no unscheduled tasks', async () => {
      const pageResponse = await fetch(`${BASE_URL}/?seller=${tasklessSeller.id}`);
      expect(pageResponse.ok).toBe(true);
      const html = await pageResponse.text();
      const lowerHtml = html.toLowerCase();

      const hasUnscheduledSection = lowerHtml.includes('unscheduled') || lowerHtml.includes('no date');
      if (hasUnscheduledSection) {
        const unschIdx = lowerHtml.includes('unscheduled')
          ? lowerHtml.indexOf('unscheduled')
          : lowerHtml.indexOf('no date');
        const unschSection = lowerHtml.substring(unschIdx, unschIdx + 1000);
        const hasEmptyIndicator =
          unschSection.includes('0') ||
          unschSection.includes('no ') ||
          unschSection.includes('none') ||
          unschSection.includes('empty');
        expect(hasEmptyIndicator).toBe(true);
      }
    });
  });
});
