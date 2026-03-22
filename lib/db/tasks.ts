/**
 * Task data access layer — CRUD operations for the tasks table.
 *
 * Every UPDATE sets updated_at = datetime('now') and increments version.
 * Conflict detection: UPDATE WHERE id = ? AND version = ? — if 0 rows affected, CONFLICT.
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb } from './connection';
import type Database from 'better-sqlite3';

export type Task = {
  id: string;
  title: string;
  description: string | null;
  owner: string | null;
  due_date: string | null;
  status: 'open' | 'in_progress' | 'completed';
  opportunity_id: string;
  version: number;
  created_at: string;
  updated_at: string;
};

export type CreateTaskInput = {
  title: string;
  description?: string | null;
  owner?: string | null;
  due_date?: string | null;
  opportunity_id: string;
};

export type UpdateTaskInput = {
  title?: string;
  description?: string | null;
  owner?: string | null;
  due_date?: string | null;
  status?: 'open' | 'in_progress' | 'completed';
};

const VALID_STATUSES = new Set(['open', 'in_progress', 'completed']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type TaskValidationError = {
  field: string;
  message: string;
};

/**
 * Validates create input. Returns array of field-level errors (empty = valid).
 */
export function validateCreateInput(input: CreateTaskInput): TaskValidationError[] {
  const errors: TaskValidationError[] = [];

  const title = input.title?.trim();
  if (!title) {
    errors.push({ field: 'title', message: 'Title is required' });
  } else if (title.length > 500) {
    errors.push({ field: 'title', message: 'Title must be 500 characters or fewer' });
  }

  if (input.owner !== undefined && input.owner !== null) {
    const owner = input.owner.trim();
    if (owner.length > 200) {
      errors.push({ field: 'owner', message: 'Owner must be 200 characters or fewer' });
    }
  }

  if (input.due_date !== undefined && input.due_date !== null) {
    if (!ISO_DATE_RE.test(input.due_date)) {
      errors.push({ field: 'due_date', message: 'Invalid date format. Use YYYY-MM-DD' });
    }
  }

  if (input.description !== undefined && input.description !== null) {
    if (input.description.length > 5000) {
      errors.push({ field: 'description', message: 'Description must be 5000 characters or fewer' });
    }
  }

  if (!input.opportunity_id) {
    errors.push({ field: 'opportunity_id', message: 'Opportunity ID is required' });
  }

  return errors;
}

/**
 * Validates update input. Returns array of field-level errors (empty = valid).
 */
export function validateUpdateInput(input: UpdateTaskInput): TaskValidationError[] {
  const errors: TaskValidationError[] = [];

  if (input.title !== undefined) {
    const title = input.title?.trim();
    if (!title) {
      errors.push({ field: 'title', message: 'Title is required' });
    } else if (title.length > 500) {
      errors.push({ field: 'title', message: 'Title must be 500 characters or fewer' });
    }
  }

  if (input.owner !== undefined && input.owner !== null) {
    const owner = input.owner.trim();
    if (owner.length > 200) {
      errors.push({ field: 'owner', message: 'Owner must be 200 characters or fewer' });
    }
  }

  if (input.due_date !== undefined && input.due_date !== null) {
    if (!ISO_DATE_RE.test(input.due_date)) {
      errors.push({ field: 'due_date', message: 'Invalid date format. Use YYYY-MM-DD' });
    }
  }

  if (input.description !== undefined && input.description !== null) {
    if (input.description.length > 5000) {
      errors.push({ field: 'description', message: 'Description must be 5000 characters or fewer' });
    }
  }

  if (input.status !== undefined && !VALID_STATUSES.has(input.status)) {
    errors.push({ field: 'status', message: 'Invalid status value. Must be one of: open, in_progress, completed' });
  }

  return errors;
}

/**
 * Creates a new task. Caller must validate input and verify opportunity exists.
 */
export function createTask(input: CreateTaskInput, db?: Database.Database): Task {
  const conn = db ?? getDb();
  const id = uuidv4();
  const title = input.title.trim();
  const owner = input.owner?.trim() || null;
  const description = input.description ?? null;
  const due_date = input.due_date ?? null;

  conn.prepare(`
    INSERT INTO tasks (id, title, description, owner, due_date, status, opportunity_id)
    VALUES (?, ?, ?, ?, ?, 'open', ?)
  `).run(id, title, description, owner, due_date, input.opportunity_id);

  return getTaskById(id, conn)!;
}

/**
 * Gets a task by ID. Returns null if not found.
 */
export function getTaskById(id: string, db?: Database.Database): Task | null {
  const conn = db ?? getDb();
  const row = conn.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as Task | undefined;
  return row ?? null;
}

/**
 * Lists all tasks for an opportunity, sorted by status (open → in_progress → completed)
 * then by due_date ascending (nulls last).
 */
export function listTasksByOpportunity(opportunityId: string, db?: Database.Database): Task[] {
  const conn = db ?? getDb();
  return conn.prepare(`
    SELECT * FROM tasks
    WHERE opportunity_id = ?
    ORDER BY
      CASE status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 WHEN 'completed' THEN 2 END,
      CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
      due_date ASC
  `).all(opportunityId) as Task[];
}

/**
 * Updates a task with optimistic concurrency control.
 * Returns the updated task, or null if not found.
 * Returns 'conflict' if version mismatch.
 */
export function updateTask(
  id: string,
  input: UpdateTaskInput,
  version: number,
  db?: Database.Database,
): Task | null | 'conflict' {
  const conn = db ?? getDb();

  // Build dynamic SET clause from provided fields
  const setClauses: string[] = [];
  const params: unknown[] = [];

  if (input.title !== undefined) {
    setClauses.push('title = ?');
    params.push(input.title.trim());
  }
  if (input.description !== undefined) {
    setClauses.push('description = ?');
    params.push(input.description);
  }
  if (input.owner !== undefined) {
    setClauses.push('owner = ?');
    params.push(input.owner?.trim() || null);
  }
  if (input.due_date !== undefined) {
    setClauses.push('due_date = ?');
    params.push(input.due_date);
  }
  if (input.status !== undefined) {
    setClauses.push('status = ?');
    params.push(input.status);
  }

  if (setClauses.length === 0) {
    return getTaskById(id, conn);
  }

  // Always bump version and updated_at
  setClauses.push('version = version + 1');
  setClauses.push("updated_at = datetime('now')");

  params.push(id, version);

  const result = conn.prepare(
    `UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ? AND version = ?`
  ).run(...params);

  if (result.changes === 0) {
    // Check if task exists at all
    const existing = getTaskById(id, conn);
    if (!existing) return null;
    return 'conflict';
  }

  return getTaskById(id, conn)!;
}

/**
 * Deletes a task by ID. Returns true if deleted, false if not found.
 */
export function deleteTask(id: string, db?: Database.Database): boolean {
  const conn = db ?? getDb();
  const result = conn.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return result.changes > 0;
}
