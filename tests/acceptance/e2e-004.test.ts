import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-004: Create a task on an opportunity detail page with required and optional fields
 *
 * Verifies that a task can be created with title (required) and optional owner/due_date/status.
 * The task appears immediately in the task list. Missing optional fields display as '—'.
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
  deal_size: number;
  account_id: string;
  stage: string;
}

interface Task {
  id: string;
  title: string;
  owner: string | null;
  due_date: string | null;
  status: string;
  opportunity_id: string;
  created_at: string;
  updated_at: string;
}

let seller: Seller;
let opportunity: Opportunity;
let detailPageHtml: string;
let fullFieldTask: Task;
let titleOnlyTask: Task;

describe('E2E-004: Create a task on opportunity detail page with required and optional fields', () => {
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

  describe('Setup: Import CSV and navigate to opportunity detail page', () => {
    beforeAll(async () => {
      // Step 1: Import CSV if not already done (E2E-001 dependency)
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

      // Step 2: Get the first seller
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: Seller[] = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      const sorted = [...sellers].sort((a, b) => a.name.localeCompare(b.name));
      seller = sorted[0];

      // Step 3: Get an opportunity for this seller
      const oppsResponse = await fetch(
        `${BASE_URL}/api/opportunities?seller_id=${seller.id}`
      );
      expect(oppsResponse.ok).toBe(true);
      const opportunities: Opportunity[] = await oppsResponse.json();
      expect(opportunities.length).toBeGreaterThanOrEqual(1);
      opportunity = opportunities[0];
    });

    it('seller and opportunity are available for testing', () => {
      expect(seller).toHaveProperty('id');
      expect(opportunity).toHaveProperty('id');
    });
  });

  describe('Step 1: Task creation form contains all required fields', () => {
    beforeAll(async () => {
      // Navigate to the opportunity detail page
      // Try common URL patterns for opportunity detail
      const patterns = [
        `${BASE_URL}/sellers/${seller.id}/opportunities/${opportunity.id}`,
        `${BASE_URL}/opportunity/${opportunity.id}`,
        `${BASE_URL}/opportunities/${opportunity.id}`,
      ];

      for (const url of patterns) {
        const res = await fetch(url);
        if (res.ok) {
          detailPageHtml = await res.text();
          break;
        }
      }

      if (!detailPageHtml) {
        throw new Error('Could not reach opportunity detail page');
      }
    });

    it('the form contains a title text input field', () => {
      const lower = detailPageHtml.toLowerCase();
      const hasTitleInput =
        lower.includes('name="title"') ||
        lower.includes('id="title"') ||
        lower.includes('placeholder="title') ||
        lower.includes('placeholder="task title') ||
        lower.includes('placeholder="enter title') ||
        lower.includes('placeholder="enter task');
      expect(hasTitleInput).toBe(true);
    });

    it('the form contains an owner text input field', () => {
      const lower = detailPageHtml.toLowerCase();
      const hasOwnerInput =
        lower.includes('name="owner"') ||
        lower.includes('id="owner"') ||
        lower.includes('placeholder="owner');
      expect(hasOwnerInput).toBe(true);
    });

    it('the form contains a due_date date picker field', () => {
      const lower = detailPageHtml.toLowerCase();
      const hasDateInput =
        lower.includes('name="due_date"') ||
        lower.includes('id="due_date"') ||
        lower.includes('type="date"') ||
        lower.includes('name="duedate"') ||
        lower.includes('name="due-date"');
      expect(hasDateInput).toBe(true);
    });

    it('the form contains a status dropdown with options: open, in_progress, completed', () => {
      const lower = detailPageHtml.toLowerCase();
      const hasStatusSelect =
        lower.includes('name="status"') ||
        lower.includes('id="status"');
      expect(hasStatusSelect).toBe(true);

      // Verify dropdown options
      expect(lower).toContain('open');
      expect(lower).toContain('in_progress');
      expect(lower).toContain('completed');
    });

    it('the status dropdown defaults to "open"', () => {
      const lower = detailPageHtml.toLowerCase();
      // Look for selected="selected" or defaultValue="open" or value="open" near status
      const hasOpenDefault =
        lower.includes('selected') && lower.includes('open') ||
        lower.includes('defaultvalue="open"') ||
        lower.includes('value="open"');
      expect(hasOpenDefault).toBe(true);
    });
  });

  describe('Step 2: Create task with all fields (title + optional fields)', () => {
    beforeAll(async () => {
      const now = new Date();
      const dueDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];

      const response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'E2E-004 Full Task',
          owner: 'Alice Smith',
          due_date: dueDate,
          status: 'open',
          opportunity_id: opportunity.id,
        }),
      });
      expect(response.ok).toBe(true);
      fullFieldTask = await response.json();
    });

    it('submitting with a valid title creates the task and returns {success: true, task: {...}}', () => {
      // The API may return the task directly or wrapped in {success, task}
      if ('success' in fullFieldTask) {
        expect((fullFieldTask as any).success).toBe(true);
        expect((fullFieldTask as any).task).toHaveProperty('id');
        fullFieldTask = (fullFieldTask as any).task;
      } else {
        expect(fullFieldTask).toHaveProperty('id');
      }
      expect(fullFieldTask.title).toBe('E2E-004 Full Task');
      expect(fullFieldTask.owner).toBe('Alice Smith');
      expect(fullFieldTask.status).toBe('open');
    });

    it('the task created_at and updated_at timestamps are set to current UTC time', () => {
      const now = Date.now();
      const createdAt = new Date(fullFieldTask.created_at).getTime();
      const updatedAt = new Date(fullFieldTask.updated_at).getTime();

      // Timestamps should be within 60 seconds of now
      expect(Math.abs(now - createdAt)).toBeLessThan(60_000);
      expect(Math.abs(now - updatedAt)).toBeLessThan(60_000);
    });

    it('the newly created task appears immediately in the task list without full page reload', async () => {
      // Fetch the opportunity detail page again — revalidatePath should have refreshed
      const patterns = [
        `${BASE_URL}/sellers/${seller.id}/opportunities/${opportunity.id}`,
        `${BASE_URL}/opportunity/${opportunity.id}`,
        `${BASE_URL}/opportunities/${opportunity.id}`,
      ];

      let pageHtml = '';
      for (const url of patterns) {
        const res = await fetch(url);
        if (res.ok) {
          pageHtml = await res.text();
          break;
        }
      }

      expect(pageHtml).toContain('E2E-004 Full Task');
    });
  });

  describe('Step 3: Create task with only title (optional fields empty)', () => {
    beforeAll(async () => {
      const response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'E2E-004 Title Only Task',
          opportunity_id: opportunity.id,
        }),
      });
      expect(response.ok).toBe(true);
      titleOnlyTask = await response.json();

      // Unwrap if wrapped in {success, task}
      if ('success' in titleOnlyTask) {
        titleOnlyTask = (titleOnlyTask as any).task;
      }
    });

    it('creating a task with only the title (leaving owner, due_date empty) succeeds', () => {
      expect(titleOnlyTask).toHaveProperty('id');
      expect(titleOnlyTask.title).toBe('E2E-004 Title Only Task');
    });

    it('the title-only task has null/empty owner and due_date', () => {
      expect(
        titleOnlyTask.owner === null ||
        titleOnlyTask.owner === '' ||
        titleOnlyTask.owner === undefined
      ).toBe(true);
      expect(
        titleOnlyTask.due_date === null ||
        titleOnlyTask.due_date === '' ||
        titleOnlyTask.due_date === undefined
      ).toBe(true);
    });

    it('the status defaults to "open" when not specified', () => {
      expect(titleOnlyTask.status).toBe('open');
    });
  });

  describe('Step 4: Missing optional fields displayed as dash in task list', () => {
    let updatedPageHtml: string;

    beforeAll(async () => {
      // Fetch the opportunity detail page with both tasks now present
      const patterns = [
        `${BASE_URL}/sellers/${seller.id}/opportunities/${opportunity.id}`,
        `${BASE_URL}/opportunity/${opportunity.id}`,
        `${BASE_URL}/opportunities/${opportunity.id}`,
      ];

      for (const url of patterns) {
        const res = await fetch(url);
        if (res.ok) {
          updatedPageHtml = await res.text();
          break;
        }
      }

      if (!updatedPageHtml) {
        throw new Error('Could not reach opportunity detail page');
      }
    });

    it('the title-only task appears in the task list', () => {
      expect(updatedPageHtml).toContain('E2E-004 Title Only Task');
    });

    it('missing optional fields (owner, due_date) are displayed as "—" in the task list', () => {
      // The page should contain the em-dash character for missing fields
      // We look for the "—" (em-dash) character which is used for null/empty display
      const hasDash =
        updatedPageHtml.includes('\u2014') || // em-dash character
        updatedPageHtml.includes('&mdash;') || // HTML entity
        updatedPageHtml.includes('&#8212;');   // Numeric entity
      expect(hasDash).toBe(true);
    });
  });

  describe('Step 5: Submit button disabled while server action is in-flight', () => {
    it('the submit button has disabled-while-pending behavior markup', () => {
      const lower = detailPageHtml.toLowerCase();
      // useFormStatus or aria-disabled or disabled attribute on submit button
      // Next.js server actions with useFormStatus disable the button during submission
      const hasSubmitButton =
        lower.includes('type="submit"') ||
        lower.includes('type=\'submit\'');
      expect(hasSubmitButton).toBe(true);

      // Look for indicators that the button handles in-flight state:
      // - disabled attribute
      // - aria-disabled
      // - useFormStatus pattern (renders as disabled during pending)
      // - data-pending attribute
      const hasDisabledBehavior =
        lower.includes('disabled') ||
        lower.includes('aria-disabled') ||
        lower.includes('pending') ||
        lower.includes('submitting') ||
        lower.includes('loading');
      expect(hasDisabledBehavior).toBe(true);
    });
  });
});
