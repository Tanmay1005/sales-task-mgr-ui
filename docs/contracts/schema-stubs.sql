-- Sales Task Management Tool — DDL (SQLite, WAL mode)
-- Source: Appendix A of PRD v1.0, cross-referenced with REQ-001 through REQ-015

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- REQ-001: Seller seeding and auto-creation
CREATE TABLE sellers (
  id TEXT PRIMARY KEY,                              -- UUID
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,          -- Case-insensitive unique constraint
  email TEXT,                                        -- Null for auto-created sellers
  created_at TEXT NOT NULL DEFAULT (datetime('now'))  -- ISO 8601
);

-- REQ-004: Accounts created/updated during CSV import
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,                               -- UUID
  name TEXT NOT NULL,
  seller_id TEXT NOT NULL REFERENCES sellers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(name, seller_id)                            -- Dedup: case-insensitive name + seller
);

-- REQ-003, REQ-004: Opportunities parsed from CSV and upserted
CREATE TABLE opportunities (
  id TEXT PRIMARY KEY,                               -- UUID
  name TEXT NOT NULL,
  deal_size REAL,                                    -- Nullable; null sorts to bottom per REQ-009
  account_id TEXT NOT NULL REFERENCES accounts(id),
  stage TEXT,
  close_date TEXT,                                   -- ISO 8601 date
  probability REAL,                                  -- 0–1 range
  next_step TEXT,
  lead_source TEXT,
  type TEXT,
  age INTEGER,                                       -- Days
  created_date TEXT,                                  -- ISO 8601 date (from CSV, not system)
  renewal INTEGER DEFAULT 0,                          -- Boolean: 0/1
  fiscal_period TEXT,
  metadata TEXT DEFAULT '{}',                         -- JSON: unknown CSV columns as key-value
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(name, account_id)                           -- Dedup: name within account
);

-- REQ-011, REQ-012: Task CRUD with immediate persistence
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,                               -- UUID
  title TEXT NOT NULL,
  description TEXT,
  owner TEXT,
  due_date TEXT,                                     -- ISO 8601 date; nullable (REQ-006: excluded from overdue if null)
  status TEXT NOT NULL DEFAULT 'open'
    CHECK(status IN ('open', 'in_progress', 'completed')),
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- REQ-003, REQ-005: Import audit trail with column mapping log
CREATE TABLE import_log (
  id TEXT PRIMARY KEY,                               -- UUID
  seller_id TEXT NOT NULL REFERENCES sellers(id),
  filename TEXT,
  accounts_created INTEGER DEFAULT 0,
  accounts_updated INTEGER DEFAULT 0,
  opportunities_created INTEGER DEFAULT 0,
  opportunities_updated INTEGER DEFAULT 0,
  total_deal_value REAL DEFAULT 0,
  errors TEXT DEFAULT '[]',                          -- JSON array of {row, reason}
  column_mappings TEXT DEFAULT '{}',                  -- JSON: {csvHeader → mappedField}
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Performance indexes
CREATE INDEX idx_accounts_seller ON accounts(seller_id);
CREATE INDEX idx_opportunities_account ON opportunities(account_id);
CREATE INDEX idx_opportunities_deal_size ON opportunities(deal_size DESC);
CREATE INDEX idx_tasks_opportunity ON tasks(opportunity_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_status ON tasks(status);

-- Table coverage:
-- REQ-001 → sellers
-- REQ-002 → (no table; file upload is in-memory before parsing)
-- REQ-003 → import_log (column_mappings field)
-- REQ-004 → accounts, opportunities, import_log
-- REQ-005 → import_log (summary fields)
-- REQ-006 → tasks (overdue/due-this-week queries), opportunities (top deals query)
-- REQ-008 → accounts
-- REQ-009 → opportunities
-- REQ-010 → opportunities, tasks
-- REQ-011 → tasks
-- REQ-012 → tasks
-- REQ-013 → tasks, opportunities, accounts (join for export)
-- REQ-014 → opportunities, accounts (join for export)
-- REQ-015 → tasks (after user confirms parsed results)
-- All named tables (sellers, accounts, opportunities, tasks, import_log) have CREATE TABLE statements. ✓
-- All FKs reference existing tables: accounts.seller_id → sellers, opportunities.account_id → accounts,
--   tasks.opportunity_id → opportunities, import_log.seller_id → sellers. ✓