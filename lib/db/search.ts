/**
 * Global search across opportunities, accounts, and tasks.
 * No indexes needed at portfolio scale — LIKE queries are instant.
 */

import { getDb } from './connection';

export type SearchResult = {
  id: string;
  name: string;
  type: 'account' | 'opportunity' | 'task';
  subtitle: string;
  href: string;
};

export function searchAll(query: string, limit = 5): SearchResult[] {
  const db = getDb();
  const pattern = `%${query}%`;
  const results: SearchResult[] = [];

  // Accounts
  const accounts = db.prepare(`
    SELECT a.id, a.name, s.name AS seller_name, s.id AS seller_id
    FROM accounts a
    JOIN sellers s ON a.seller_id = s.id
    WHERE a.name LIKE ? COLLATE NOCASE
    LIMIT ?
  `).all(pattern, limit) as Array<{ id: string; name: string; seller_name: string; seller_id: string }>;

  for (const a of accounts) {
    results.push({
      id: a.id,
      name: a.name,
      type: 'account',
      subtitle: a.seller_name,
      href: `/sellers/${a.seller_id}/accounts/${a.id}/opportunities`,
    });
  }

  // Opportunities
  const opps = db.prepare(`
    SELECT o.id, o.name, a.name AS account_name, o.deal_size
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE o.name LIKE ? COLLATE NOCASE
    LIMIT ?
  `).all(pattern, limit) as Array<{ id: string; name: string; account_name: string; deal_size: number | null }>;

  for (const o of opps) {
    results.push({
      id: o.id,
      name: o.name,
      type: 'opportunity',
      subtitle: o.account_name + (o.deal_size ? ` · $${Math.round(o.deal_size).toLocaleString()}` : ''),
      href: `/opportunities/${o.id}`,
    });
  }

  // Tasks
  const tasks = db.prepare(`
    SELECT t.id, t.title, o.name AS opportunity_name, t.opportunity_id
    FROM tasks t
    JOIN opportunities o ON t.opportunity_id = o.id
    WHERE t.title LIKE ? COLLATE NOCASE
    LIMIT ?
  `).all(pattern, limit) as Array<{ id: string; title: string; opportunity_name: string; opportunity_id: string }>;

  for (const t of tasks) {
    results.push({
      id: t.id,
      name: t.title,
      type: 'task',
      subtitle: t.opportunity_name,
      href: `/opportunities/${t.opportunity_id}`,
    });
  }

  return results;
}
