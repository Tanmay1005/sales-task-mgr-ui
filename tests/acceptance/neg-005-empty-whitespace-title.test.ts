import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * NEG-005: Attempt to create a task with empty or whitespace-only title
 *
 * Verifies that empty title shows inline validation error, whitespace-only title
 * is rejected, and title >500 chars is rejected with appropriate message.
 * Also verifies that exactly 500 characters succeeds.
 *
 * Dependencies: E2E-001 (CSV import must work so opportunities exist)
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
}

let seller: Seller;
let opportunity: Opportunity;
let initialTaskCount: number;

async function ensureDataImported(): Promise<void> {
  const sellersRes = await fetch(`${BASE_URL}/api/sellers`);
  const sellers: Seller[] = await sellersRes.json();
  if (sellers.length > 0) return;

  // Import sample CSV if no sellers exist
  const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
  const formData = new FormData();
  formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

  const previewRes = await fetch(`${BASE_URL}/api/import/preview`, {
    method: 'POST',
    body: formData,
  });
  const previewData = await previewRes.json();

  if (previewData.stagingId) {
    await fetch(`${BASE_URL}/api/import/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stagingId: previewData.stagingId }),
    });
  }
}

async function getTasksForOpportunity(opportunityId: string): Promise<any[]> {
  const res = await fetch(`${BASE_URL}/api/tasks?opportunity_id=${opportunityId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : data.tasks || [];
}

describe('NEG-005: Attempt to create a task with empty or whitespace-only title', () => {
  beforeAll(async () => {
    // Verify server is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }

    // Ensure data is imported
    await ensureDataImported();

    // Get a seller and opportunity to use for task creation
    const sellersRes = await fetch(`${BASE_URL}/api/sellers`);
    const sellers: Seller[] = await sellersRes.json();
    expect(sellers.length).toBeGreaterThanOrEqual(1);
    seller = sellers[0];

    const oppsRes = await fetch(`${BASE_URL}/api/opportunities?seller_id=${seller.id}`);
    const opportunities: Opportunity[] = await oppsRes.json();
    expect(opportunities.length).toBeGreaterThanOrEqual(1);
    opportunity = opportunities[0];

    // Record initial task count for this opportunity
    const tasks = await getTasksForOpportunity(opportunity.id);
    initialTaskCount = tasks.length;
  });

  describe('Empty title submission', () => {
    let response: Response;
    let responseBody: any;

    beforeAll(async () => {
      response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: '',
          opportunity_id: opportunity.id,
        }),
      });
      responseBody = await response.json().catch(() => null);
    });

    it('should reject empty title with a non-success HTTP status', () => {
      expect(response.ok).toBe(false);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    });

    it('should return a validation error for the empty title', () => {
      expect(responseBody).toBeTruthy();
      const body = JSON.stringify(responseBody).toLowerCase();
      expect(
        body.includes('title') || body.includes('required') || body.includes('validation') || body.includes('empty')
      ).toBe(true);
    });

    it('should not create a task record for the empty title submission', async () => {
      const tasks = await getTasksForOpportunity(opportunity.id);
      const emptyTitleTasks = tasks.filter((t: any) => t.title === '');
      expect(emptyTitleTasks).toHaveLength(0);
    });
  });

  describe('Whitespace-only title submission', () => {
    let response: Response;
    let responseBody: any;

    beforeAll(async () => {
      response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: '   ',
          opportunity_id: opportunity.id,
        }),
      });
      responseBody = await response.json().catch(() => null);
    });

    it('should reject whitespace-only title with a non-success HTTP status', () => {
      expect(response.ok).toBe(false);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    });

    it('should return a validation error for the whitespace-only title', () => {
      expect(responseBody).toBeTruthy();
      const body = JSON.stringify(responseBody).toLowerCase();
      expect(
        body.includes('title') || body.includes('required') || body.includes('validation') || body.includes('whitespace')
      ).toBe(true);
    });

    it('should not create a task record for the whitespace-only title submission', async () => {
      const tasks = await getTasksForOpportunity(opportunity.id);
      const whitespaceTasks = tasks.filter((t: any) => t.title?.trim() === '' || t.title === '   ');
      expect(whitespaceTasks).toHaveLength(0);
    });
  });

  describe('Title exceeding 500 characters', () => {
    let response: Response;
    let responseBody: any;
    const longTitle = 'A'.repeat(501);

    beforeAll(async () => {
      response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: longTitle,
          opportunity_id: opportunity.id,
        }),
      });
      responseBody = await response.json().catch(() => null);
    });

    it('should reject title exceeding 500 characters with a non-success HTTP status', () => {
      expect(response.ok).toBe(false);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    });

    it("should return validation error 'Title must be 500 characters or fewer'", () => {
      expect(responseBody).toBeTruthy();
      const body = JSON.stringify(responseBody);
      expect(body).toContain('Title must be 500 characters or fewer');
    });

    it('should not create a task record for the oversized title submission', async () => {
      const tasks = await getTasksForOpportunity(opportunity.id);
      const longTasks = tasks.filter((t: any) => t.title?.length > 500);
      expect(longTasks).toHaveLength(0);
    });
  });

  describe('Title with exactly 500 characters (boundary — should succeed)', () => {
    let response: Response;
    let responseBody: any;
    const exactTitle = 'B'.repeat(500);

    beforeAll(async () => {
      response = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: exactTitle,
          opportunity_id: opportunity.id,
        }),
      });
      responseBody = await response.json().catch(() => null);
    });

    afterAll(async () => {
      // Clean up the 500-char task if it was created
      if (responseBody?.id) {
        await fetch(`${BASE_URL}/api/tasks/${responseBody.id}`, { method: 'DELETE' });
      } else if (responseBody?.task?.id) {
        await fetch(`${BASE_URL}/api/tasks/${responseBody.task.id}`, { method: 'DELETE' });
      }
    });

    it('should accept a title with exactly 500 characters', () => {
      expect(response.ok).toBe(true);
      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
    });

    it('should return the created task with the 500-character title', () => {
      const task = responseBody?.task || responseBody;
      expect(task).toHaveProperty('id');
      expect(task.title).toBe(exactTitle);
      expect(task.title).toHaveLength(500);
    });
  });

  describe('Database integrity after invalid submissions', () => {
    it('should not have created any new task records from the invalid submissions', async () => {
      const tasks = await getTasksForOpportunity(opportunity.id);
      // The only new task should be the valid 500-char one (which may have been cleaned up).
      // No tasks with empty, whitespace-only, or >500 char titles should exist.
      const invalidTasks = tasks.filter(
        (t: any) =>
          t.title === '' ||
          t.title === '   ' ||
          t.title?.trim() === '' ||
          t.title?.length > 500
      );
      expect(invalidTasks).toHaveLength(0);
    });
  });
});
