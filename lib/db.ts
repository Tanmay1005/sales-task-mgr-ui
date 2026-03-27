import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'data', 'sales-tasks.db');
const SCHEMA_VERSION = '1';

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;

  // Ensure data directory exists
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(DB_PATH);

  // Enable WAL mode and foreign keys
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sellers (
      id    TEXT PRIMARY KEY,
      name  TEXT NOT NULL UNIQUE,
      email TEXT
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id        TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL,
      name      TEXT NOT NULL,
      FOREIGN KEY (seller_id) REFERENCES sellers(id),
      UNIQUE(name, seller_id)
    );
    CREATE INDEX IF NOT EXISTS idx_accounts_seller_id ON accounts(seller_id);

    CREATE TABLE IF NOT EXISTS opportunities (
      id            TEXT PRIMARY KEY,
      account_id    TEXT NOT NULL,
      name          TEXT NOT NULL,
      deal_size     REAL,
      stage         TEXT,
      close_date    TEXT,
      probability   REAL,
      next_step     TEXT,
      lead_source   TEXT,
      type          TEXT,
      age           INTEGER,
      created_date  TEXT,
      renewal       INTEGER,
      fiscal_period TEXT,
      metadata      TEXT,
      FOREIGN KEY (account_id) REFERENCES accounts(id),
      UNIQUE(name, account_id)
    );
    CREATE INDEX IF NOT EXISTS idx_opportunities_account_id ON opportunities(account_id);
    CREATE INDEX IF NOT EXISTS idx_opportunities_deal_size ON opportunities(deal_size DESC);

    CREATE TABLE IF NOT EXISTS tasks (
      id              TEXT PRIMARY KEY,
      opportunity_id  TEXT NOT NULL,
      title           TEXT NOT NULL,
      description     TEXT,
      owner           TEXT,
      due_date        TEXT,
      status          TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'completed')),
      created_at      TEXT NOT NULL,
      updated_at      TEXT NOT NULL,
      FOREIGN KEY (opportunity_id) REFERENCES opportunities(id)
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_opportunity_id ON tasks(opportunity_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

    CREATE TABLE IF NOT EXISTS page_views (
      id        TEXT PRIMARY KEY,
      seller_id TEXT,
      page      TEXT NOT NULL,
      viewed_at TEXT NOT NULL,
      FOREIGN KEY (seller_id) REFERENCES sellers(id)
    );
    CREATE INDEX IF NOT EXISTS idx_page_views_seller_id ON page_views(seller_id);
    CREATE INDEX IF NOT EXISTS idx_page_views_viewed_at ON page_views(viewed_at);

    CREATE TABLE IF NOT EXISTS import_staging (
      id           TEXT PRIMARY KEY,
      import_token TEXT NOT NULL,
      data         TEXT NOT NULL,
      created_at   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_import_staging_token ON import_staging(import_token);
    CREATE INDEX IF NOT EXISTS idx_import_staging_created_at ON import_staging(created_at);
  `);

  // Set schema version
  const existing = db.prepare('SELECT value FROM meta WHERE key = ?').get('schema_version') as { value: string } | undefined;
  if (!existing) {
    db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('schema_version', SCHEMA_VERSION);
  } else if (existing.value !== SCHEMA_VERSION) {
    console.warn(`[db] Schema version mismatch: expected ${SCHEMA_VERSION}, found ${existing.value}`);
  }

  _db = db;
  return db;
}

export function withTransaction<T>(fn: () => T): T {
  const db = getDb();
  const transaction = db.transaction(fn);
  return transaction();
}
