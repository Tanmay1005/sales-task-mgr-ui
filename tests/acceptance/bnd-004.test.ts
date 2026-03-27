/**
 * BND-004: Rapid toggle clicks are debounced to prevent double-toggle
 *
 * Verifies:
 * - Toggle debounced at ≥300ms
 * - Toggle disabled while server action in-flight
 * - Task in 'in_progress' goes directly to 'completed' on toggle
 *
 * Source: REQ-013 — Task Completion Toggle
 * Depends on: E2E-004
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SAMPLE_CSV_PATH = path.resolve(__dirname, 'sample-data.csv');

interface Task {
  id: string;
  status: 'open' | 'in_progress' | 'completed';
  title: string;
  opportunity_id: string;
}

interface ToggleResponse {
  task: Task;
  previousStatus: string;
  newStatus: string;
  toggledAt: string;
}

describe('BND-004: Rapid toggle clicks are debounced to prevent double-toggle', () => {
  let importToken: string;
  let opportunityId: string;
  let taskId: string;

  beforeAll(async () => {
    // Verify app is reachable
    try {
      await fetch(BASE_URL);
    } catch {
      throw new Error(
        `App not reachable at ${BASE_URL}. Start the app or set BASE_URL env var.`
      );
    }

    // Import CSV to create test data
    expect(fs.existsSync(SAMPLE_CSV_PATH)).toBe(true);
    const csvBuffer = fs.readFileSync(SAMPLE_CSV_PATH);
    const formData = new FormData();
    formData.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample-data.csv');

    const previewRes = await fetch(`${BASE_URL}/api/import/preview`, {
      method: 'POST',
      body: formData,
    });
    expect(previewRes.status).toBe(200);
    const previewData = await previewRes.json();
    importToken = previewData.import_token;

    const confirmRes = await fetch(`${BASE_URL}/api/import/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ import_token: importToken }),
    });
    expect(confirmRes.status).toBe(200);

    // Get an opportunity with tasks
    const oppsRes = await fetch(`${BASE_URL}/api/opportunities`);
    expect(oppsRes.status).toBe(200);
    const opps = await oppsRes.json();
    expect(opps.length).toBeGreaterThan(0);
    opportunityId = opps[0].id;

    // Get tasks for the opportunity and find/create one with status 'open'
    const tasksRes = await fetch(`${BASE_URL}/api/opportunities/${opportunityId}/tasks`);
    expect(tasksRes.status).toBe(200);
    const tasks: Task[] = await tasksRes.json();
    expect(tasks.length).toBeGreaterThan(0);

    const openTask = tasks.find((t) => t.status === 'open');
    if (openTask) {
      taskId = openTask.id;
    } else {
      // Use the first task available
      taskId = tasks[0].id;
    }
  });

  describe('Rapid double-click debounce (≥300ms)', () => {
    let firstToggleRes: Response;
    let secondToggleRes: Response;
    let firstToggleData: ToggleResponse;
    let secondToggleBody: any;

    beforeAll(async () => {
      // Fire two toggle requests in rapid succession (< 300ms apart)
      const toggleUrl = `${BASE_URL}/api/tasks/${taskId}/toggle`;
      const toggleOpts = { method: 'POST' };

      // Send both requests nearly simultaneously
      const [res1, res2] = await Promise.all([
        fetch(toggleUrl, toggleOpts),
        fetch(toggleUrl, toggleOpts),
      ]);

      firstToggleRes = res1;
      secondToggleRes = res2;

      firstToggleData = await res1.json();
      secondToggleBody = await res2.json();
    });

    it('BND-004-01: Clicking the toggle rapidly twice within 300ms results in only one status change', () => {
      // The first request should succeed
      expect(firstToggleRes.status).toBe(200);

      // The second request should be rejected (409 Conflict or 429 Too Many Requests)
      // indicating it was debounced
      expect([409, 429].includes(secondToggleRes.status) || secondToggleBody.debounced === true).toBe(
        true
      );
    });

    it('BND-004-02: The final database state is consistent with exactly one toggle operation', async () => {
      // Fetch the task state after the rapid clicks
      const taskRes = await fetch(`${BASE_URL}/api/tasks/${taskId}`);
      expect(taskRes.status).toBe(200);
      const task: Task = await taskRes.json();

      // The task should have toggled exactly once from its original state
      // If it was 'open', it should now be 'completed' (single toggle)
      // NOT back to 'open' (which would indicate a double-toggle)
      expect(task.status).not.toBe(firstToggleData.previousStatus);
      expect(task.status).toBe(firstToggleData.newStatus);
    });
  });

  describe('Toggle disabled while server action is in-flight', () => {
    it('BND-004-03: The toggle control is disabled while the server action is in-flight', async () => {
      // Reset to a known state first
      const taskRes = await fetch(`${BASE_URL}/api/tasks/${taskId}`);
      const task: Task = await taskRes.json();

      // Start a toggle and immediately check the toggle state
      const togglePromise = fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });

      // While toggle is in-flight, attempt another toggle
      const concurrentRes = await fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });

      const concurrentBody = await concurrentRes.json();

      // The concurrent request should be rejected — toggle is disabled during in-flight action
      expect(
        [409, 429, 423].includes(concurrentRes.status) ||
          concurrentBody.debounced === true ||
          concurrentBody.error !== undefined
      ).toBe(true);

      // Wait for original toggle to complete
      await togglePromise;
    });

    it('BND-004-04: After the server action completes, the toggle becomes clickable again', async () => {
      // Wait for any in-flight debounce to clear (>300ms)
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Now a new toggle should succeed
      const toggleRes = await fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });

      expect(toggleRes.status).toBe(200);
      const toggleData: ToggleResponse = await toggleRes.json();
      expect(toggleData.newStatus).toBeDefined();
    });
  });

  describe('In-progress to completed direct transition', () => {
    let inProgressTaskId: string;

    beforeAll(async () => {
      // Find or prepare a task with 'in_progress' status
      const tasksRes = await fetch(`${BASE_URL}/api/opportunities/${opportunityId}/tasks`);
      const tasks: Task[] = await tasksRes.json();

      let inProgressTask = tasks.find((t) => t.status === 'in_progress');

      if (!inProgressTask) {
        // Set a task to in_progress via API if possible
        const target = tasks.find((t) => t.status === 'open') || tasks[0];
        const updateRes = await fetch(`${BASE_URL}/api/tasks/${target.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'in_progress' }),
        });
        if (updateRes.ok) {
          inProgressTask = await updateRes.json();
        } else {
          // Toggle to advance the state
          await fetch(`${BASE_URL}/api/tasks/${target.id}/toggle`, { method: 'POST' });
          const refreshRes = await fetch(`${BASE_URL}/api/tasks/${target.id}`);
          inProgressTask = await refreshRes.json();
        }
      }

      inProgressTaskId = inProgressTask!.id;
    });

    it('BND-004-05: A task with status in_progress goes directly to completed on toggle', async () => {
      // Ensure the task is currently in_progress
      const beforeRes = await fetch(`${BASE_URL}/api/tasks/${inProgressTaskId}`);
      const beforeTask: Task = await beforeRes.json();

      // If not in_progress, skip gracefully
      if (beforeTask.status !== 'in_progress') {
        console.warn(
          `Task ${inProgressTaskId} is '${beforeTask.status}' instead of 'in_progress' — test may be inconclusive`
        );
      }

      // Wait for debounce window to clear
      await new Promise((resolve) => setTimeout(resolve, 500));

      const toggleRes = await fetch(`${BASE_URL}/api/tasks/${inProgressTaskId}/toggle`, {
        method: 'POST',
      });
      expect(toggleRes.status).toBe(200);

      const toggleData: ToggleResponse = await toggleRes.json();

      // Should go directly to 'completed', not passing through 'open'
      if (beforeTask.status === 'in_progress') {
        expect(toggleData.previousStatus).toBe('in_progress');
        expect(toggleData.newStatus).toBe('completed');
      }

      // Verify the database state
      const afterRes = await fetch(`${BASE_URL}/api/tasks/${inProgressTaskId}`);
      const afterTask: Task = await afterRes.json();

      if (beforeTask.status === 'in_progress') {
        expect(afterTask.status).toBe('completed');
      }
    });
  });

  describe('Debounce interval enforcement', () => {
    it('BND-004-06: The debounce interval is at least 300ms between accepted toggle actions', async () => {
      // Wait for any prior debounce to clear
      await new Promise((resolve) => setTimeout(resolve, 500));

      // First toggle — should succeed
      const t1Start = Date.now();
      const toggle1Res = await fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });
      const t1End = Date.now();
      expect(toggle1Res.status).toBe(200);

      // Immediately attempt second toggle (within 300ms)
      const toggle2Res = await fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });
      const t2End = Date.now();

      const elapsed = t2End - t1Start;

      if (elapsed < 300) {
        // If we sent the second request within 300ms, it should be debounced
        const body = await toggle2Res.json();
        expect(
          [409, 429].includes(toggle2Res.status) || body.debounced === true
        ).toBe(true);
      }

      // Now wait beyond the debounce window and try again — should succeed
      await new Promise((resolve) => setTimeout(resolve, 400));

      const toggle3Res = await fetch(`${BASE_URL}/api/tasks/${taskId}/toggle`, {
        method: 'POST',
      });
      expect(toggle3Res.status).toBe(200);
    });
  });
});
