import { v4 as uuidv4 } from 'uuid';
import { getDb, withTransaction } from '../db';
import { findSellerByName, createSeller } from '../database/sellers';
import { findAccountByNameAndSeller, createAccount } from '../database/accounts';
import { upsertOpportunity } from '../database/opportunities';
import type { ParsedRow } from './parseCSV';
import { logger } from '../logger';

export interface CommitResult {
  sellers: number;
  accounts: number;
  opportunities: number;
  total_pipeline_value: number;
}

export function commitImport(rows: ParsedRow[]): CommitResult {
  if (rows.length === 0) {
    throw new Error('No valid data rows to import');
  }

  return withTransaction(() => {
    const sellerCache = new Map<string, string>(); // normalized name → id
    const accountCache = new Map<string, string>(); // "name|sellerId" → id
    let opportunityCount = 0;
    let totalPipeline = 0;

    for (const row of rows) {
      // Resolve seller
      const ownerName = (row.owner || 'Unassigned').replace(/\s+/g, ' ').trim();
      const ownerKey = ownerName.toLowerCase();
      let sellerId = sellerCache.get(ownerKey);

      if (!sellerId) {
        const existing = findSellerByName(ownerName);
        if (existing) {
          sellerId = existing.id;
        } else {
          sellerId = uuidv4();
          createSeller(sellerId, ownerName);
        }
        sellerCache.set(ownerKey, sellerId);
      }

      // Resolve account
      const accountName = (row.account_name || 'Unknown Account').replace(/\s+/g, ' ').trim();
      const accountKey = `${accountName.toLowerCase()}|${sellerId}`;
      let accountId = accountCache.get(accountKey);

      if (!accountId) {
        const existing = findAccountByNameAndSeller(accountName, sellerId);
        if (existing) {
          accountId = existing.id;
        } else {
          accountId = uuidv4();
          createAccount(accountId, sellerId, accountName);
        }
        accountCache.set(accountKey, accountId);
      }

      // Upsert opportunity
      const oppId = uuidv4();
      upsertOpportunity(oppId, accountId, row.opportunity_name, {
        deal_size: row.deal_size,
        stage: row.stage,
        close_date: row.close_date,
        probability: row.probability,
        next_step: row.next_step,
        lead_source: row.lead_source,
        type: row.type,
        age: row.age,
        created_date: row.created_date,
        renewal: row.renewal,
        fiscal_period: row.fiscal_period,
        metadata: row.metadata ? JSON.stringify(row.metadata) : null,
      });

      opportunityCount++;
      if (row.deal_size != null) {
        totalPipeline += row.deal_size;
      }
    }

    logger.info('import_committed', 'CSV import committed successfully', {
      sellers: sellerCache.size,
      accounts: accountCache.size,
      opportunities: opportunityCount,
    });

    return {
      sellers: sellerCache.size,
      accounts: accountCache.size,
      opportunities: opportunityCount,
      total_pipeline_value: totalPipeline,
    };
  });
}
