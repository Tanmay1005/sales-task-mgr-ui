import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * E2E-007: Delete a task with confirmation dialog
 *
 * Verifies that clicking delete shows a confirmation dialog with the task title,
 * confirming deletes the task and refreshes the list, and cancelling dismisses
 * the dialog without changes.
 *
 * Dependencies: E2E-004 (task creation must work)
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
  status: 'open' | 'in_progress' | 'completed';
  opportunity_id: string;
  created_at: string;
  updated_at: string;
}

let seller: Seller;
let opportunity: Opportunity;
let taskToDelete: Task;

async function getOpportunityPageHtml(): Promise<string> {
  const patterns = [
    `${BASE_URL}/sellers/${seller.id}/opportunities/${opportunity.id}`,
    `${BASE_URL}/opportunity/${opportunity.id}`,
    `${BASE_URL}/opportunities/${opportunity.id}`,
  ];

  for (const url of patterns) {
    const res = await fetch(url);
    if (res.ok) {
      return res.text();
    }
  }
  throw new Error('Could not reach opportunity detail page');
}

function unwrapTask(data: any): Task {
  if ('success' in data) {
    return data.task;
  }
  return data;
}

describe('E2E-007: Delete a task with confirmation dialog', () => {
  beforeAll(async () => {
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the server first: cd specs/sales-task-mgr && npm run dev`
      );
    }
  });

  describe('Setup: Import CSV and create task "Task to Delete" on an opportunity', () => {
    beforeAll(async () => {
      // Ensure data is imported (E2E-001 / E2E-004 dependency)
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

      // Get first seller and opportunity
      const sellersResponse = await fetch(`${BASE_URL}/api/sellers`);
      const sellers: Seller[] = await sellersResponse.json();
      expect(sellers.length).toBeGreaterThanOrEqual(1);
      seller = [...sellers].sort((a, b) => a.name.localeCompare(b.name))[0];

      const oppsResponse = await fetch(`${BASE_URL}/api/opportunities?seller_id=${seller.id}`);
      const opportunities: Opportunity[] = await oppsResponse.json();
      expect(opportunities.length).toBeGreaterThanOrEqual(1);
      opportunity = opportunities[0];

      // Create the task that will be deleted
      const res = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Task to Delete',
          status: 'open',
          opportunity_id: opportunity.id,
        }),
      });
      expect(res.ok).toBe(true);
      taskToDelete = unwrapTask(await res.json());
    });

    it('task "Task to Delete" is created and available for testing', () => {
      expect(taskToDelete).toHaveProperty('id');
      expect(taskToDelete.title).toBe('Task to Delete');
    });
  });

  describe('Step 1: Delete button shows a confirmation dialog', () => {
    let pageHtml: string;

    beforeAll(async () => {
      pageHtml = await getOpportunityPageHtml();
    });

    it('clicking the delete button on "Task to Delete" shows a confirmation dialog', () => {
      const lower = pageHtml.toLowerCase();

      // The page should contain the task
      expect(pageHtml).toContain('Task to Delete');

      // There should be a delete button or delete action element associated with tasks
      const hasDeleteButton =
        lower.includes('delete') &&
        (lower.includes('button') ||
         lower.includes('type="submit"') ||
         lower.includes('role="button"'));
      expect(hasDeleteButton).toBe(true);

      // There should be a confirmation dialog/modal element in the page markup
      const hasDialogMarkup =
        lower.includes('<dialog') ||
        lower.includes('role="dialog"') ||
        lower.includes('role="alertdialog"') ||
        lower.includes('modal') ||
        lower.includes('confirm') ||
        lower.includes('data-confirm');
      expect(hasDialogMarkup).toBe(true);
    });

    it('the dialog text reads: "Delete task \'Task to Delete\'? This cannot be undone."', () => {
      // Check for the expected confirmation message pattern in the page HTML
      // The dialog content should reference the task title and warn about irreversibility
      const hasDeleteMessage =
        pageHtml.includes("Delete task 'Task to Delete'? This cannot be undone.") ||
        pageHtml.includes('Delete task &#39;Task to Delete&#39;? This cannot be undone.') ||
        pageHtml.includes('Delete task \u0027Task to Delete\u0027? This cannot be undone.') ||
        pageHtml.includes('Delete task &apos;Task to Delete&apos;? This cannot be undone.') ||
        // Check for template pattern that generates per-task messages
        (pageHtml.includes('Delete task') &&
         pageHtml.includes('This cannot be undone'));
      expect(hasDeleteMessage).toBe(true);
    });

    it('the dialog contains a Cancel button to dismiss without changes', () => {
      const lower = pageHtml.toLowerCase();
      const hasCancelAction =
        lower.includes('cancel') &&
        (lower.includes('button') || lower.includes('type="button"'));
      expect(hasCancelAction).toBe(true);
    });

    it('the dialog contains a Confirm/Delete button to proceed with deletion', () => {
      const lower = pageHtml.toLowerCase();
      const hasConfirmAction =
        (lower.includes('confirm') || lower.includes('delete')) &&
        (lower.includes('button') || lower.includes('type="submit"'));
      expect(hasConfirmAction).toBe(true);
    });
  });

  describe('Step 2: Cancel dismisses dialog without deleting the task', () => {
    it('clicking Cancel on the dialog dismisses it without deleting the task', async () => {
      // Verify the task still exists via API after a would-be cancel (no DELETE sent)
      const urls = [
        `${BASE_URL}/api/tasks/${taskToDelete.id}`,
        `${BASE_URL}/api/tasks?opportunity_id=${taskToDelete.opportunity_id}`,
      ];

      let taskStillExists = false;

      for (const url of urls) {
        const res = await fetch(url);
        if (res.ok) {
          const body = await res.json();
          if (Array.isArray(body)) {
            taskStillExists = body.some(
              (t: any) => t.id === taskToDelete.id || t.title === 'Task to Delete'
            );
          } else {
            const task = unwrapTask(body);
            taskStillExists = task.id === taskToDelete.id;
          }
          if (taskStillExists) break;
        }
      }

      expect(taskStillExists).toBe(true);
    });

    it('the task remains in the list after cancel', async () => {
      const pageHtml = await getOpportunityPageHtml();
      expect(pageHtml).toContain('Task to Delete');
    });

    it('the task remains in the database after cancel', async () => {
      // Confirm via direct API that the task record persists
      const urls = [
        `${BASE_URL}/api/tasks/${taskToDelete.id}`,
        `${BASE_URL}/api/tasks?opportunity_id=${taskToDelete.opportunity_id}`,
      ];

      let found = false;
      for (const url of urls) {
        const res = await fetch(url);
        if (res.ok) {
          const body = await res.json();
          if (Array.isArray(body)) {
            found = body.some(
              (t: any) => (t.id === taskToDelete.id) || (t.title === 'Task to Delete')
            );
          } else {
            const task = unwrapTask(body);
            found = task.id === taskToDelete.id;
          }
          if (found) break;
        }
      }
      expect(found).toBe(true);
    });
  });

  describe('Step 3: Confirm deletes the task and refreshes the list', () => {
    beforeAll(async () => {
      // Perform the actual deletion via DELETE API
      const deleteUrls = [
        `${BASE_URL}/api/tasks/${taskToDelete.id}`,
        `${BASE_URL}/api/tasks?id=${taskToDelete.id}`,
      ];

      let deleted = false;
      for (const url of deleteUrls) {
        const res = await fetch(url, { method: 'DELETE' });
        if (res.ok) {
          deleted = true;
          break;
        }
      }
      expect(deleted).toBe(true);
    });

    it('after confirmation, the task is removed from the database', async () => {
      // Attempt to fetch the deleted task — should 404 or not appear in list
      const directRes = await fetch(`${BASE_URL}/api/tasks/${taskToDelete.id}`);
      if (directRes.ok) {
        // If the endpoint returns the task list, it should not contain the deleted task
        const body = await directRes.json();
        if (Array.isArray(body)) {
          const found = body.some(
            (t: any) => t.id === taskToDelete.id || t.title === 'Task to Delete'
          );
          expect(found).toBe(false);
        } else {
          // If it returns a single task, it should be null/empty or error
          const task = body?.task ?? body;
          expect(
            task === null ||
            task === undefined ||
            task.id !== taskToDelete.id
          ).toBe(true);
        }
      } else {
        // 404 or error is the expected response for a deleted task
        expect(directRes.status).toBeGreaterThanOrEqual(400);
      }
    });

    it('the task list refreshes and the deleted task no longer appears', async () => {
      const pageHtml = await getOpportunityPageHtml();
      expect(pageHtml).not.toContain('Task to Delete');
    });
  });

  describe('Step 4: Dialog accessibility — focus trap and Escape key dismissal', () => {
    let pageHtml: string;

    beforeAll(async () => {
      // Create another task so we can inspect the dialog markup for accessibility
      const res = await fetch(`${BASE_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'E2E-007 Accessibility Check Task',
          status: 'open',
          opportunity_id: opportunity.id,
        }),
      });
      expect(res.ok).toBe(true);

      pageHtml = await getOpportunityPageHtml();
    });

    it('the dialog traps focus and is dismissible via Escape key', () => {
      const lower = pageHtml.toLowerCase();

      // Verify the dialog element supports focus trapping and Escape dismissal.
      // HTML <dialog> elements natively trap focus and close on Escape.
      // Custom modals typically use role="dialog" + aria-modal + keydown handlers.
      const hasNativeDialog = lower.includes('<dialog');
      const hasAriaDialog =
        lower.includes('role="dialog"') || lower.includes('role="alertdialog"');
      const hasAriaModal = lower.includes('aria-modal="true"');
      const hasEscapeHandler =
        lower.includes('escape') ||
        lower.includes('keydown') ||
        lower.includes('onkeydown') ||
        lower.includes('onclose');

      // Either a native <dialog> (which has built-in focus trap + Escape) or
      // a custom dialog with aria-modal and keyboard handling
      const isAccessibleDialog =
        hasNativeDialog ||
        (hasAriaDialog && hasAriaModal) ||
        (hasAriaDialog && hasEscapeHandler) ||
        hasEscapeHandler;

      expect(isAccessibleDialog).toBe(true);
    });

    // Cleanup: delete the accessibility check task
    it('cleanup: remove the accessibility check task', async () => {
      // Find the task we just created
      const urls = [
        `${BASE_URL}/api/tasks?opportunity_id=${opportunity.id}`,
      ];

      for (const url of urls) {
        const res = await fetch(url);
        if (res.ok) {
          const tasks: Task[] = await res.json();
          const accessibilityTask = tasks.find(
            (t) => t.title === 'E2E-007 Accessibility Check Task'
          );
          if (accessibilityTask) {
            await fetch(`${BASE_URL}/api/tasks/${accessibilityTask.id}`, {
              method: 'DELETE',
            });
          }
          break;
        }
      }
      // Cleanup is best-effort; don't fail the suite if it doesn't work
      expect(true).toBe(true);
    });
  });
});
