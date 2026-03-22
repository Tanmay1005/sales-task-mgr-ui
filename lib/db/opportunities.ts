/**
 * Opportunity data access layer.
 */

import { getDb } from './connection';

export type Opportunity = {
  id: string;
  name: string;
  deal_size: number | null;
  deal_currency: string;
  account_id: string;
  stage: string | null;
  close_date: string | null;
  probability: number | null;
  next_step: string | null;
  lead_source: string | null;
  type: string | null;
  age: number | null;
  created_date: string | null;
  renewal: boolean;
  fiscal_period: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

type OpportunityRow = Omit<Opportunity, 'renewal' | 'metadata'> & {
  renewal: number;
  metadata: string;
};

function rowToOpportunity(row: OpportunityRow): Opportunity {
  return {
    ...row,
    renewal: row.renewal === 1,
    metadata: JSON.parse(row.metadata || '{}'),
  };
}

export function getOpportunityById(id: string): Opportunity | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id) as OpportunityRow | undefined;
  if (!row) return null;
  return rowToOpportunity(row);
}

export type OpportunityWithAccount = Opportunity & {
  account_name: string;
  seller_id: string;
};

type OpportunityWithAccountRow = OpportunityRow & {
  account_name: string;
  seller_id: string;
};

/**
 * Gets an opportunity by ID with its parent account name and seller ID.
 * Returns null if not found.
 */
export interface OpportunitySummary {
  id: string;
  name: string;
  dealSize: number | null;
  dealCurrency: string;
  stage: string | null;
  closeDate: string | null;
  probability: number | null;
  openTaskCount: number;
}

/**
 * Returns all opportunities for an account, sorted by deal_size DESC (nulls last),
 * then close_date ASC (nulls last). Includes open task count via LEFT JOIN.
 *
 * Guards against cross-seller access: account must belong to the given seller.
 * Returns null if the account doesn't exist or doesn't belong to the seller.
 */
export function getOpportunitiesByAccount(
  accountId: string,
  sellerId: string,
  db?: import('better-sqlite3').Database,
): OpportunitySummary[] | null {
  const conn = db ?? getDb();

  // Verify account belongs to seller
  const account = conn.prepare(
    'SELECT id FROM accounts WHERE id = ? AND seller_id = ?'
  ).get(accountId, sellerId) as { id: string } | undefined;

  if (!account) return null;

  const rows = conn.prepare(`
    SELECT o.id, o.name, o.deal_size, o.deal_currency, o.stage, o.close_date, o.probability,
      COUNT(CASE WHEN t.status != 'completed' THEN 1 END) AS open_task_count
    FROM opportunities o
    LEFT JOIN tasks t ON t.opportunity_id = o.id
    WHERE o.account_id = ?
    GROUP BY o.id
    ORDER BY
      CASE WHEN o.deal_size IS NULL THEN 1 ELSE 0 END,
      o.deal_size DESC,
      CASE WHEN o.close_date IS NULL THEN 1 ELSE 0 END,
      o.close_date ASC
  `).all(accountId) as Array<{
    id: string;
    name: string;
    deal_size: number | null;
    deal_currency: string;
    stage: string | null;
    close_date: string | null;
    probability: number | null;
    open_task_count: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    dealSize: r.deal_size,
    dealCurrency: r.deal_currency ?? 'USD',
    stage: r.stage,
    closeDate: r.close_date,
    probability: r.probability,
    openTaskCount: r.open_task_count,
  }));
}

export function getOpportunityWithAccount(id: string): OpportunityWithAccount | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT o.*, a.name AS account_name, a.seller_id
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE o.id = ?
  `).get(id) as OpportunityWithAccountRow | undefined;
  if (!row) return null;
  const { account_name, seller_id, ...oppRow } = row;
  return { ...rowToOpportunity(oppRow as OpportunityRow), account_name, seller_id };
}
