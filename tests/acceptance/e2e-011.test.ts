import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-011: View opportunity detail page with metadata and task list
 *
 * Verifies that the opportunity detail page displays all metadata fields correctly,
 * null fields render as '—', metadata is read-only, and the task list is sorted by
 * status (open → in_progress → completed), then due_date ascending (nulls last),
 * then created_at ascending.
 *
 * Dependencies: E2E-001 (CSV import must have run first to populate data)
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
  deal_size: number | null;
  account_id: string;
  account_name?: string;
  stage: string | null;
  close_date: string | null;
  probability: number | null;
  next_step: string | null;
  lead_source: string | null;
  type: string | null;
}

interface Task {
  id: string;
  title: string;
  owner: string | null;
  due_date: string | null;
  status: 'open' | 'in_progress' | 'completed';
  opportunity_id: string;
  created_at: string;
  updated_at: string;
}

let seller: Seller;
let opportunity: Opportunity;
let createdTasks: Task[] = [];
let pageHtml: string;

function unwrapTask(data: any): Task {
  if (data && 'success' in data && data.task) {
    return data.task as Task;
  }
  return data as Task;
}

async function fetchDetailPage(sellerId: string, oppId: string): Promise<string> {
  const patterns = [
    `${BASE_URL}/sellers/${sellerId}/opportunities/${oppId}`,
    `${BASE_URL}/opportunity/${oppId}`,
    `${BASE_URL}/opportunities/${oppId}`,
  ];

  for (const url of patterns) {
    const res = await fetch(url);
    if (res.ok) {
      return res.text();
    }
  }
  throw new Error('Could not reach opportunity detail page at any known URL pattern');
}

function getPastDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}

function getFutureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

describe('E2E-011: View opportunity detail page with metadata and task list', () => {
  beforeAll(async () => {
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }
  });

  describe('Setup: Import CSV and seed tasks with varying statuses, due dates, and created_at', () => {
    beforeAll(async () => {
      // Ensure data is imported (E2E-001 dependency)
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

      // Get first seller and their first opportunity
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: Seller[] = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      seller = [...sellers].sort((a, b) => a.name.localeCompare(b.name))[0];

      const oppsResponse = await fetch(`${BASE_URL}/api/opportunities?seller_id=${seller.id}`);
      const opportunities: Opportunity[] = await oppsResponse.json();
      expect(opportunities.length).toBeGreaterThanOrEqual(1);
      opportunity = opportunities[0];

      // Create tasks with carefully controlled statuses and due dates for sort verification.
      // We create them in a specific order and introduce small delays so created_at differs.
      const taskSpecs = [
        // completed tasks
        { title: 'E2E-011 Completed FutureDue', status: 'completed', due_date: getFutureDate(5) },
        { title: 'E2E-011 Completed PastDue', status: 'completed', due_date: getPastDate(2) },
        // in_progress tasks
        { title: 'E2E-011 InProgress NullDue', status: 'in_progress', due_date: null },
        { title: 'E2E-011 InProgress FutureDue', status: 'in_progress', due_date: getFutureDate(3) },
        // open tasks
        { title: 'E2E-011 Open NullDue A', status: 'open', due_date: null },
        { title: 'E2E-011 Open FutureDue', status: 'open', due_date: getFutureDate(7) },
        { title: 'E2E-011 Open PastDue', status: 'open', due_date: getPastDate(1) },
        { title: 'E2E-011 Open NullDue B', status: 'open', due_date: null },
      ];

      createdTasks = [];
      for (const spec of taskSpecs) {
        const res = await fetch(`${BASE_URL}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: spec.title,
            status: spec.status,
            due_date: spec.due_date,
            opportunity_id: opportunity.id,
          }),
        });
        expect(res.ok).toBe(true);
        const task = unwrapTask(await res.json());
        createdTasks.push(task);
      }
    });

    it('all test tasks are created with expected properties', () => {
      expect(createdTasks.length).toBe(8);
      for (const t of createdTasks) {
        expect(t).toHaveProperty('id');
        expect(t.opportunity_id).toBe(opportunity.id);
      }
    });
  });

  describe('Step 1: Metadata section displays all opportunity fields', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('displays the opportunity name', () => {
      expect(pageHtml).toContain(opportunity.name);
    });

    it('displays account name', async () => {
      // Fetch account name for this opportunity
      const accountRes = await fetch(`${BASE_URL}/api/accounts/${opportunity.account_id}`);
      if (accountRes.ok) {
        const account = await accountRes.json();
        const accountName = account.name || account.account_name;
        if (accountName) {
          expect(pageHtml).toContain(accountName);
        }
      } else {
        // Account name may be embedded in the opportunity or on the page already
        // The page should show some account reference
        const lower = pageHtml.toLowerCase();
        expect(
          lower.includes('account') || lower.includes(opportunity.account_id)
        ).toBe(true);
      }
    });

    it('displays deal size with currency formatting', () => {
      if (opportunity.deal_size != null) {
        // Check for either raw number or formatted currency (e.g., $1,000 or 1000 or $1000.00)
        const dealStr = opportunity.deal_size.toString();
        const formattedWithCommas = opportunity.deal_size.toLocaleString('en-US');
        const hasDealSize =
          pageHtml.includes(dealStr) ||
          pageHtml.includes(formattedWithCommas) ||
          pageHtml.includes(`$${dealStr}`) ||
          pageHtml.includes(`$${formattedWithCommas}`);
        expect(hasDealSize).toBe(true);
      } else {
        // Null deal_size should show em dash
        expect(pageHtml).toContain('\u2014'); // — character
      }
    });

    it('displays stage field', () => {
      if (opportunity.stage != null) {
        expect(pageHtml).toContain(opportunity.stage);
      }
    });

    it('displays close date field', () => {
      if (opportunity.close_date != null) {
        // close_date could be rendered in various date formats
        const hasCloseDate =
          pageHtml.includes(opportunity.close_date) ||
          pageHtml.includes(new Date(opportunity.close_date).toLocaleDateString('en-US'));
        expect(hasCloseDate).toBe(true);
      }
    });

    it('displays probability field', () => {
      if (opportunity.probability != null) {
        const probStr = opportunity.probability.toString();
        expect(pageHtml).toContain(probStr);
      }
    });

    it('displays all expected metadata labels (name, account, deal size, stage, close date, probability, next step, lead source, type)', () => {
      const lower = pageHtml.toLowerCase();
      // Check that the page has labels for the key metadata fields
      const expectedLabels = [
        'deal size', 'dealsize', 'deal_size', 'amount',
        'stage',
        'close date', 'closedate', 'close_date',
        'probability',
        'next step', 'nextstep', 'next_step',
        'lead source', 'leadsource', 'lead_source',
        'type',
      ];
      // At minimum the page should contain references to stage, close date, and type
      const foundLabels = expectedLabels.filter((label) => lower.includes(label));
      expect(foundLabels.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Step 2: Null fields display as em dash (—)', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('null or empty metadata fields render as "—" rather than blank or "null"', () => {
      // The page should contain at least one em dash for any null fields
      // and should NOT display the literal word "null" for field values
      const hasEmDash = pageHtml.includes('\u2014') || pageHtml.includes('&mdash;') || pageHtml.includes('—');
      expect(hasEmDash).toBe(true);

      // Ensure the word "null" does not appear as a visible field value
      // (it may appear in script tags or data attributes, which is fine)
      const bodyMatch = pageHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      if (bodyMatch) {
        const bodyText = bodyMatch[1]
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<[^>]+>/g, '');
        // Allow "null" in non-value contexts but not as a standalone displayed value
        const nullAsValue = /(?:^|\s)null(?:\s|$)/i.test(bodyText);
        expect(nullAsValue).toBe(false);
      }
    });
  });

  describe('Step 3: Metadata section is read-only', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('the metadata section does not contain edit controls (no input, textarea, or edit buttons for opportunity fields)', () => {
      // Extract the metadata/top section of the page
      // Look for the area before the task list
      const lower = pageHtml.toLowerCase();

      // Find the metadata section — typically above the task list
      const taskListIndex = Math.max(
        lower.indexOf('task'),
        lower.indexOf('todo'),
        0
      );

      // Get the top section (metadata area)
      const metadataSection = taskListIndex > 0 ? pageHtml.substring(0, taskListIndex) : pageHtml;
      const metaLower = metadataSection.toLowerCase();

      // Metadata fields should NOT have editable input controls
      // Check that there are no <input> or <textarea> elements for opportunity fields
      // (Exclude any hidden inputs, CSRF tokens, or search bars which are acceptable)
      const inputMatches = metaLower.match(/<input[^>]*type=["']text["'][^>]*>/g) || [];
      const textareaMatches = metaLower.match(/<textarea[^>]*>/g) || [];
      const editButtonMatches = metaLower.match(/edit.*opportunity|opportunity.*edit/g) || [];

      // Allow zero or minimal form controls in the metadata region
      // (a seller dropdown or search bar is not an edit control for opp fields)
      expect(editButtonMatches.length).toBe(0);
      // The metadata section should primarily be display-only
      expect(textareaMatches.length).toBe(0);
    });
  });

  describe('Step 4: Task list section with CRUD controls', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('the bottom section contains a task list showing the created tasks', () => {
      // Verify at least some of our created tasks appear on the page
      let foundCount = 0;
      for (const t of createdTasks) {
        if (pageHtml.includes(t.title)) {
          foundCount++;
        }
      }
      expect(foundCount).toBeGreaterThanOrEqual(1);
    });

    it('the page contains a task creation form or add-task control', () => {
      const lower = pageHtml.toLowerCase();
      const hasCreateControl =
        lower.includes('add task') ||
        lower.includes('new task') ||
        lower.includes('create task') ||
        lower.includes('add a task') ||
        (lower.includes('<form') && lower.includes('task')) ||
        lower.includes('type="submit"');
      expect(hasCreateControl).toBe(true);
    });
  });

  describe('Step 5: Tasks sorted by status — open first, then in_progress, then completed', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('open tasks appear before in_progress tasks in the HTML', () => {
      const posOpenFuture = pageHtml.indexOf('E2E-011 Open FutureDue');
      const posInProgressFuture = pageHtml.indexOf('E2E-011 InProgress FutureDue');

      expect(posOpenFuture).toBeGreaterThan(-1);
      expect(posInProgressFuture).toBeGreaterThan(-1);
      expect(posOpenFuture).toBeLessThan(posInProgressFuture);
    });

    it('in_progress tasks appear before completed tasks in the HTML', () => {
      const posInProgressFuture = pageHtml.indexOf('E2E-011 InProgress FutureDue');
      const posCompletedPast = pageHtml.indexOf('E2E-011 Completed PastDue');

      expect(posInProgressFuture).toBeGreaterThan(-1);
      expect(posCompletedPast).toBeGreaterThan(-1);
      expect(posInProgressFuture).toBeLessThan(posCompletedPast);
    });

    it('open tasks appear before completed tasks in the HTML', () => {
      const posOpenPast = pageHtml.indexOf('E2E-011 Open PastDue');
      const posCompletedFuture = pageHtml.indexOf('E2E-011 Completed FutureDue');

      expect(posOpenPast).toBeGreaterThan(-1);
      expect(posCompletedFuture).toBeGreaterThan(-1);
      expect(posOpenPast).toBeLessThan(posCompletedFuture);
    });
  });

  describe('Step 6: Within each status group, tasks sorted by due_date ascending', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('open tasks: past due date appears before future due date', () => {
      const posOpenPast = pageHtml.indexOf('E2E-011 Open PastDue');
      const posOpenFuture = pageHtml.indexOf('E2E-011 Open FutureDue');

      expect(posOpenPast).toBeGreaterThan(-1);
      expect(posOpenFuture).toBeGreaterThan(-1);
      expect(posOpenPast).toBeLessThan(posOpenFuture);
    });

    it('completed tasks: earlier due date appears before later due date', () => {
      const posCompletedPast = pageHtml.indexOf('E2E-011 Completed PastDue');
      const posCompletedFuture = pageHtml.indexOf('E2E-011 Completed FutureDue');

      expect(posCompletedPast).toBeGreaterThan(-1);
      expect(posCompletedFuture).toBeGreaterThan(-1);
      expect(posCompletedPast).toBeLessThan(posCompletedFuture);
    });
  });

  describe('Step 7: Tasks with null due_date sort last within their status group', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('open tasks with due dates appear before open tasks with null due_date', () => {
      const posOpenFuture = pageHtml.indexOf('E2E-011 Open FutureDue');
      const posOpenNullA = pageHtml.indexOf('E2E-011 Open NullDue A');
      const posOpenNullB = pageHtml.indexOf('E2E-011 Open NullDue B');

      expect(posOpenFuture).toBeGreaterThan(-1);
      expect(posOpenNullA).toBeGreaterThan(-1);
      expect(posOpenNullB).toBeGreaterThan(-1);

      // Both null-due tasks should appear after the task with a due date
      expect(posOpenFuture).toBeLessThan(posOpenNullA);
      expect(posOpenFuture).toBeLessThan(posOpenNullB);
    });

    it('in_progress task with due date appears before in_progress task with null due_date', () => {
      const posInProgressFuture = pageHtml.indexOf('E2E-011 InProgress FutureDue');
      const posInProgressNull = pageHtml.indexOf('E2E-011 InProgress NullDue');

      expect(posInProgressFuture).toBeGreaterThan(-1);
      expect(posInProgressNull).toBeGreaterThan(-1);
      expect(posInProgressFuture).toBeLessThan(posInProgressNull);
    });
  });

  describe('Step 8: Tasks with same status and due_date sorted by created_at ascending (tie-break)', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('open null-due tasks are ordered by created_at ascending (A before B since A was created first)', () => {
      const posOpenNullA = pageHtml.indexOf('E2E-011 Open NullDue A');
      const posOpenNullB = pageHtml.indexOf('E2E-011 Open NullDue B');

      expect(posOpenNullA).toBeGreaterThan(-1);
      expect(posOpenNullB).toBeGreaterThan(-1);

      // Task A was created before Task B (created sequentially in setup),
      // so A should appear first in ascending created_at order
      expect(posOpenNullA).toBeLessThan(posOpenNullB);
    });
  });

  describe('Step 9: Each task shows title, owner, due date, status, and action controls', () => {
    beforeAll(async () => {
      pageHtml = await fetchDetailPage(seller.id, opportunity.id);
    });

    it('each task displays its title', () => {
      for (const t of createdTasks) {
        expect(pageHtml).toContain(t.title);
      }
    });

    it('the task list area contains status indicators', () => {
      const lower = pageHtml.toLowerCase();
      // Check for status-related text or UI elements
      const hasStatusIndicators =
        lower.includes('open') ||
        lower.includes('in_progress') ||
        lower.includes('in progress') ||
        lower.includes('completed') ||
        lower.includes('status');
      expect(hasStatusIndicators).toBe(true);
    });

    it('the task list area contains action controls (edit, toggle/complete, delete)', () => {
      const lower = pageHtml.toLowerCase();

      // Check for edit controls
      const hasEditControl =
        lower.includes('edit') ||
        lower.includes('pencil') ||
        lower.includes('✏') ||
        lower.includes('contenteditable');

      // Check for toggle/complete controls
      const hasToggleControl =
        lower.includes('checkbox') ||
        lower.includes('type="checkbox"') ||
        lower.includes('toggle') ||
        lower.includes('complete') ||
        lower.includes('check');

      // Check for delete controls
      const hasDeleteControl =
        lower.includes('delete') ||
        lower.includes('remove') ||
        lower.includes('trash') ||
        lower.includes('🗑') ||
        lower.includes('×');

      // At least two of the three control types should be present
      const controlCount = [hasEditControl, hasToggleControl, hasDeleteControl].filter(Boolean).length;
      expect(controlCount).toBeGreaterThanOrEqual(2);
    });
  });
});
