/**
 * Dashboard data access — queries for the seller "Today" dashboard (REQ-006).
 *
 * All queries are scoped to a single seller ID. Date boundaries are computed
 * in the server timezone (US Eastern) and passed in as parameters.
 */

import { getDb } from './connection';
import type { Task } from './tasks';
import type Database from 'better-sqlite3';

export type DashboardTask = Task & {
  opportunity_id: string;
  opportunity_name: string;
  account_id: string;
  account_name: string;
};

export type DashboardOpportunity = {
  id: string;
  name: string;
  deal_size: number | null;
  deal_currency: string;
  stage: string | null;
  close_date: string | null;
  account_id: string;
  account_name: string;
};

/**
 * Overdue tasks: due_date < today AND status != 'completed', sorted by due_date ASC.
 * Tasks with null due_date are excluded.
 */
export function getOverdueTasks(
  sellerId: string,
  today: string,
  db?: Database.Database,
): DashboardTask[] {
  const conn = db ?? getDb();
  return conn.prepare(`
    SELECT t.*, o.name AS opportunity_name, o.id AS opportunity_id,
           a.id AS account_id, a.name AS account_name
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND t.due_date IS NOT NULL
      AND t.due_date < ?
      AND t.status != 'completed'
    ORDER BY t.due_date ASC
  `).all(sellerId, today) as DashboardTask[];
}

/**
 * Tasks due this week: due_date >= today AND due_date <= endOfWeek (Sunday),
 * sorted by due_date ASC. Tasks with null due_date are excluded.
 */
export function getDueThisWeekTasks(
  sellerId: string,
  today: string,
  endOfWeek: string,
  db?: Database.Database,
): DashboardTask[] {
  const conn = db ?? getDb();
  return conn.prepare(`
    SELECT t.*, o.name AS opportunity_name, o.id AS opportunity_id,
           a.id AS account_id, a.name AS account_name
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND t.due_date IS NOT NULL
      AND t.due_date >= ?
      AND t.due_date <= ?
      AND t.status != 'completed'
    ORDER BY t.due_date ASC
  `).all(sellerId, today, endOfWeek) as DashboardTask[];
}

/**
 * Top opportunities by deal_size descending. Nulls sort to bottom.
 */
export function getTopDeals(
  sellerId: string,
  limit: number = 10,
  db?: Database.Database,
): DashboardOpportunity[] {
  const conn = db ?? getDb();
  return conn.prepare(`
    SELECT o.id, o.name, o.deal_size, COALESCE(o.deal_currency, 'USD') AS deal_currency, o.stage, o.close_date,
           a.id AS account_id, a.name AS account_name
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
    ORDER BY
      CASE WHEN o.deal_size IS NULL THEN 1 ELSE 0 END,
      o.deal_size DESC
    LIMIT ?
  `).all(sellerId, limit) as DashboardOpportunity[];
}

export type DashboardStats = {
  pipelineValue: number;
  openTasks: number;
  overdueTasks: number;
  closingThisWeek: number;
};

/**
 * Dashboard summary stats for a seller.
 */
export function getDashboardStats(
  sellerId: string,
  today: string,
  endOfWeek: string,
  db?: Database.Database,
): DashboardStats {
  const conn = db ?? getDb();

  const pipeline = conn.prepare(`
    SELECT COALESCE(SUM(o.deal_size), 0) AS total
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND o.stage NOT IN ('Closed Won', 'Closed Lost')
      AND (o.deal_currency IS NULL OR o.deal_currency = 'USD')
  `).get(sellerId) as { total: number };

  const openCount = conn.prepare(`
    SELECT COUNT(*) AS cnt
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND t.status != 'completed'
  `).get(sellerId) as { cnt: number };

  const overdueCount = conn.prepare(`
    SELECT COUNT(*) AS cnt
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND t.due_date IS NOT NULL
      AND t.due_date < ?
      AND t.status != 'completed'
  `).get(sellerId, today) as { cnt: number };

  const closingCount = conn.prepare(`
    SELECT COUNT(*) AS cnt
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
      AND o.close_date >= ?
      AND o.close_date <= ?
      AND o.stage NOT IN ('Closed Won', 'Closed Lost')
  `).get(sellerId, today, endOfWeek) as { cnt: number };

  return {
    pipelineValue: pipeline.total,
    openTasks: openCount.cnt,
    overdueTasks: overdueCount.cnt,
    closingThisWeek: closingCount.cnt,
  };
}

/**
 * Most recent import date for a seller, or null if never imported.
 */
export function getLastImportDate(
  sellerId: string,
  db?: Database.Database,
): string | null {
  const conn = db ?? getDb();
  const row = conn.prepare(`
    SELECT MAX(created_at) AS last_import
    FROM import_log
    WHERE seller_id = ?
  `).get(sellerId) as { last_import: string | null } | undefined;
  return row?.last_import ?? null;
}
