import { getDb } from '../db';
import type { Opportunity, OpportunityWithAccount } from '../schemas';

export function getOpportunityById(id: string): (Opportunity & { account_name: string; seller_id: string }) | null {
  const db = getDb();
  const row = db.prepare(`
    SELECT o.*, a.name as account_name, a.seller_id
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE o.id = ?
  `).get(id);
  return (row as (Opportunity & { account_name: string; seller_id: string })) || null;
}

export function getOpportunitiesBySeller(
  sellerId: string,
  page: number = 1,
  pageSize: number = 25
): { opportunities: OpportunityWithAccount[]; total: number } {
  const db = getDb();
  const offset = (page - 1) * pageSize;

  const total = db.prepare(`
    SELECT COUNT(*) as count FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
  `).get(sellerId) as { count: number };

  const rows = db.prepare(`
    SELECT o.*, a.name as account_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.opportunity_id = o.id) as task_count
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
    ORDER BY
      CASE WHEN o.deal_size IS NULL THEN 1 ELSE 0 END,
      o.deal_size DESC,
      o.name ASC
    LIMIT ? OFFSET ?
  `).all(sellerId, pageSize, offset) as OpportunityWithAccount[];

  return { opportunities: rows, total: total.count };
}

export function getTopDeals(sellerId: string, limit: number = 5): OpportunityWithAccount[] {
  const db = getDb();
  return db.prepare(`
    SELECT o.*, a.name as account_name,
      (SELECT COUNT(*) FROM tasks t WHERE t.opportunity_id = o.id) as task_count
    FROM opportunities o
    JOIN accounts a ON o.account_id = a.id
    WHERE a.seller_id = ?
    ORDER BY
      CASE WHEN o.deal_size IS NULL THEN 1 ELSE 0 END,
      o.deal_size DESC,
      o.name ASC
    LIMIT ?
  `).all(sellerId, limit) as OpportunityWithAccount[];
}

export function upsertOpportunity(
  id: string,
  accountId: string,
  name: string,
  fields: Partial<Omit<Opportunity, 'id' | 'account_id' | 'name'>>
): void {
  const db = getDb();
  const existing = db.prepare(
    'SELECT id FROM opportunities WHERE LOWER(name) = LOWER(?) AND account_id = ?'
  ).get(name.replace(/\s+/g, ' ').trim(), accountId) as { id: string } | undefined;

  if (existing) {
    db.prepare(`
      UPDATE opportunities SET
        deal_size = ?, stage = ?, close_date = ?, probability = ?,
        next_step = ?, lead_source = ?, type = ?, age = ?,
        created_date = ?, renewal = ?, fiscal_period = ?, metadata = ?
      WHERE id = ?
    `).run(
      fields.deal_size ?? null, fields.stage ?? null, fields.close_date ?? null,
      fields.probability ?? null, fields.next_step ?? null, fields.lead_source ?? null,
      fields.type ?? null, fields.age ?? null, fields.created_date ?? null,
      fields.renewal != null ? (fields.renewal ? 1 : 0) : null,
      fields.fiscal_period ?? null, fields.metadata ?? null,
      existing.id
    );
  } else {
    db.prepare(`
      INSERT INTO opportunities (id, account_id, name, deal_size, stage, close_date, probability,
        next_step, lead_source, type, age, created_date, renewal, fiscal_period, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, accountId, name.replace(/\s+/g, ' ').trim(),
      fields.deal_size ?? null, fields.stage ?? null, fields.close_date ?? null,
      fields.probability ?? null, fields.next_step ?? null, fields.lead_source ?? null,
      fields.type ?? null, fields.age ?? null, fields.created_date ?? null,
      fields.renewal != null ? (fields.renewal ? 1 : 0) : null,
      fields.fiscal_period ?? null, fields.metadata ?? null
    );
  }
}
