/**
 * SQLite connection management and schema initialization.
 * Uses better-sqlite3 with WAL mode for concurrent reads.
 *
 * Single connection per process — safe for single-server Replit deployment.
 */

import Database from 'better-sqlite3';
import path from 'node:path';

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'sales.db');

let db: Database.Database | null = null;

/** Returns the singleton database connection, initializing schema on first call. */
export function getDb(): Database.Database {
  if (db) return db;

  // Ensure data directory exists
  const dir = path.dirname(DB_PATH);
  const fs = require('node:fs') as typeof import('node:fs');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  initSchema(db);
  return db;
}

/** For tests: returns a fresh in-memory database with schema applied. */
export function createTestDb(): Database.Database {
  const testDb = new Database(':memory:');
  testDb.pragma('foreign_keys = ON');
  initSchema(testDb);
  return testDb;
}

/** For tests: close and reset the singleton connection. */
export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

function initSchema(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sellers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_normalized TEXT NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_sellers_name_normalized
      ON sellers(name_normalized);

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      seller_id TEXT NOT NULL REFERENCES sellers(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(name COLLATE NOCASE, seller_id)
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      deal_size REAL,
      deal_currency TEXT DEFAULT 'USD',
      account_id TEXT NOT NULL REFERENCES accounts(id),
      sf_opportunity_id TEXT,
      stage TEXT,
      close_date TEXT,
      probability REAL,
      next_step TEXT,
      lead_source TEXT,
      type TEXT,
      age INTEGER,
      created_date TEXT,
      renewal INTEGER DEFAULT 0,
      fiscal_period TEXT,
      metadata TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(name COLLATE NOCASE, account_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_opportunities_sf_id
      ON opportunities(sf_opportunity_id)
      WHERE sf_opportunity_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL CHECK(length(title) <= 500),
      description TEXT CHECK(description IS NULL OR length(description) <= 5000),
      owner TEXT CHECK(owner IS NULL OR length(owner) <= 200),
      due_date TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'completed')),
      opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS import_log (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL REFERENCES sellers(id),
      filename TEXT,
      row_count INTEGER NOT NULL,
      column_mappings TEXT DEFAULT '{}',
      summary TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
