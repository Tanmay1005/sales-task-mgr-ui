import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../connection.js';
import { getAccountsBySellerWithSummary } from '../accounts.js';
import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

function insertSeller(db: Database.Database, id: string, name: string): void {
  db.prepare('INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)').run(id, name, name.toLowerCase());
}

function insertAccount(db: Database.Database, id: string, name: string, sellerId: string): void {
  db.prepare('INSERT INTO accounts (id, name, seller_id) VALUES (?, ?, ?)').run(id, name, sellerId);
}

function insertOpportunity(
  db: Database.Database,
  accountId: string,
  dealSize: number | null,
  name?: string,
): void {
  const id = randomUUID();
  db.prepare('INSERT INTO opportunities (id, name, deal_size, account_id) VALUES (?, ?, ?, ?)').run(
    id,
    name ?? `Opp ${id.slice(0, 8)}`,
    dealSize,
    accountId,
  );
}

describe('getAccountsBySellerWithSummary', () => {
  let db: Database.Database;
  const SELLER_A = 'seller-a';
  const SELLER_B = 'seller-b';

  beforeEach(() => {
    db = createTestDb();
    insertSeller(db, SELLER_A, 'Alice');
    insertSeller(db, SELLER_B, 'Bob');
  });

  it('returns empty array for seller with no accounts', () => {
    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.deepEqual(result, []);
  });

  it('returns accounts sorted by total deal value descending', () => {
    insertAccount(db, 'acc-1', 'Small Corp', SELLER_A);
    insertAccount(db, 'acc-2', 'Big Corp', SELLER_A);
    insertAccount(db, 'acc-3', 'Mid Corp', SELLER_A);

    insertOpportunity(db, 'acc-1', 10000);
    insertOpportunity(db, 'acc-2', 500000);
    insertOpportunity(db, 'acc-3', 100000);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result.length, 3);
    assert.equal(result[0].name, 'Big Corp');
    assert.equal(result[0].totalDealValue, 500000);
    assert.equal(result[1].name, 'Mid Corp');
    assert.equal(result[1].totalDealValue, 100000);
    assert.equal(result[2].name, 'Small Corp');
    assert.equal(result[2].totalDealValue, 10000);
  });

  it('aggregates multiple opportunities per account', () => {
    insertAccount(db, 'acc-1', 'Multi Opp Inc', SELLER_A);
    insertOpportunity(db, 'acc-1', 100000);
    insertOpportunity(db, 'acc-1', 200000);
    insertOpportunity(db, 'acc-1', 50000);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result.length, 1);
    assert.equal(result[0].opportunityCount, 3);
    assert.equal(result[0].totalDealValue, 350000);
  });

  it('treats null deal_size as 0 in sum', () => {
    insertAccount(db, 'acc-1', 'Null Corp', SELLER_A);
    insertOpportunity(db, 'acc-1', null);
    insertOpportunity(db, 'acc-1', null);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result.length, 1);
    assert.equal(result[0].opportunityCount, 2);
    assert.equal(result[0].totalDealValue, 0);
  });

  it('mixes null and non-null deal sizes correctly', () => {
    insertAccount(db, 'acc-1', 'Mixed Corp', SELLER_A);
    insertOpportunity(db, 'acc-1', 75000);
    insertOpportunity(db, 'acc-1', null);
    insertOpportunity(db, 'acc-1', 25000);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result[0].opportunityCount, 3);
    assert.equal(result[0].totalDealValue, 100000);
  });

  it('includes accounts with zero opportunities', () => {
    insertAccount(db, 'acc-1', 'Empty Corp', SELLER_A);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result.length, 1);
    assert.equal(result[0].name, 'Empty Corp');
    assert.equal(result[0].opportunityCount, 0);
    assert.equal(result[0].totalDealValue, 0);
  });

  it('does not return accounts from other sellers', () => {
    insertAccount(db, 'acc-a', 'Alice Corp', SELLER_A);
    insertAccount(db, 'acc-b', 'Bob Corp', SELLER_B);
    insertOpportunity(db, 'acc-a', 100000);
    insertOpportunity(db, 'acc-b', 999999);

    const resultA = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(resultA.length, 1);
    assert.equal(resultA[0].name, 'Alice Corp');
    assert.equal(resultA[0].totalDealValue, 100000);

    const resultB = getAccountsBySellerWithSummary(SELLER_B, db);
    assert.equal(resultB.length, 1);
    assert.equal(resultB[0].name, 'Bob Corp');
  });

  it('returns correct id field for linking', () => {
    insertAccount(db, 'my-unique-id', 'Link Corp', SELLER_A);

    const result = getAccountsBySellerWithSummary(SELLER_A, db);
    assert.equal(result[0].id, 'my-unique-id');
  });
});
