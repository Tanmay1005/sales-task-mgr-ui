/**
 * Core import upsert engine.
 *
 * Processes parsed CSV rows inside a single SQLite transaction:
 * - Validates required fields (opportunity name, account name, seller)
 * - Upserts sellers, accounts, opportunities
 * - Deduplicates by sf_opportunity_id (preferred) or (name, account_id) fallback
 * - Cleans up orphaned accounts (zero opportunities after import)
 * - Logs import to import_log table
 *
 * No HTTP concerns — purely data logic. Testable with in-memory SQLite.
 */

import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import type { ImportRequest, ImportSummary } from './types.js';

type RowFields = Record<string, unknown>;

type UpsertResult = {
  summary: ImportSummary;
  durationMs: number;
};

/**
 * Runs the full import upsert inside a single SQLite transaction.
 * Throws on unrecoverable DB errors (caller should catch and return 500).
 */
export function executeImport(
  db: Database.Database,
  request: ImportRequest,
): UpsertResult {
  const start = Date.now();

  const summary: ImportSummary = {
    accountsCreated: 0,
    accountsUpdated: 0,
    opportunitiesCreated: 0,
    opportunitiesUpdated: 0,
    totalDealValue: 0,
    dedupMethod: 'name_based',
    errors: [],
    warnings: [],
  };

  // Track dedup methods used across all rows
  let usedIdDedup = false;
  let usedNameDedup = false;

  // Validate we have rows
  if (!request.rows || request.rows.length === 0) {
    return { summary, durationMs: Date.now() - start };
  }

  // Prepare statements outside transaction for reuse
  const stmts = prepareStatements(db);

  // Cache for sellers and accounts resolved during this import
  const sellerCache = new Map<string, string>(); // name (lowercase) -> id
  const accountCache = new Map<string, string>(); // "sellerID|accountName (lowercase)" -> id
  // Track which accounts were touched so we can check for orphans
  const touchedAccountIds = new Set<string>();

  const validRows: Array<{ rowIndex: number; fields: RowFields; metadata: Record<string, string> }> = [];

  // Phase 1: Validate required fields
  for (const row of request.rows) {
    const error = validateRow(row.fields, request.defaultSellerName);
    if (error) {
      summary.errors.push({ rowIndex: row.rowIndex, reason: error });
      continue;
    }
    validRows.push(row);
  }

  // If ALL rows failed validation, don't even start a transaction
  if (validRows.length === 0) {
    return { summary, durationMs: Date.now() - start };
  }

  // Phase 2: Single transaction for all inserts/updates
  const runTransaction = db.transaction(() => {
    for (const row of validRows) {
      const fields = row.fields;

      // Resolve seller
      const sellerName = resolveSellerName(fields, request.defaultSellerName);
      const sellerId = upsertSeller(stmts, sellerCache, sellerName!, summary);

      // Resolve account
      const accountName = (fields['account.name'] as string).trim();
      const accountId = upsertAccount(stmts, accountCache, accountName, sellerId, summary);
      touchedAccountIds.add(accountId);

      // Resolve opportunity
      const sfId = fields['opportunity.sf_opportunity_id'] as string | undefined;
      const sfIdNormalized = sfId && typeof sfId === 'string' && sfId.trim() !== '' ? sfId.trim() : null;

      const oppResult = upsertOpportunity(stmts, fields, row.metadata, accountId, sfIdNormalized);
      if (oppResult.created) {
        summary.opportunitiesCreated++;
      } else {
        summary.opportunitiesUpdated++;
      }

      if (sfIdNormalized && !oppResult.created) {
        usedIdDedup = true;
      } else if (!sfIdNormalized && !oppResult.created) {
        usedNameDedup = true;
      }

      const dealSize = fields['opportunity.deal_size'] as number | null | undefined;
      if (typeof dealSize === 'number' && !isNaN(dealSize)) {
        summary.totalDealValue += dealSize;
      }
    }

    // Phase 3: Orphan cleanup — delete accounts with zero opportunities
    for (const accountId of touchedAccountIds) {
      const count = stmts.countOpportunitiesByAccount.get(accountId) as { cnt: number } | undefined;
      if (count && count.cnt === 0) {
        stmts.deleteAccount.run(accountId);
        // Adjust counts: this account was created/updated but is now removed
        // We still report the creation in the summary since it was part of the process
      }
    }

    // Phase 4: Log import
    const sellerId = sellerCache.values().next().value ?? null;
    if (sellerId) {
      stmts.insertImportLog.run(
        uuidv4(),
        sellerId,
        request.filename ?? null,
        request.rows.length,
        JSON.stringify(request.columnMappings),
        JSON.stringify(summary),
      );
    }
  });

  runTransaction();

  // Determine dedup method
  if (usedIdDedup && usedNameDedup) {
    summary.dedupMethod = 'mixed';
  } else if (usedIdDedup) {
    summary.dedupMethod = 'id_based';
  } else {
    summary.dedupMethod = 'name_based';
  }

  // Add name-based dedup warning
  if (usedNameDedup) {
    summary.warnings.push(
      'Import used name-based matching for some records. For more reliable dedup, include a Salesforce Opportunity ID column in your CSV.',
    );
  }

  const durationMs = Date.now() - start;
  console.log(
    `Import complete: duration=${durationMs}ms, rows=${request.rows.length}, ` +
    `created=${summary.opportunitiesCreated}, updated=${summary.opportunitiesUpdated}, ` +
    `errors=${summary.errors.length}, dedupMethod=${summary.dedupMethod}`,
  );

  return { summary, durationMs };
}

// --- Validation ---

function validateRow(fields: RowFields, defaultSellerName?: string): string | null {
  const oppName = fields['opportunity.name'];
  if (!oppName || (typeof oppName === 'string' && oppName.trim() === '')) {
    return 'Missing opportunity name';
  }

  const accountName = fields['account.name'];
  if (!accountName || (typeof accountName === 'string' && accountName.trim() === '')) {
    return 'Missing account name';
  }

  const sellerName = resolveSellerName(fields, defaultSellerName);
  if (!sellerName) {
    return 'Missing seller name (no opportunity owner and no default seller provided)';
  }

  return null;
}

function resolveSellerName(fields: RowFields, defaultSellerName?: string): string | null {
  const owner = fields['opportunity.owner'] as string | undefined;
  if (owner && typeof owner === 'string' && owner.trim() !== '') {
    return owner.trim();
  }
  if (defaultSellerName && defaultSellerName.trim() !== '') {
    return defaultSellerName.trim();
  }
  return null;
}

// --- Prepared statements ---

function prepareStatements(db: Database.Database) {
  return {
    findSellerByName: db.prepare(
      'SELECT id FROM sellers WHERE name = ? COLLATE NOCASE',
    ),
    insertSeller: db.prepare(
      'INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)',
    ),
    findAccountByNameAndSeller: db.prepare(
      'SELECT id FROM accounts WHERE name = ? COLLATE NOCASE AND seller_id = ?',
    ),
    insertAccount: db.prepare(
      'INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)',
    ),
    updateAccountTimestamp: db.prepare(
      'UPDATE accounts SET updated_at = datetime(\'now\') WHERE id = ?',
    ),
    findOppBySfId: db.prepare(
      'SELECT id FROM opportunities WHERE sf_opportunity_id = ?',
    ),
    findOppByNameAndAccount: db.prepare(
      'SELECT id FROM opportunities WHERE name = ? COLLATE NOCASE AND account_id = ?',
    ),
    insertOpportunity: db.prepare(`
      INSERT INTO opportunities (id, name, deal_size, deal_currency, account_id, sf_opportunity_id, stage, close_date,
        probability, next_step, lead_source, type, age, created_date, renewal, fiscal_period, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    updateOpportunity: db.prepare(`
      UPDATE opportunities SET
        name = ?, deal_size = ?, deal_currency = ?, sf_opportunity_id = COALESCE(?, sf_opportunity_id),
        stage = ?, close_date = ?, probability = ?, next_step = ?, lead_source = ?,
        type = ?, age = ?, created_date = ?, renewal = ?, fiscal_period = ?,
        metadata = ?, updated_at = datetime('now')
      WHERE id = ?
    `),
    countOpportunitiesByAccount: db.prepare(
      'SELECT COUNT(*) as cnt FROM opportunities WHERE account_id = ?',
    ),
    deleteAccount: db.prepare(
      'DELETE FROM accounts WHERE id = ?',
    ),
    insertImportLog: db.prepare(
      'INSERT INTO import_log (id, seller_id, filename, row_count, column_mappings, summary) VALUES (?, ?, ?, ?, ?, ?)',
    ),
  };
}

// --- Upsert helpers ---

function upsertSeller(
  stmts: ReturnType<typeof prepareStatements>,
  cache: Map<string, string>,
  name: string,
  summary: ImportSummary,
): string {
  const cacheKey = name.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const existing = stmts.findSellerByName.get(name) as { id: string } | undefined;
  if (existing) {
    cache.set(cacheKey, existing.id);
    return existing.id;
  }

  const id = uuidv4();
  stmts.insertSeller.run(id, name, name.trim().toLowerCase());
  cache.set(cacheKey, id);
  return id;
}

function upsertAccount(
  stmts: ReturnType<typeof prepareStatements>,
  cache: Map<string, string>,
  name: string,
  sellerId: string,
  summary: ImportSummary,
): string {
  const cacheKey = `${sellerId}|${name.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    // Account exists, touch timestamp
    stmts.updateAccountTimestamp.run(cached);
    summary.accountsUpdated++;
    return cached;
  }

  const existing = stmts.findAccountByNameAndSeller.get(name, sellerId) as { id: string } | undefined;
  if (existing) {
    cache.set(cacheKey, existing.id);
    stmts.updateAccountTimestamp.run(existing.id);
    summary.accountsUpdated++;
    return existing.id;
  }

  const id = uuidv4();
  stmts.insertAccount.run(id, name, sellerId);
  cache.set(cacheKey, id);
  summary.accountsCreated++;
  return id;
}

function upsertOpportunity(
  stmts: ReturnType<typeof prepareStatements>,
  fields: RowFields,
  metadata: Record<string, string>,
  accountId: string,
  sfId: string | null,
): { created: boolean } {
  const name = (fields['opportunity.name'] as string).trim();
  const dealSize = fields['opportunity.deal_size'] as number | null ?? null;
  const dealCurrency = (fields['opportunity.deal_currency'] as string | null) ?? 'USD';
  const stage = (fields['opportunity.stage'] as string | null) ?? null;
  const closeDate = (fields['opportunity.close_date'] as string | null) ?? null;
  const probability = (fields['opportunity.probability'] as number | null) ?? null;
  const nextStep = (fields['opportunity.next_step'] as string | null) ?? null;
  const leadSource = (fields['opportunity.lead_source'] as string | null) ?? null;
  const type = (fields['opportunity.type'] as string | null) ?? null;
  const age = (fields['opportunity.age'] as number | null) ?? null;
  const createdDate = (fields['opportunity.created_date'] as string | null) ?? null;
  const renewal = fields['opportunity.renewal'] === true ? 1 : 0;
  const fiscalPeriod = (fields['opportunity.fiscal_period'] as string | null) ?? null;
  const metadataJson = Object.keys(metadata).length > 0 ? JSON.stringify(metadata) : '{}';

  // Dedup: try sf_opportunity_id first
  if (sfId) {
    const existing = stmts.findOppBySfId.get(sfId) as { id: string } | undefined;
    if (existing) {
      stmts.updateOpportunity.run(
        name, dealSize, dealCurrency, sfId, stage, closeDate, probability, nextStep,
        leadSource, type, age, createdDate, renewal, fiscalPeriod, metadataJson,
        existing.id,
      );
      return { created: false };
    }
  }

  // Dedup: try (name, account_id) case-insensitive
  const existingByName = stmts.findOppByNameAndAccount.get(name, accountId) as { id: string } | undefined;
  if (existingByName) {
    stmts.updateOpportunity.run(
      name, dealSize, dealCurrency, sfId, stage, closeDate, probability, nextStep,
      leadSource, type, age, createdDate, renewal, fiscalPeriod, metadataJson,
      existingByName.id,
    );
    return { created: false };
  }

  // Insert new
  const id = uuidv4();
  stmts.insertOpportunity.run(
    id, name, dealSize, dealCurrency, accountId, sfId, stage, closeDate,
    probability, nextStep, leadSource, type, age, createdDate, renewal, fiscalPeriod, metadataJson,
  );
  return { created: true };
}
