/**
 * Account queries — read-only aggregations for account list views.
 */

import type Database from 'better-sqlite3';
import { getDb } from './connection';

export interface AccountSummary {
  id: string;
  name: string;
  opportunityCount: number;
  totalDealValue: number; // 0 if all nulls
}

/**
 * Returns all accounts for a seller with opportunity count and total deal value,
 * sorted by total deal value descending.
 *
 * Uses a single SQL query with GROUP BY — no JS-side aggregation.
 * COALESCE ensures null deal_size values contribute 0 to the sum.
 */
export function getAccountsBySellerWithSummary(
  sellerId: string,
  db?: Database.Database,
): AccountSummary[] {
  const conn = db ?? getDb();
  const stmt = conn.prepare(`
    SELECT a.id, a.name,
      COUNT(o.id) AS opportunity_count,
      COALESCE(SUM(CASE WHEN o.deal_currency IS NULL OR o.deal_currency = 'USD' THEN o.deal_size ELSE 0 END), 0) AS total_deal_value
    FROM accounts a
    LEFT JOIN opportunities o ON o.account_id = a.id
    WHERE a.seller_id = ?
    GROUP BY a.id, a.name
    ORDER BY total_deal_value DESC
  `);

  const rows = stmt.all(sellerId) as Array<{
    id: string;
    name: string;
    opportunity_count: number;
    total_deal_value: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    opportunityCount: r.opportunity_count,
    totalDealValue: r.total_deal_value,
  }));
}
