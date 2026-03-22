import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../connection.js';
import {
  createTask,
  getTaskById,
  listTasksByOpportunity,
  updateTask,
  deleteTask,
  validateCreateInput,
  validateUpdateInput,
} from '../tasks.js';
import type { CreateTaskInput } from '../tasks.js';
import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

/** Seed a seller + account + opportunity, return the opportunity ID. */
function seedOpportunity(db: Database.Database, name = 'Big Deal', sellerName = 'Test Seller'): string {
  const sellerId = uuidv4();
  const accountId = uuidv4();
  const oppId = uuidv4();

  db.prepare('INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)').run(sellerId, sellerName, sellerName.trim().toLowerCase());
  db.prepare('INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)').run(accountId, 'Acme Corp', sellerId);
  db.prepare('INSERT INTO opportunities (id, name, account_id) VALUES (?, ?, ?)').run(oppId, name, accountId);

  return oppId;
}

function validInput(oppId: string, overrides: Partial<CreateTaskInput> = {}): CreateTaskInput {
  return {
    title: 'Follow up with buyer',
    opportunity_id: oppId,
    ...overrides,
  };
}

describe('tasks DAL', () => {
  let db: Database.Database;
  let oppId: string;

  beforeEach(() => {
    db = createTestDb();
    oppId = seedOpportunity(db);
  });

  // --- createTask ---

  describe('createTask', () => {
    it('creates a task with required fields only', () => {
      const task = createTask(validInput(oppId), db);

      assert.ok(task.id);
      assert.equal(task.title, 'Follow up with buyer');
      assert.equal(task.description, null);
      assert.equal(task.owner, null);
      assert.equal(task.due_date, null);
      assert.equal(task.status, 'open');
      assert.equal(task.opportunity_id, oppId);
      assert.equal(task.version, 1);
      assert.ok(task.created_at);
      assert.ok(task.updated_at);
    });

    it('creates a task with all optional fields', () => {
      const task = createTask(validInput(oppId, {
        description: 'Send pricing deck',
        owner: 'Arnold Britto',
        due_date: '2026-04-01',
      }), db);

      assert.equal(task.description, 'Send pricing deck');
      assert.equal(task.owner, 'Arnold Britto');
      assert.equal(task.due_date, '2026-04-01');
    });

    it('trims title whitespace', () => {
      const task = createTask(validInput(oppId, { title: '  Call the CTO  ' }), db);
      assert.equal(task.title, 'Call the CTO');
    });

    it('trims owner whitespace and nullifies empty owner', () => {
      const task = createTask(validInput(oppId, { owner: '   ' }), db);
      assert.equal(task.owner, null);
    });

    it('stores null for omitted optional fields', () => {
      const task = createTask(validInput(oppId), db);
      assert.equal(task.owner, null);
      assert.equal(task.description, null);
      assert.equal(task.due_date, null);
    });
  });

  // --- getTaskById ---

  describe('getTaskById', () => {
    it('returns task by ID', () => {
      const created = createTask(validInput(oppId), db);
      const found = getTaskById(created.id, db);
      assert.deepEqual(found, created);
    });

    it('returns null for nonexistent ID', () => {
      const found = getTaskById(uuidv4(), db);
      assert.equal(found, null);
    });
  });

  // --- listTasksByOpportunity ---

  describe('listTasksByOpportunity', () => {
    it('returns empty array when no tasks exist', () => {
      const tasks = listTasksByOpportunity(oppId, db);
      assert.deepEqual(tasks, []);
    });

    it('returns tasks sorted by status then due_date', () => {
      createTask(validInput(oppId, { title: 'C-completed', due_date: '2026-03-01' }), db);
      // mark it completed
      const completed = db.prepare("SELECT id FROM tasks WHERE title = 'C-completed'").get() as { id: string };
      db.prepare("UPDATE tasks SET status = 'completed' WHERE id = ?").run(completed.id);

      createTask(validInput(oppId, { title: 'B-in_progress', due_date: '2026-03-15' }), db);
      const inProgress = db.prepare("SELECT id FROM tasks WHERE title = 'B-in_progress'").get() as { id: string };
      db.prepare("UPDATE tasks SET status = 'in_progress' WHERE id = ?").run(inProgress.id);

      createTask(validInput(oppId, { title: 'A-open-later', due_date: '2026-04-01' }), db);
      createTask(validInput(oppId, { title: 'A-open-sooner', due_date: '2026-03-20' }), db);
      createTask(validInput(oppId, { title: 'A-open-no-date' }), db);

      const tasks = listTasksByOpportunity(oppId, db);
      const titles = tasks.map(t => t.title);

      // open tasks first (sorted by due_date asc, nulls last)
      // then in_progress, then completed
      assert.deepEqual(titles, [
        'A-open-sooner',
        'A-open-later',
        'A-open-no-date',
        'B-in_progress',
        'C-completed',
      ]);
    });

    it('does not return tasks from other opportunities', () => {
      const otherOpp = seedOpportunity(db, 'Other Deal', 'Other Seller');
      createTask(validInput(oppId, { title: 'Mine' }), db);
      createTask(validInput(otherOpp, { title: 'Theirs' }), db);

      const tasks = listTasksByOpportunity(oppId, db);
      assert.equal(tasks.length, 1);
      assert.equal(tasks[0].title, 'Mine');
    });
  });

  // --- updateTask ---

  describe('updateTask', () => {
    it('updates title and bumps version', () => {
      const task = createTask(validInput(oppId), db);
      const updated = updateTask(task.id, { title: 'New title' }, 1, db);

      assert.ok(updated !== null && updated !== 'conflict');
      assert.equal(updated.title, 'New title');
      assert.equal(updated.version, 2);
    });

    it('updates status', () => {
      const task = createTask(validInput(oppId), db);
      const updated = updateTask(task.id, { status: 'completed' }, 1, db);

      assert.ok(updated !== null && updated !== 'conflict');
      assert.equal(updated.status, 'completed');
    });

    it('updates multiple fields at once', () => {
      const task = createTask(validInput(oppId), db);
      const updated = updateTask(task.id, {
        title: 'Updated',
        owner: 'Shwetha',
        due_date: '2026-05-01',
        status: 'in_progress',
      }, 1, db);

      assert.ok(updated !== null && updated !== 'conflict');
      assert.equal(updated.title, 'Updated');
      assert.equal(updated.owner, 'Shwetha');
      assert.equal(updated.due_date, '2026-05-01');
      assert.equal(updated.status, 'in_progress');
    });

    it('sets owner to null when empty string provided', () => {
      const task = createTask(validInput(oppId, { owner: 'Arnold' }), db);
      const updated = updateTask(task.id, { owner: '' }, 1, db);

      assert.ok(updated !== null && updated !== 'conflict');
      assert.equal(updated.owner, null);
    });

    it('returns conflict on version mismatch', () => {
      const task = createTask(validInput(oppId), db);
      // First update succeeds (version 1 → 2)
      updateTask(task.id, { title: 'V2' }, 1, db);
      // Second update with stale version 1
      const result = updateTask(task.id, { title: 'V3' }, 1, db);
      assert.equal(result, 'conflict');
    });

    it('returns null for nonexistent task', () => {
      const result = updateTask(uuidv4(), { title: 'Nope' }, 1, db);
      assert.equal(result, null);
    });

    it('returns current task when no fields provided', () => {
      const task = createTask(validInput(oppId), db);
      const result = updateTask(task.id, {}, 1, db);
      assert.ok(result !== null && result !== 'conflict');
      assert.equal(result.version, 1); // no bump
    });

    it('can update status from completed back to open', () => {
      const task = createTask(validInput(oppId), db);
      updateTask(task.id, { status: 'completed' }, 1, db);
      const reopened = updateTask(task.id, { status: 'open' }, 2, db);

      assert.ok(reopened !== null && reopened !== 'conflict');
      assert.equal(reopened.status, 'open');
    });
  });

  // --- deleteTask ---

  describe('deleteTask', () => {
    it('deletes an existing task', () => {
      const task = createTask(validInput(oppId), db);
      const deleted = deleteTask(task.id, db);

      assert.equal(deleted, true);
      assert.equal(getTaskById(task.id, db), null);
    });

    it('returns false for nonexistent task', () => {
      const deleted = deleteTask(uuidv4(), db);
      assert.equal(deleted, false);
    });
  });

  // --- validateCreateInput ---

  describe('validateCreateInput', () => {
    it('passes with valid input', () => {
      const errors = validateCreateInput(validInput(oppId));
      assert.equal(errors.length, 0);
    });

    it('rejects empty title', () => {
      const errors = validateCreateInput(validInput(oppId, { title: '' }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'title');
    });

    it('rejects whitespace-only title', () => {
      const errors = validateCreateInput(validInput(oppId, { title: '   ' }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'title');
    });

    it('rejects title over 500 chars', () => {
      const errors = validateCreateInput(validInput(oppId, { title: 'x'.repeat(501) }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'title');
      assert.ok(errors[0].message.includes('500'));
    });

    it('rejects owner over 200 chars', () => {
      const errors = validateCreateInput(validInput(oppId, { owner: 'x'.repeat(201) }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'owner');
    });

    it('rejects invalid due_date format', () => {
      const errors = validateCreateInput(validInput(oppId, { due_date: '03/25/2026' }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'due_date');
    });

    it('accepts valid due_date', () => {
      const errors = validateCreateInput(validInput(oppId, { due_date: '2026-03-25' }));
      assert.equal(errors.length, 0);
    });

    it('rejects description over 5000 chars', () => {
      const errors = validateCreateInput(validInput(oppId, { description: 'x'.repeat(5001) }));
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'description');
    });

    it('rejects missing opportunity_id', () => {
      const errors = validateCreateInput({ title: 'Test', opportunity_id: '' });
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'opportunity_id');
    });

    it('reports multiple errors at once', () => {
      const errors = validateCreateInput({ title: '', opportunity_id: '' });
      assert.ok(errors.length >= 2);
    });
  });

  // --- validateUpdateInput ---

  describe('validateUpdateInput', () => {
    it('passes with valid partial input', () => {
      const errors = validateUpdateInput({ title: 'Updated' });
      assert.equal(errors.length, 0);
    });

    it('passes with empty input (no fields to update)', () => {
      const errors = validateUpdateInput({});
      assert.equal(errors.length, 0);
    });

    it('rejects invalid status', () => {
      const errors = validateUpdateInput({ status: 'done' as any });
      assert.equal(errors.length, 1);
      assert.equal(errors[0].field, 'status');
    });

    it('accepts all valid statuses', () => {
      for (const status of ['open', 'in_progress', 'completed'] as const) {
        const errors = validateUpdateInput({ status });
        assert.equal(errors.length, 0, `status "${status}" should be valid`);
      }
    });
  });

  // --- ON DELETE CASCADE ---

  describe('cascade delete', () => {
    it('deletes tasks when parent opportunity is deleted', () => {
      const task = createTask(validInput(oppId), db);
      assert.ok(getTaskById(task.id, db));

      db.prepare('DELETE FROM opportunities WHERE id = ?').run(oppId);
      assert.equal(getTaskById(task.id, db), null);
    });
  });
});
