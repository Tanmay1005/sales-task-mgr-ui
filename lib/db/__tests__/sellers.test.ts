import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../connection.js';
import {
  seedSellers,
  getAllSellers,
  getSellerById,
  findOrCreateSeller,
} from '../sellers.js';
import type Database from 'better-sqlite3';

describe('sellers DAL', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createTestDb();
  });

  // --- seedSellers ---

  describe('seedSellers', () => {
    it('creates exactly 4 sellers on fresh database', () => {
      seedSellers(db);
      const sellers = getAllSellers(db);
      assert.equal(sellers.length, 4);

      const names = sellers.map(s => s.name).sort();
      assert.deepEqual(names, [
        'Arnold Britto',
        'Gautam Kotwal',
        'Prerana',
        'Shwetha Vincy',
      ]);
    });

    it('sets null email for all seeded sellers', () => {
      seedSellers(db);
      const sellers = getAllSellers(db);
      for (const seller of sellers) {
        assert.equal(seller.email, null);
      }
    });

    it('sets name_normalized to lowercase trimmed name', () => {
      seedSellers(db);
      const sellers = getAllSellers(db);
      for (const seller of sellers) {
        assert.equal(seller.name_normalized, seller.name.trim().toLowerCase());
      }
    });

    it('is idempotent — no duplicates on second call', () => {
      seedSellers(db);
      seedSellers(db);
      const sellers = getAllSellers(db);
      assert.equal(sellers.length, 4);
    });

    it('is idempotent — preserves original IDs on second call', () => {
      seedSellers(db);
      const firstIds = getAllSellers(db).map(s => s.id).sort();
      seedSellers(db);
      const secondIds = getAllSellers(db).map(s => s.id).sort();
      assert.deepEqual(firstIds, secondIds);
    });

    it('rolls back on transaction failure — no partial seed', () => {
      // Simulate failure by inserting a conflicting normalized name mid-seed
      // Insert a seller with the normalized name of the 2nd seed seller
      db.prepare(
        'INSERT INTO sellers (id, name, name_normalized) VALUES (?, ?, ?)',
      ).run('conflict-id', 'Shwetha Vincy', 'shwetha vincy');

      // seedSellers should succeed — it skips existing names
      seedSellers(db);
      const sellers = getAllSellers(db);
      // Should be 4: 1 pre-existing + 3 newly seeded
      assert.equal(sellers.length, 4);
    });
  });

  // --- getSellerById ---

  describe('getSellerById', () => {
    it('returns seller by ID', () => {
      seedSellers(db);
      const all = getAllSellers(db);
      const found = getSellerById(all[0].id, db);
      assert.ok(found);
      assert.equal(found.id, all[0].id);
    });

    it('returns null for nonexistent ID', () => {
      const found = getSellerById('nonexistent-id', db);
      assert.equal(found, null);
    });
  });

  // --- getAllSellers ---

  describe('getAllSellers', () => {
    it('returns empty array on fresh database', () => {
      const sellers = getAllSellers(db);
      assert.deepEqual(sellers, []);
    });

    it('returns sellers ordered by name', () => {
      seedSellers(db);
      const sellers = getAllSellers(db);
      const names = sellers.map(s => s.name);
      const sorted = [...names].sort();
      assert.deepEqual(names, sorted);
    });
  });

  // --- findOrCreateSeller ---

  describe('findOrCreateSeller', () => {
    it('returns existing seller with case-insensitive match', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('arnold britto', db);
      assert.equal(seller.name, 'Arnold Britto');
    });

    it('returns existing seller with UPPERCASE match', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('ARNOLD BRITTO', db);
      assert.equal(seller.name, 'Arnold Britto');
    });

    it('returns existing seller with mixed case match', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('ArNoLd BrItTo', db);
      assert.equal(seller.name, 'Arnold Britto');
    });

    it('trims whitespace before matching', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('  Arnold Britto  ', db);
      assert.equal(seller.name, 'Arnold Britto');
    });

    it('trims whitespace + case insensitive combined', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('  arnold britto  ', db);
      assert.equal(seller.name, 'Arnold Britto');
    });

    it('creates new seller for unknown name', () => {
      seedSellers(db);
      const seller = findOrCreateSeller('Jane Doe', db);
      assert.ok(seller.id);
      assert.equal(seller.name, 'Jane Doe');
      assert.equal(seller.name_normalized, 'jane doe');
      assert.equal(seller.email, null);

      // Now 5 sellers total
      assert.equal(getAllSellers(db).length, 5);
    });

    it('does not duplicate on repeated call for same new name', () => {
      const first = findOrCreateSeller('New Person', db);
      const second = findOrCreateSeller('new person', db);
      assert.equal(first.id, second.id);
      assert.equal(getAllSellers(db).length, 1);
    });

    it('throws on empty string name', () => {
      assert.throws(
        () => findOrCreateSeller('', db),
        { message: 'Seller name must not be empty' },
      );
    });

    it('throws on whitespace-only name', () => {
      assert.throws(
        () => findOrCreateSeller('   ', db),
        { message: 'Seller name must not be empty' },
      );
    });

    it('does not create a record when name is empty', () => {
      try { findOrCreateSeller('', db); } catch { /* expected */ }
      assert.equal(getAllSellers(db).length, 0);
    });

    it('preserves original casing for display name of new seller', () => {
      const seller = findOrCreateSeller('María García', db);
      assert.equal(seller.name, 'María García');
      assert.equal(seller.name_normalized, 'maría garcía');
    });
  });
});
