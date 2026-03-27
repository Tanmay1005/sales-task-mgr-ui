import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db';
import type { Task, TaskCreate, TaskUpdate } from '../schemas';

export function getTasksByOpportunityId(opportunityId: string): Task[] {
  const db = getDb();
  return db.prepare(`
    SELECT * FROM tasks
    WHERE opportunity_id = ?
    ORDER BY
      CASE status
        WHEN 'open' THEN 0
        WHEN 'in_progress' THEN 1
        WHEN 'completed' THEN 2
      END,
      CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
      due_date ASC,
      created_at ASC
  `).all(opportunityId) as Task[];
}

export function getTaskById(id: string): Task | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  return (row as Task) || null;
}

export function createTask(opportunityId: string, input: TaskCreate): Task {
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO tasks (id, opportunity_id, title, description, owner, due_date, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, opportunityId, input.title,
    input.description ?? null, input.owner ?? null,
    input.due_date ?? null, input.status ?? 'open',
    now, now
  );

  return getTaskById(id)!;
}

export function updateTask(id: string, input: TaskUpdate): Task | null {
  const db = getDb();
  const existing = getTaskById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: string[] = [];
  const values: unknown[] = [];

  if (input.title !== undefined) { updates.push('title = ?'); values.push(input.title); }
  if (input.description !== undefined) { updates.push('description = ?'); values.push(input.description); }
  if (input.owner !== undefined) { updates.push('owner = ?'); values.push(input.owner); }
  if (input.due_date !== undefined) { updates.push('due_date = ?'); values.push(input.due_date); }
  if (input.status !== undefined) { updates.push('status = ?'); values.push(input.status); }

  updates.push('updated_at = ?');
  values.push(now);
  values.push(id);

  db.prepare(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  return getTaskById(id)!;
}

export function deleteTask(id: string): boolean {
  const db = getDb();
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return result.changes > 0;
}

export function getTasksForExport(sellerId: string): (Task & { account_name: string; opportunity_name: string; deal_size: number | null })[] {
  const db = getDb();
  return db.prepare(`
    SELECT t.*, a.name as account_name, o.name as opportunity_name, o.deal_size
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
    ORDER BY o.deal_size DESC, t.created_at ASC
  `).all(sellerId) as (Task & { account_name: string; opportunity_name: string; deal_size: number | null })[];
}
