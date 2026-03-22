/**
 * Seller data access layer — seeding, lookup, and auto-creation.
 *
 * Case-insensitive matching via LOWER(TRIM(name)) stored in name_normalized.
 * No ORM — raw better-sqlite3 prepared statements.
 */

import { v4 as uuidv4 } from 'uuid';
import type Database from 'better-sqlite3';
import { getDb } from './connection.js';

export type Seller = {
  id: string;
  name: string;
  name_normalized: string;
  email: string | null;
  created_at: string;
  updated_at: string;
};

const SEED_SELLERS = [
  'Arnold Britto',
  'Shwetha Vincy',
  'Gautam Kotwal',
  'Prerana',
] as const;

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Seeds the 4 known sellers. Idempotent — skips sellers that already exist
 * (matched by name_normalized). Runs inside a transaction so partial seeds
 * cannot occur.
 */
export function seedSellers(db?: Database.Database): void {
  const conn = db ?? getDb();

  const insert = conn.prepare(`
    INSERT INTO sellers (id, name, name_normalized, email)
    SELECT ?, ?, ?, NULL
    WHERE NOT EXISTS (
      SELECT 1 FROM sellers WHERE name_normalized = ?
    )
  `);

  const seedAll = conn.transaction(() => {
    let created = 0;
    let existing = 0;

    for (const name of SEED_SELLERS) {
      const normalized = normalizeName(name);
      const result = insert.run(uuidv4(), name, normalized, normalized);
      if (result.changes > 0) {
        created++;
      } else {
        existing++;
      }
    }

    console.log(`[sellers] Seed complete: ${created} created, ${existing} already existed`);
  });

  seedAll();
}

/**
 * Returns all sellers ordered by name.
 */
export function getAllSellers(db?: Database.Database): Seller[] {
  const conn = db ?? getDb();
  return conn.prepare('SELECT * FROM sellers ORDER BY name').all() as Seller[];
}

/**
 * Returns a seller by ID, or null if not found.
 */
export function getSellerById(id: string, db?: Database.Database): Seller | null {
  const conn = db ?? getDb();
  const row = conn.prepare('SELECT * FROM sellers WHERE id = ?').get(id) as Seller | undefined;
  return row ?? null;
}

/**
 * Finds an existing seller by case-insensitive trimmed name, or creates a new
 * one with null email. Throws on empty/whitespace-only name.
 */
export function findOrCreateSeller(name: string, db?: Database.Database): Seller {
  const conn = db ?? getDb();
  const trimmed = name.trim();

  if (!trimmed) {
    throw new Error('Seller name must not be empty');
  }

  const normalized = normalizeName(trimmed);

  // Try to find existing
  const existing = conn.prepare(
    'SELECT * FROM sellers WHERE name_normalized = ?'
  ).get(normalized) as Seller | undefined;

  if (existing) {
    return existing;
  }

  // Create new seller
  const id = uuidv4();
  conn.prepare(`
    INSERT INTO sellers (id, name, name_normalized, email)
    VALUES (?, ?, ?, NULL)
  `).run(id, trimmed, normalized);

  console.log(`[sellers] Auto-created seller: ${trimmed}`);

  return conn.prepare('SELECT * FROM sellers WHERE id = ?').get(id) as Seller;
}
