-- Sales Task Management Tool — DDL Schema Stubs
-- Tech stack: SQLite via better-sqlite3, WAL mode
-- REQ-NFR-002: CREATE TABLE IF NOT EXISTS on app startup, no migration framework

-- Enable WAL mode and foreign keys (run as PRAGMAs on connection open)
-- PRAGMA journal_mode = WAL;
-- PRAGMA foreign_keys = ON;

-- Schema version tracking (NFR-002)
CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
-- INSERT OR IGNORE INTO meta (key, value) VALUES ('schema_version', '1');

-- REQ-001: Sellers auto-created from CSV import (no seed data)
-- Starts empty; populated by REQ-004 seller auto-detection
CREATE TABLE IF NOT EXISTS sellers (
    id    TEXT PRIMARY KEY,          -- UUID
    name  TEXT NOT NULL UNIQUE,
    email TEXT                        -- nullable; auto-created sellers have no email
);

-- REQ-003, REQ-004, REQ-005: Accounts linked to sellers
CREATE TABLE IF NOT EXISTS accounts (
    id        TEXT PRIMARY KEY,       -- UUID
    seller_id TEXT NOT NULL,
    name      TEXT NOT NULL,
    FOREIGN KEY (seller_id) REFERENCES sellers(id),
    UNIQUE(name, seller_id)           -- REQ-005: upsert duplicate accounts by name+seller
);
CREATE INDEX IF NOT EXISTS idx_accounts_seller_id ON accounts(seller_id);

-- REQ-003, REQ-005, REQ-009, REQ-010: Opportunities linked to accounts
CREATE TABLE IF NOT EXISTS opportunities (
    id            TEXT PRIMARY KEY,   -- UUID
    account_id    TEXT NOT NULL,
    name          TEXT NOT NULL,
    deal_size     REAL,               -- nullable; currency parsed per REQ-003
    stage         TEXT,
    close_date    TEXT,               -- ISO 8601 date string
    probability   REAL,               -- 0-1 float; REQ-003 parsing
    next_step     TEXT,
    lead_source   TEXT,
    type          TEXT,
    age           INTEGER,
    created_date  TEXT,               -- ISO 8601 date string from CSV
    renewal       INTEGER,            -- 0/1 boolean; REQ-003 parsing
    fiscal_period TEXT,
    metadata      TEXT,               -- JSON string of unrecognized CSV columns (REQ-003)
    FOREIGN KEY (account_id) REFERENCES accounts(id),
    UNIQUE(name, account_id)          -- REQ-005: upsert duplicate opportunities by name+account
);
CREATE INDEX IF NOT EXISTS idx_opportunities_account_id ON opportunities(account_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_deal_size ON opportunities(deal_size DESC);

-- REQ-011, REQ-012, REQ-013, REQ-014: Tasks linked to opportunities
CREATE TABLE IF NOT EXISTS tasks (
    id              TEXT PRIMARY KEY, -- UUID
    opportunity_id  TEXT NOT NULL,
    title           TEXT NOT NULL,    -- 1-500 chars, validated by Zod (REQ-011)
    description     TEXT,             -- nullable; free-text task description (REQ-011)
    owner           TEXT,             -- nullable
    due_date        TEXT,             -- ISO 8601 date string, nullable
    status          TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'in_progress', 'completed')),
    created_at      TEXT NOT NULL,    -- ISO 8601 datetime, UTC
    updated_at      TEXT NOT NULL,    -- ISO 8601 datetime, UTC
    FOREIGN KEY (opportunity_id) REFERENCES opportunities(id)
    -- NFR-005: No cascading deletes — deleting an opportunity with tasks returns an error
);
CREATE INDEX IF NOT EXISTS idx_tasks_opportunity_id ON tasks(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);

-- REQ-017: Page view tracking for adoption measurement
CREATE TABLE IF NOT EXISTS page_views (
    id        TEXT PRIMARY KEY,       -- UUID
    seller_id TEXT,                   -- nullable (landing page with no seller selected)
    page      TEXT NOT NULL,          -- page path
    viewed_at TEXT NOT NULL,          -- ISO 8601 datetime
    FOREIGN KEY (seller_id) REFERENCES sellers(id)
);
CREATE INDEX IF NOT EXISTS idx_page_views_seller_id ON page_views(seller_id);
CREATE INDEX IF NOT EXISTS idx_page_views_viewed_at ON page_views(viewed_at);

-- Table coverage:
-- REQ-001 → sellers
-- REQ-002 → (API route, no table)
-- REQ-003 → accounts, opportunities (column mapping)
-- REQ-004 → sellers (auto-detection/creation)
-- REQ-005 → accounts, opportunities (transaction safety, upsert)
-- REQ-006 → (UI only, no table)
-- REQ-007 → sellers (dropdown source)
-- REQ-008 → opportunities, tasks (dashboard queries)
-- REQ-009 → opportunities (list view)
-- REQ-010 → opportunities, tasks (detail page)
-- REQ-011 → tasks (creation)
-- REQ-012 → tasks (inline editing)
-- REQ-013 → tasks (completion toggle)
-- REQ-014 → tasks (deletion)
-- REQ-015 → tasks, opportunities, accounts (export)
-- REQ-016 → opportunities, accounts (export)
-- REQ-017 → page_views
-- REQ-018 → (error shape, no table)
-- REQ-019 → (middleware, no table)
-- NFR-002 → meta