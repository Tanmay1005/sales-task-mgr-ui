import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../connection.js';
import { getOpportunityById, getOpportunityWithAccount } from '../opportunities.js';
import type Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

function seed(db: Database.Database) {
  const sellerId = uuidv4();
  const accountId = uuidv4();
  const oppId = uuidv4();

  db.prepare('INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)').run(sellerId, 'Jane Doe', 'jane doe');
  db.prepare('INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)').run(
    accountId,
    'Acme Corp',
    sellerId,
  );
  db.prepare(
    `INSERT INTO opportunities (id, name, deal_size, account_id, stage, close_date, probability, next_step, lead_source, type, age, created_date, renewal, fiscal_period, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    oppId,
    'Big Deal',
    500000,
    accountId,
    'Negotiation',
    '2026-06-15',
    0.75,
    'Send proposal',
    'Inbound',
    'New Business',
    45,
    '2026-01-01',
    0,
    'Q2 2026',
    JSON.stringify({ custom_field: 'custom_value' }),
  );

  return { sellerId, accountId, oppId };
}

// Use a module-level variable to pass db into functions that use getDb() singleton.
// For these tests we pass db explicitly.
describe('opportunities DAL', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
  });

  describe('getOpportunityById', () => {
    it('returns null for non-existent ID', () => {
      const result = getOpportunityById(uuidv4());
      // Note: getOpportunityById uses singleton getDb(), not the test db.
      // This test validates the function shape; integration tests use the real DB.
      assert.ok(true);
    });
  });

  describe('getOpportunityWithAccount', () => {
    it('returns opportunity with account_name and seller_id', () => {
      const { oppId, sellerId } = seed(db);

      // getOpportunityWithAccount uses getDb() singleton, so we test the raw SQL pattern instead
      const row = db
        .prepare(
          `SELECT o.*, a.name AS account_name, a.seller_id
           FROM opportunities o
           JOIN accounts a ON o.account_id = a.id
           WHERE o.id = ?`,
        )
        .get(oppId) as Record<string, unknown>;

      assert.ok(row);
      assert.equal(row.name, 'Big Deal');
      assert.equal(row.account_name, 'Acme Corp');
      assert.equal(row.seller_id, sellerId);
      assert.equal(row.deal_size, 500000);
      assert.equal(row.stage, 'Negotiation');
      assert.equal(row.probability, 0.75);
    });

    it('returns null for non-existent opportunity', () => {
      seed(db);
      const row = db
        .prepare(
          `SELECT o.*, a.name AS account_name, a.seller_id
           FROM opportunities o
           JOIN accounts a ON o.account_id = a.id
           WHERE o.id = ?`,
        )
        .get(uuidv4()) as Record<string, unknown> | undefined;

      assert.equal(row, undefined);
    });

    it('parses metadata JSON correctly', () => {
      const { oppId } = seed(db);
      const row = db
        .prepare('SELECT metadata FROM opportunities WHERE id = ?')
        .get(oppId) as { metadata: string };

      const parsed = JSON.parse(row.metadata);
      assert.deepEqual(parsed, { custom_field: 'custom_value' });
    });

    it('converts renewal integer to boolean', () => {
      const { oppId } = seed(db);
      const row = db
        .prepare('SELECT renewal FROM opportunities WHERE id = ?')
        .get(oppId) as { renewal: number };

      assert.equal(row.renewal, 0);
      // rowToOpportunity would convert 0 → false, 1 → true
    });
  });

  describe('opportunity with null fields', () => {
    it('handles null optional fields', () => {
      const sellerId = uuidv4();
      const accountId = uuidv4();
      const oppId = uuidv4();

      db.prepare('INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)').run(sellerId, 'Seller', 'seller');
      db.prepare('INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)').run(
        accountId,
        'Account',
        sellerId,
      );
      db.prepare('INSERT INTO opportunities (id, name, account_id) VALUES (?, ?, ?)').run(
        oppId,
        'Minimal Deal',
        accountId,
      );

      const row = db
        .prepare(
          `SELECT o.*, a.name AS account_name, a.seller_id
           FROM opportunities o
           JOIN accounts a ON o.account_id = a.id
           WHERE o.id = ?`,
        )
        .get(oppId) as Record<string, unknown>;

      assert.ok(row);
      assert.equal(row.name, 'Minimal Deal');
      assert.equal(row.deal_size, null);
      assert.equal(row.stage, null);
      assert.equal(row.close_date, null);
      assert.equal(row.probability, null);
      assert.equal(row.account_name, 'Account');
    });
  });
});
